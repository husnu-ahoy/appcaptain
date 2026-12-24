import { prisma, type Prisma } from "@ahoy/database";
import { runInBackground } from "../../lib/background.js";
import { isEmailAddress } from "../../lib/mail/send.js";
import {
  CALENDAR_ROLES,
  calendarBookingSelect,
  calendarEventId,
  calendarState,
  googleEvent,
  isInTurkiye,
  isOver,
  type CalendarBooking,
  type CalendarRole,
  type CalendarState,
} from "./booking-event.js";
import { calendarConfigured, cancelEvent, GoogleCalendarError, putEvent } from "./google-calendar.js";

/**
 * Keeps Google Calendar in step with bookings. The booking is the truth: each
 * run compares what Google was told last with the booking as it is now, so a
 * run that comes twice, late or out of order ends in the same place.
 *
 * Nothing here can fail an approval, a payment or a cancellation: it starts
 * after they are saved, in the background, and the daily cron job picks up
 * what was left (also when the process died before a row was written).
 */

export interface CalendarLogger {
  info(obj: object, msg: string): void;
  warn(obj: object, msg: string): void;
  error(obj: unknown, msg?: string): void;
}

const line = (level: number, obj: unknown, msg?: string) => JSON.stringify({ level, time: Date.now(), ...(obj as object), msg });
/** Pino-shaped lines, for services that have no request logger. */
const consoleLogger: CalendarLogger = {
  info: (obj, msg) => console.log(line(30, obj, msg)),
  warn: (obj, msg) => console.warn(line(40, obj, msg)),
  error: (obj, msg) => {
    const err = (obj as { err?: unknown } | null)?.err;
    console.error(line(50, { ...(obj as object), err: err instanceof Error ? err.message : undefined }, msg));
  },
};

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const RETRY_AFTER_MS = [15 * MINUTE, HOUR, 6 * HOUR, 20 * HOUR];
const MAX_ATTEMPTS = 8;
/** A run older than this was cut off. */
const STALE_RUN_MS = 3 * MINUTE;
/** Waits between the tries within one run; tests set them to zero. */
export const timing = { quickRetryMs: [1_000, 4_000], busyWaitMs: 3_000 };

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Outcome = "done" | "skipped" | "failed" | "busy";

async function captainEmail(b: CalendarBooking): Promise<{ enabled: boolean; email: string | null }> {
  const settings = await prisma.captainCalendarSettings.findUnique({
    where: { captainId: b.captainId },
    select: { enabled: true, email: true },
  });
  return { enabled: settings?.enabled ?? true, email: settings?.email ?? b.boat.owner.email };
}

async function withQuickRetries(work: () => Promise<void>): Promise<void> {
  for (let i = 0; ; i++) {
    try {
      return await work();
    } catch (err) {
      const wait = timing.quickRetryMs[i];
      if (wait === undefined || !(err instanceof GoogleCalendarError) || !err.retryable) throw err;
      await pause(wait);
    }
  }
}

const loadBooking = (id: string) => prisma.booking.findUnique({ where: { id }, select: calendarBookingSelect });

/** Brings one recipient's event up to date. */
async function syncRole(bookingId: string, role: CalendarRole, log: CalendarLogger): Promise<Outcome> {
  const where = { bookingId_role: { bookingId, role } };
  const found = await prisma.bookingCalendarEvent.findUnique({ where });
  if (found?.status === "SKIPPED") return "skipped";
  if (!found) {
    // A request that never was approved has no event to cancel.
    const first = await loadBooking(bookingId);
    const state = first && calendarState(first);
    if (!state || state === "CANCELLED") return "skipped";
  }
  const row = found ?? (await prisma.bookingCalendarEvent.upsert({ where, create: { bookingId, role }, update: {} }));

  const claimed = await prisma.bookingCalendarEvent.updateMany({
    where: { id: row.id, OR: [{ status: { notIn: ["RUNNING", "SKIPPED"] } }, { status: "RUNNING", startedAt: { lt: new Date(Date.now() - STALE_RUN_MS) } }] },
    data: { status: "RUNNING", startedAt: new Date() },
  });
  if (claimed.count === 0) return "busy";

  const finish = (data: Prisma.BookingCalendarEventUpdateManyMutationInput) =>
    prisma.bookingCalendarEvent.updateMany({ where: { id: row.id }, data });
  const skip = async (reason: string): Promise<Outcome> => {
    await finish({ status: "SKIPPED", lastError: reason, nextAttemptAt: null });
    log.warn({ bookingId, role, reason }, "calendar: no invitation for this booking");
    return "skipped";
  };

  let state = row.state as CalendarState | null;
  /** An earlier attempt may have reached Google even if its answer did not reach us. */
  let mayExist = row.startedAt !== null;
  try {
    // Again after each write: a payment or a cancellation may have come in meanwhile.
    for (let round = 0; round < 4; round++) {
      const b = await loadBooking(bookingId);
      if (!b) return "skipped"; // deleted with its rows
      const wanted = calendarState(b);
      if (!wanted || wanted === state || isOver(b)) {
        await finish({ status: "DONE", state, attempts: 0, nextAttemptAt: null, lastError: null });
        return "done";
      }
      if (wanted === "CANCELLED") {
        if (mayExist) await withQuickRetries(() => cancelEvent(calendarEventId(bookingId, role)));
      } else {
        const to = role === "CAPTAIN" ? await captainEmail(b) : { enabled: true, email: b.guestEmail };
        // Switched off: nothing new is sent, but an event already in the calendar stays correct.
        if (!to.enabled && !mayExist) return await skip("SWITCHED_OFF");
        if (!isInTurkiye(b)) return await skip("COUNTRY");
        if (!isEmailAddress(to.email)) return await skip("NO_EMAIL");
        const event = googleEvent(b, role, to.email.trim());
        await withQuickRetries(() => putEvent(event, state !== null));
      }
      state = wanted;
      mayExist = true;
      await finish({ state, syncedAt: new Date() });
      log.info({ bookingId, role, state }, "calendar: event up to date");
    }
    await finish({ status: "PENDING", nextAttemptAt: null });
    return "failed";
  } catch (err) {
    const ours = err instanceof GoogleCalendarError && err.ours;
    const attempts = ours ? row.attempts : row.attempts + 1;
    const code = err instanceof GoogleCalendarError ? err.code : "INTERNAL";
    const wait = ours ? HOUR : RETRY_AFTER_MS[Math.min(row.attempts, RETRY_AFTER_MS.length - 1)]!;
    await finish({ status: "FAILED", state, attempts, lastError: code, nextAttemptAt: new Date(Date.now() + wait) });
    const details = { bookingId, role, code, attempts, ...(code === "INTERNAL" && err instanceof Error ? { error: err.name } : {}) };
    if (ours || attempts >= MAX_ATTEMPTS) log.error(details, "calendar: Google did not accept the event");
    else log.warn(details, "calendar: Google did not accept the event, will try again");
    return "failed";
  }
}

/** Both events of one booking. A run already busy with it gets a moment, then the booking is checked again. */
export async function syncBooking(bookingId: string, log: CalendarLogger = consoleLogger): Promise<Record<CalendarRole, Outcome>> {
  const out = { CAPTAIN: "busy", GUEST: "busy" } as Record<CalendarRole, Outcome>;
  for (const role of CALENDAR_ROLES) {
    for (let i = 0; i < 5; i++) {
      out[role] = await syncRole(bookingId, role, log);
      if (out[role] !== "busy") break;
      await pause(timing.busyWaitMs);
    }
  }
  return out;
}

/** Call after a booking was approved, paid, rejected, cancelled or refunded. Returns at once. */
export function syncBookingCalendar(bookingId: string, log: CalendarLogger = consoleLogger): void {
  if (!calendarConfigured()) return;
  runInBackground(
    "booking calendar",
    async () => {
      await syncBooking(bookingId, log);
      await sweepCalendar(2, log);
    },
    log
  );
}

const CLOSED: Prisma.BookingWhereInput["status"] = { in: ["REJECTED", "CANCELLED"] };

/** Bookings whose calendars are behind: failed earlier, cut off, or never started. */
async function bookingsBehind(limit: number, now: Date): Promise<string[]> {
  const upcoming = { endDate: { gte: new Date(now.getTime() - 24 * HOUR) } };
  const stale = new Date(now.getTime() - STALE_RUN_MS);
  const settled = new Date(now.getTime() - MINUTE); // younger ones are being handled right now
  const [due, missing, changed] = await Promise.all([
    prisma.bookingCalendarEvent.findMany({
      where: {
        booking: upcoming,
        attempts: { lt: MAX_ATTEMPTS },
        OR: [
          { status: { in: ["PENDING", "FAILED"] }, nextAttemptAt: null, updatedAt: { lt: settled } },
          { status: { in: ["PENDING", "FAILED"] }, nextAttemptAt: { lte: now } },
          { status: "RUNNING", startedAt: { lt: stale } },
        ],
      },
      orderBy: { updatedAt: "asc" },
      take: limit,
      select: { bookingId: true },
    }),
    prisma.booking.findMany({
      where: {
        ...upcoming,
        status: "APPROVED",
        updatedAt: { lt: settled },
        OR: CALENDAR_ROLES.map((role) => ({ calendarEvents: { none: { role } } })),
      },
      orderBy: { startDate: "asc" },
      take: limit,
      select: { id: true },
    }),
    prisma.booking.findMany({
      where: {
        ...upcoming,
        OR: [
          { status: CLOSED, calendarEvents: { some: { status: "DONE", state: { in: ["AWAITING_PAYMENT", "CONFIRMED"] } } } },
          { status: "APPROVED", bookingPayment: { status: { in: ["PAID", "PAYOUT_SENT"] } }, calendarEvents: { some: { status: "DONE", state: "AWAITING_PAYMENT" } } },
        ],
      },
      orderBy: { startDate: "asc" },
      take: limit,
      select: { id: true },
    }),
  ]);
  return [...new Set([...due.map((r) => r.bookingId), ...missing.map((b) => b.id), ...changed.map((b) => b.id)])].slice(0, limit);
}

/** One after another: Google slows down an account that writes to one calendar in bursts. */
export async function sweepCalendar(limit: number, log: CalendarLogger = consoleLogger, budgetMs = 40_000) {
  if (!calendarConfigured()) return { tried: 0, failed: 0 };
  const until = Date.now() + budgetMs;
  const ids = await bookingsBehind(limit, new Date());
  let tried = 0;
  let failed = 0;
  for (const id of ids) {
    if (Date.now() > until) break;
    tried++;
    if (Object.values(await syncBooking(id, log)).includes("failed")) failed++;
  }
  return { tried, failed };
}

import { bookingRepository, type DueScope } from "@ahoy/database";
import { BookingStatus, rentalEndsAt } from "@ahoy/shared";
import { bookingTimes } from "@ahoy/database";
import { notifyBookingExpired, notifyReviewWanted } from "../../../lib/mail/notify.js";

/**
 * What time does to a booking: an unanswered request or offer expires, a
 * finished tour is completed and both sides are asked for a rating.
 *
 * The scheduler of the free Vercel plan runs once a day, so this also runs
 * whenever somebody looks at the bookings in question. Nobody has to wait for it:
 * an overdue request frees its time the moment its deadline passes
 * (`holding` in booking.repository.prisma.ts).
 */

/** Tours that ended long before anybody looked are closed quietly. */
const ASK_FOR_REVIEW_DAYS = 7;

export async function settleBookings(scope: DueScope = {}, limit = 25): Promise<{ expired: number; completed: number }> {
  const now = new Date();
  let expired = 0;
  let completed = 0;
  for (const b of await bookingRepository.listDue(now, scope, limit)) {
    if (b.status === BookingStatus.APPROVED) {
      const end = rentalEndsAt(bookingTimes(b));
      if (end > now || !(await bookingRepository.complete(b.id, end))) continue;
      completed++;
      if (now.getTime() - end.getTime() < ASK_FOR_REVIEW_DAYS * 86_400_000) await notifyReviewWanted(b.id);
    } else if (await bookingRepository.expire(b.id, b.status)) {
      expired++;
      await notifyBookingExpired(b.id);
    }
  }
  return { expired, completed };
}

const SWEEP_EVERY = 10 * 60_000;
let lastSweep = 0;

/**
 * Whenever somebody looks at a boat's calendar, at most every ten minutes per instance:
 * a guest whose request ran out after a few hours hears of it the same day, not at the
 * nightly run.
 */
export async function sweepDueBookings(now = Date.now()): Promise<void> {
  if (now - lastSweep < SWEEP_EVERY) return;
  lastSweep = now;
  await settleBookings();
}

/** Before showing bookings: a failure here must not hide them. */
export async function settleQuietly(scope: DueScope): Promise<void> {
  try {
    await settleBookings(scope);
  } catch (err) {
    console.error("bookings: could not settle", err instanceof Error ? err.name : "unknown");
  }
}

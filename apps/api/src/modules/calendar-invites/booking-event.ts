import { createHash } from "node:crypto";
import { prisma, type Prisma } from "@ahoy/database";
import { captainUrl, webUrl } from "../../lib/mail/links.js";
import { firstName, reference } from "../../lib/mail/templates/format.js";

/**
 * What a booking looks like in a calendar: the event sent to the captain, the one
 * sent to the guest, and the guest's "Google Takvim'e ekle" link.
 *
 * The captain's event names the guest by first name only and leaves out the
 * guest's note: people write their phone number in it.
 */

export type CalendarRole = "CAPTAIN" | "GUEST";
export const CALENDAR_ROLES: readonly CalendarRole[] = ["CAPTAIN", "GUEST"];
export type CalendarState = "AWAITING_PAYMENT" | "CONFIRMED" | "CANCELLED";

/** All boats are in Türkiye today. Another country needs its own zone: ask before adding one. */
const TIME_ZONE = "Europe/Istanbul";
const TURKIYE = new Set(["türkiye", "turkiye", "turkey", "tr"]);

const PLACE_KEYS = ["marina", "city", "country"];

export const calendarBookingSelect = {
  id: true,
  status: true,
  guestName: true,
  guestEmail: true,
  guestCount: true,
  startDate: true,
  endDate: true,
  startTime: true,
  endTime: true,
  captainId: true,
  bookingPayment: { select: { status: true } },
  boat: {
    select: {
      title: true,
      latitude: true,
      longitude: true,
      owner: { select: { email: true } },
      featureValues: { where: { featureKey: { in: PLACE_KEYS } }, select: { featureKey: true, value: true } },
    },
  },
} satisfies Prisma.BookingSelect;

export type CalendarBooking = Prisma.BookingGetPayload<{ select: typeof calendarBookingSelect }>;

const LIVE = new Set<string>(["APPROVED", "COMPLETED"]);
const PAID = new Set<string>(["PAID", "PAYOUT_SENT"]);

/** What the calendars should say now; null while the captain has not answered. */
export function calendarState(b: Pick<CalendarBooking, "status" | "bookingPayment">): CalendarState | null {
  if (LIVE.has(b.status)) return PAID.has(b.bookingPayment?.status ?? "") ? "CONFIRMED" : "AWAITING_PAYMENT";
  return b.status === "PENDING" || b.status === "OFFERED" ? null : "CANCELLED";
}

/** Same booking and recipient, same id: Google refuses a second event (a-v and 0-9 are allowed). */
export function calendarEventId(bookingId: string, role: CalendarRole): string {
  return createHash("sha256").update(`ahoy-booking:${bookingId}:${role}`).digest("hex");
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Booking days are stored as midnight UTC. */
const ymd = (d: Date, addDays = 0) => new Date(d.getTime() + addDays * DAY_MS).toISOString().slice(0, 10);

export type EventTimes =
  | { allDay: false; start: string; end: string }
  /** `end` is the day after the last one, as Google counts it. */
  | { allDay: true; start: string; end: string };

/** Local times without an offset; the zone is sent next to them. */
export function eventTimes(b: Pick<CalendarBooking, "startDate" | "endDate" | "startTime" | "endTime">): EventTimes {
  if (b.startTime && b.endTime && HHMM.test(b.startTime) && HHMM.test(b.endTime)) {
    const sameDay = ymd(b.startDate) === ymd(b.endDate);
    const overnight = sameDay && b.endTime <= b.startTime;
    return { allDay: false, start: `${ymd(b.startDate)}T${b.startTime}:00`, end: `${ymd(b.endDate, overnight ? 1 : 0)}T${b.endTime}:00` };
  }
  return { allDay: true, start: ymd(b.startDate), end: ymd(b.endDate, 1) };
}

/** The booking's last day is over (Istanbul is UTC+3; a night tour gets the next morning too). */
export function isOver(b: Pick<CalendarBooking, "endDate">, now = new Date()): boolean {
  return b.endDate.getTime() + 2 * DAY_MS <= now.getTime();
}

const place = (b: CalendarBooking, key: string) => b.boat.featureValues.find((f) => f.featureKey === key)?.value?.trim() || null;

/** A listing without a country predates the field: Türkiye. */
export function isInTurkiye(b: CalendarBooking): boolean {
  const country = place(b, "country");
  return !country || TURKIYE.has(country.toLocaleLowerCase("tr-TR"));
}

function details(b: CalendarBooking, role: CalendarRole) {
  const boat = b.boat.title?.trim() || "Tekne";
  const { latitude: lat, longitude: lng } = b.boat;
  const map = lat != null && lng != null ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : null;
  const where = [place(b, "marina"), place(b, "city"), place(b, "country")].filter(Boolean).join(", ");
  const guest = firstName(b.guestName);
  const people = role === "CAPTAIN" && guest ? `${guest}, ${b.guestCount} kişi` : `${b.guestCount} kişi`;
  return {
    title: `${boat} · ${people}`,
    where: where || (map ? `${lat},${lng}` : ""),
    lines: [
      calendarState(b) === "CONFIRMED" ? "Kesinleşti" : "Ödeme bekleniyor",
      "",
      `Tekne: ${boat}`,
      ...(role === "CAPTAIN" && guest ? [`Misafir: ${guest}`] : []),
      `Kişi: ${b.guestCount}`,
      ...(b.startTime && eventTimes(b).allDay ? [`Saat: ${b.startTime}`] : []),
      ...(map ? [`Harita: ${map}`] : []),
      `Rezervasyon: ${role === "CAPTAIN" ? captainUrl("/rezervasyonlar") : webUrl("/rezervasyonlarim")}`,
      `Talep no: ${reference(b.id)}`,
    ],
  };
}

/** Google reads the description as HTML, and the boat's name is the captain's own text. */
const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export interface GoogleEvent {
  id: string;
  status: "confirmed";
  summary: string;
  description: string;
  location: string;
  start: { dateTime: string; date: null; timeZone: string } | { date: string; dateTime: null };
  end: { dateTime: string; date: null; timeZone: string } | { date: string; dateTime: null };
  attendees: Array<{ email: string }>;
  guestsCanInviteOthers: false;
  guestsCanModify: false;
  guestsCanSeeOtherGuests: false;
}

/** One event, one invited person: captain and guest never see each other's address. */
export function googleEvent(b: CalendarBooking, role: CalendarRole, email: string): GoogleEvent {
  const d = details(b, role);
  const times = eventTimes(b);
  const at = (value: string): GoogleEvent["start"] =>
    times.allDay ? { date: value, dateTime: null } : { dateTime: value, date: null, timeZone: TIME_ZONE };
  return {
    id: calendarEventId(b.id, role),
    status: "confirmed",
    summary: d.title,
    description: escapeHtml(d.lines.join("\n")),
    location: d.where,
    start: at(times.start),
    end: at(times.end),
    attendees: [{ email }],
    guestsCanInviteOthers: false,
    guestsCanModify: false,
    guestsCanSeeOtherGuests: false,
  };
}

/** Opens Google Calendar with the event filled in; nothing is sent and no account is connected. */
export function addToCalendarUrl(b: CalendarBooking): string {
  const d = details(b, "GUEST");
  const times = eventTimes(b);
  const compact = (value: string) => value.replace(/[-:]/g, "");
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: d.title,
    dates: `${compact(times.start)}/${compact(times.end)}`,
    ctz: TIME_ZONE,
    details: escapeHtml(d.lines.join("\n")),
    location: d.where,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

/** Links for the approved bookings among these that are not over yet. */
export async function guestCalendarUrls(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.booking.findMany({ where: { id: { in: ids }, status: "APPROVED" }, select: calendarBookingSelect });
  return new Map(rows.filter((b) => isInTurkiye(b) && !isOver(b)).map((b) => [b.id, addToCalendarUrl(b)]));
}

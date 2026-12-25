import {
  DAY_RENTAL_START,
  busyMinutes,
  clockMinutes,
  clockOf,
  isClock,
  rentalsOverlap,
  tourDayOf,
  tourEnds,
  tourHours,
  tourStarts,
  turkeyNow,
  type RentalTimes,
} from "./booking-time";

/**
 * "Is this boat free when the guest wants it, and if not, when is it?" The API answers
 * it for the whole list, the listing page for its own boat.
 */

/** What a guest searched for. Days as "2027-01-16", both included; hours only with a single day. */
export interface RentalSearch {
  start: string;
  end: string;
  from?: string | null;
  to?: string | null;
}

export interface RentableBoat {
  rules: Record<string, unknown> | null;
  /** Rental models on offer ("hourly", "daily"…). */
  models: readonly string[];
  taken: readonly RentalTimes[];
}

const DAY = 86_400_000;
const ms = (day: string) => Date.parse(`${day}T00:00:00.000Z`);
export const addDays = (day: string, n: number): string => new Date(ms(day) + n * DAY).toISOString().slice(0, 10);
const span = (s: RentalSearch) => Math.round((ms(s.end) - ms(s.start)) / DAY);

/** How far from the wanted day another one is still worth offering. */
export const ALTERNATIVE_DAYS = 30;
/** A rental of a week or longer moves by whole weeks. */
const WEEK = 7;
const ALTERNATIVE_WEEKS = 8;

/** An hourly boat takes one day: of a longer search only the first counts, as on its own page. */
function plan(boat: RentableBoat, s: RentalSearch): "hours" | "days" {
  if (!boat.models.includes("hourly")) return "days";
  const others = boat.models.some((m) => m !== "hourly");
  return span(s) > 0 && others ? "days" : "hours";
}

/** Starts and the taken minutes of one day. */
function hoursOf(boat: RentableBoat, day: string, now: Date) {
  const rules = tourDayOf(boat.rules);
  const today = turkeyNow(now);
  if (day < today.day) return { rules, busy: [], starts: [] };
  const busy = busyMinutes(day, boat.taken);
  return { rules, busy, starts: tourStarts(rules, busy, day === today.day ? today.minutes : -1) };
}

function daysFree(boat: RentableBoat, start: string, end: string, now: Date): boolean {
  const today = turkeyNow(now);
  const first = today.minutes >= clockMinutes(DAY_RENTAL_START) ? addDays(today.day, 1) : today.day;
  if (start < first) return false;
  const wanted = { startDate: start, endDate: end };
  return !boat.taken.some((t) => rentalsOverlap(t, wanted));
}

const timed = (s: RentalSearch): s is RentalSearch & { from: string; to: string } => isClock(s.from) && isClock(s.to) && s.from !== s.to;

/** Can the boat be booked exactly as searched? */
export function rentalFits(boat: RentableBoat, s: RentalSearch, now = new Date()): boolean {
  if (plan(boat, s) === "days") return daysFree(boat, s.start, s.end, now);
  const { rules, busy, starts } = hoursOf(boat, s.start, now);
  if (!timed(s)) return starts.length > 0 || (boat.models.some((m) => m !== "hourly") && daysFree(boat, s.start, s.end, now));
  const from = clockMinutes(s.from);
  return starts.includes(from) && tourEnds(rules, from, busy).includes(from + tourHours(s.from, s.to) * 60);
}

/** The hours of a day closest to the wanted ones, at least as long as asked (or as the boat's shortest tour). */
function closestHours(boat: RentableBoat, day: string, s: RentalSearch & { from: string; to: string }, now: Date): RentalSearch | null {
  const { rules, busy, starts } = hoursOf(boat, day, now);
  const wanted = clockMinutes(s.from);
  const length = tourHours(s.from, s.to) * 60;
  const byDistance = [...starts].sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted) || a - b);
  for (const start of byDistance) {
    const end = tourEnds(rules, start, busy).find((e) => e - start >= length);
    if (end !== undefined) return { start: day, end: day, from: clockOf(start), to: clockOf(end) };
  }
  return null;
}

/** +1, -1, +2, -2…: the closest days first, the later one before the earlier. */
function* shifts(step: number, count: number): Generator<number> {
  for (let i = 1; i <= count; i++) {
    yield i * step;
    yield -i * step;
  }
}

/**
 * The closest times the boat is free instead, best first: other hours of the same day, then
 * other days (for a week or longer: other weeks). Empty when the search itself fits.
 */
export function rentalAlternatives(boat: RentableBoat, s: RentalSearch, limit = 3, now = new Date()): RentalSearch[] {
  if (rentalFits(boat, s, now)) return [];
  const out: RentalSearch[] = [];
  const days = span(s);
  const hours = plan(boat, s) === "hours";
  if (hours && timed(s)) {
    const sameDay = closestHours(boat, s.start, s, now);
    if (sameDay) out.push(sameDay);
  }
  const weekly = !hours && days >= WEEK;
  for (const shift of shifts(weekly ? WEEK : 1, weekly ? ALTERNATIVE_WEEKS : ALTERNATIVE_DAYS)) {
    if (out.length >= limit) break;
    const start = addDays(s.start, shift);
    if (!hours) {
      const end = addDays(s.end, shift);
      if (daysFree(boat, start, end, now)) out.push({ start, end });
    } else if (timed(s)) {
      const other = closestHours(boat, start, s, now);
      if (other) out.push(other);
    } else if (rentalFits(boat, { start, end: start }, now)) {
      out.push({ start, end: start });
    }
  }
  return out;
}

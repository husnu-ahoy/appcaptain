import { isIstanbulBoat, minRentalHours, readIstanbulProfile } from "./istanbul";

/**
 * When a rental begins, ends and which hours it takes. The API, the website and
 * the captain panel all ask here, so "taken" and "past" mean the same everywhere.
 *
 * Booking days are stored as midnight UTC and hours as Turkish "HH:MM". A tour
 * may run past midnight: 22:00–02:00 keeps the day it starts on, and an end at or
 * before the start means the next morning.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Türkiye keeps UTC+3 all year. */
const TURKEY_OFFSET = 3 * HOUR;

/** The captain has this long to answer a request, and the guest to answer a new price. */
export const BOOKING_ANSWER_HOURS = 24;
/** What guests are told to expect: captains usually answer within this time. The request stays open longer. */
export const USUAL_ANSWER_HOURS = 4;
/** A rental without hours is taken to start in the morning: "today" can be asked for until then. */
export const DAY_RENTAL_START = "10:00";
/** After a tour both sides can rate each other for this many days. */
export const REVIEW_WINDOW_DAYS = 30;
/** A closed day runs from 03:00 to 03:00: last night's tour does not touch it. */
const DAY_TURN = 3 * HOUR;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isClock = (t: string | null | undefined): t is string => !!t && HHMM.test(t);
export const clockMinutes = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** 1500 → "01:00": minutes past midnight carry on into the next day. */
export const clockOf = (minutes: number): string => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** Length of a tour in hours; an end at or before the start is on the next day. */
export function tourHours(start: string, end: string): number {
  const diff = clockMinutes(end) - clockMinutes(start);
  return (diff <= 0 ? diff + 1440 : diff) / 60;
}

export interface RentalTimes {
  startDate: string | Date;
  endDate: string | Date;
  startTime?: string | null;
  endTime?: string | null;
}

/** Midnight UTC of the stored day. */
const dayMs = (d: string | Date) => {
  const iso = typeof d === "string" ? d : d.toISOString();
  return Date.parse(`${iso.slice(0, 10)}T00:00:00.000Z`);
};
const isTimed = (r: RentalTimes) => isClock(r.startTime) && isClock(r.endTime) && dayMs(r.startDate) === dayMs(r.endDate);

/** The stretch of time a rental takes, on the Turkish clock written as if it were UTC. Ends are exclusive. */
export function rentalWindow(r: RentalTimes): { from: number; to: number } {
  const start = dayMs(r.startDate);
  if (isTimed(r)) {
    const from = start + clockMinutes(r.startTime!) * MINUTE;
    return { from, to: from + tourHours(r.startTime!, r.endTime!) * HOUR };
  }
  return { from: start + DAY_TURN, to: dayMs(r.endDate) + DAY + DAY_TURN };
}

/** Two tours may touch: one can start at the minute the other ends. */
export function rentalsOverlap(a: RentalTimes, b: RentalTimes): boolean {
  const x = rentalWindow(a);
  const y = rentalWindow(b);
  return x.from < y.to && y.from < x.to;
}

/** The real moment a rental starts. */
export function rentalStartsAt(r: RentalTimes): Date {
  const wall = isTimed(r) ? rentalWindow(r).from : dayMs(r.startDate) + clockMinutes(DAY_RENTAL_START) * MINUTE;
  return new Date(wall - TURKEY_OFFSET);
}

/** The real moment a rental is over. */
export function rentalEndsAt(r: RentalTimes): Date {
  return new Date(rentalWindow(r).to - TURKEY_OFFSET);
}

/** Deadline for an answer: BOOKING_ANSWER_HOURS from now, but never later than the start of the tour. */
export function answerDeadline(r: RentalTimes, now = new Date()): Date {
  return new Date(Math.min(now.getTime() + BOOKING_ANSWER_HOURS * HOUR, rentalStartsAt(r).getTime()));
}

/** Today in Türkiye ("2027-01-16") and the minutes gone by since its midnight. */
export function turkeyNow(now = new Date()): { day: string; minutes: number } {
  const wall = new Date(now.getTime() + TURKEY_OFFSET);
  return { day: wall.toISOString().slice(0, 10), minutes: wall.getUTCHours() * 60 + wall.getUTCMinutes() };
}

/* ------------------------------------------------------------------ */
/* Hours a guest can choose                                            */
/* ------------------------------------------------------------------ */

/** Tours of İstanbul boats: the earliest start and the latest end (the next morning). */
export const ISTANBUL_TOUR_DAY = { earliestStart: "07:00", latestEnd: "03:00" } as const;
const ISTANBUL_OPEN = clockMinutes(ISTANBUL_TOUR_DAY.earliestStart);
const ISTANBUL_CLOSE = 1440 + clockMinutes(ISTANBUL_TOUR_DAY.latestEnd);
const LAST_START = 23 * 60 + 30;

/** Minutes from the midnight of the tour's day; hours before the earliest start belong to the next morning. */
const nightMinutes = (t: string) => (clockMinutes(t) < ISTANBUL_OPEN ? clockMinutes(t) + 1440 : clockMinutes(t));

/** Working hours a captain may enter for an İstanbul boat. */
export function istanbulHoursAllowed(startTime: string, endTime: string): boolean {
  if (!isClock(startTime) || !isClock(endTime)) return false;
  const start = clockMinutes(startTime);
  const end = nightMinutes(endTime);
  return start >= ISTANBUL_OPEN && start <= LAST_START && end > start && end <= ISTANBUL_CLOSE;
}

/** Offered to the captain on the hour; half hours stay valid because older listings hold them. */
export const ISTANBUL_START_CHOICES: readonly string[] = Array.from(
  { length: Math.floor((LAST_START - ISTANBUL_OPEN) / 60) + 1 },
  (_, i) => clockOf(ISTANBUL_OPEN + i * 60)
);
/** Ends that fit after a start, on the hour, up to 03:00 the next morning. */
export function istanbulEndChoices(startTime: string): string[] {
  const out: string[] = [];
  for (let m = (Math.floor(clockMinutes(startTime) / 60) + 1) * 60; m <= ISTANBUL_CLOSE; m += 60) out.push(clockOf(m));
  return out;
}
/** A stored half hour moves inward (09:30 → 10:00, 22:30 → 22:00): never longer than the captain's own hours. */
export function istanbulWholeHours(startTime: string, endTime: string): { startTime: string; endTime: string } {
  return {
    startTime: clockOf(Math.ceil(clockMinutes(startTime) / 60) * 60),
    endTime: clockOf(Math.floor(clockMinutes(endTime) / 60) * 60),
  };
}

export interface TourDay {
  /** First start and last end, in minutes from the day's midnight; `close` passes 1440 for night tours. */
  open: number;
  close: number;
  step: number;
  minHours: number | null;
}

const COAST_DAY = { open: 8 * 60, close: 22 * 60 };

/** İstanbul: the captain's own working hours, on the hour. Elsewhere 08:00–22:00, every half hour. */
export function tourDayOf(rules: Record<string, unknown> | null): TourDay {
  const minHours = minRentalHours(rules);
  if (!isIstanbulBoat(rules)) return { ...COAST_DAY, step: 30, minHours };
  const schedule = readIstanbulProfile(rules).schedule;
  if (!schedule) return { ...COAST_DAY, step: 60, minHours };
  // Older records may hold hours outside today's limits, or "open all day" (same start and end).
  const from = clockMinutes(schedule.startTime);
  let to = clockMinutes(schedule.endTime);
  if (to <= from) to += 1440;
  const open = Math.ceil(Math.max(from, ISTANBUL_OPEN) / 60) * 60;
  const close = Math.floor(Math.min(to, ISTANBUL_CLOSE) / 60) * 60;
  return { open, close: Math.max(open, close), step: 60, minHours };
}

/** Taken stretches of one day, in the same minutes as TourDay. */
export type BusyMinutes = ReadonlyArray<readonly [number, number]>;

/** What other rentals leave of a day. */
export function busyMinutes(day: string, taken: readonly RentalTimes[]): Array<[number, number]> {
  const midnight = dayMs(day);
  return taken
    .map(rentalWindow)
    .map(({ from, to }): [number, number] => [(from - midnight) / MINUTE, (to - midnight) / MINUTE])
    .filter(([from, to]) => to > 0 && from < 2 * 1440);
}

/** Ends that fit after `start`, in minutes. */
export function tourEnds(d: TourDay, start: number, busy: BusyMinutes = []): number[] {
  const out: number[] = [];
  for (let end = start + d.step; end <= d.close; end += d.step) {
    if (busy.some(([from, to]) => start < to && from < end)) break;
    if (end - start >= (d.minHours ?? 0) * 60) out.push(end);
  }
  return out;
}

/** Starts that leave room for the shortest tour. `after`: only later than this minute (today). */
export function tourStarts(d: TourDay, busy: BusyMinutes = [], after = -1): number[] {
  const out: number[] = [];
  for (let start = d.open; start < Math.min(d.close, 1440); start += d.step) {
    if (start > after && tourEnds(d, start, busy).length > 0) out.push(start);
  }
  return out;
}

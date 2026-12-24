/**
 * One definition of "these dates are taken" for both sides of the calendar:
 * guest booking requests (modules/bookings) and the captain's own blocks and
 * mock reservations (modules/booking-calendar). Until 2026-12-19 the two sides
 * read different tables, so a captain's block never stopped a booking and an
 * approved booking never showed in the captain's calendar (security audit A-09).
 *
 * Pure functions only; the repositories run the queries. How long a rental takes
 * is decided in @ahoy/shared (booking-time.ts).
 */

import { rentalsOverlap, type RentalTimes } from "@ahoy/shared";

export interface CalendarBlockLike {
  model: string | null;
  startDate: Date;
  endDate: Date;
  startTime: string | null;
  endTime: string | null;
}

export interface BookingWindow {
  rentalType: string;
  startDate: Date;
  endDate: Date;
  startTime?: string | null;
  endTime?: string | null;
}

const isHourly = (startDate: Date, endDate: Date) => startDate.toISOString().slice(0, 10) === endDate.toISOString().slice(0, 10);

/** A booking as the time it takes: only an hourly one leaves the rest of the day free. */
export function bookingTimes(b: BookingWindow): RentalTimes {
  const timed = b.rentalType === "HOURLY" && isHourly(b.startDate, b.endDate);
  return { startDate: b.startDate, endDate: b.endDate, startTime: timed ? b.startTime : null, endTime: timed ? b.endTime : null };
}

/** A block without hours (daily, weekly, stay, or a manual one) takes whole days. */
export function blockTimes(b: CalendarBlockLike): RentalTimes {
  const timed = b.model === "HOURLY" && isHourly(b.startDate, b.endDate);
  return { startDate: b.startDate, endDate: b.endDate, startTime: timed ? b.startTime : null, endTime: timed ? b.endTime : null };
}

/** Does this captain block make the requested booking impossible? */
export function blockCoversBooking(block: CalendarBlockLike, booking: BookingWindow): boolean {
  return rentalsOverlap(blockTimes(block), bookingTimes(booking));
}

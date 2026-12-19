/**
 * One definition of "these dates are taken" for both sides of the calendar:
 * guest booking requests (modules/bookings) and the captain's own blocks and
 * mock reservations (modules/booking-calendar). Until 2026-12-19 the two sides
 * read different tables, so a captain's block never stopped a booking and an
 * approved booking never showed in the captain's calendar (security audit A-09).
 *
 * Pure functions only; the repositories run the queries.
 */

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

/** 'HH:mm' strings compare correctly as text. Touching windows do not overlap. */
export function timeRangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

const sameDay = (a: Date, b: Date) => a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);

/**
 * Does this captain block make the requested booking impossible?
 *
 * Dates are inclusive, like every other overlap check in the repositories. A
 * block without a time window (daily, weekly, stay, or a manual block) takes
 * the whole day. The only exception is an hourly block against an hourly
 * booking on the same day: those compare their time windows, so a 09:00–12:00
 * block still leaves the 14:00 slot bookable.
 */
export function blockCoversBooking(block: CalendarBlockLike, booking: BookingWindow): boolean {
  if (block.endDate < booking.startDate || block.startDate > booking.endDate) return false;

  const hourlyBlock = block.model === "HOURLY" && !!block.startTime && !!block.endTime;
  const hourlyBooking =
    booking.rentalType === "HOURLY" &&
    !!booking.startTime &&
    !!booking.endTime &&
    sameDay(booking.startDate, booking.endDate);
  if (hourlyBlock && hourlyBooking && sameDay(block.startDate, booking.startDate)) {
    return timeRangesOverlap(booking.startTime!, booking.endTime!, block.startTime!, block.endTime!);
  }
  return true;
}

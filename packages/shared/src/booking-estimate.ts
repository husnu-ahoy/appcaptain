import { RentalType } from "./enums";
import { hourlyRentalTotal, type IstanbulHourPrices, type IstanbulOffer } from "./istanbul";
import { isClock, tourHours } from "./booking-time";

/**
 * The estimate a guest sees before sending a request. The website shows it and
 * the API works it out again and stores it, so the captain answers the very sum
 * the guest agreed to.
 */

export interface RentalPrice {
  listingModelKey: string;
  price: number;
}

/** A price the captain gave to one day in the calendar. */
export interface DayPriceLike extends RentalPrice {
  /** "2027-01-16" */
  date: string;
}

export interface RentalEstimate {
  /** 4 hours, 5 days, 3 nights, 1 week. */
  unit: "hour" | "day" | "night" | "week";
  count: number;
  total: number;
  /** The unit price when every chosen day costs the same, otherwise null. */
  unitPrice: number | null;
}

const DAY = 86_400_000;
const utc = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00.000Z`);

/** Days as "2027-01-16", both included. `hourPrices` do not apply on a day with its own price. */
export function estimateRental(
  option: RentalPrice,
  start: string,
  end: string,
  startTime?: string | null,
  endTime?: string | null,
  dayPrices?: readonly DayPriceLike[] | null,
  hourPrices?: IstanbulHourPrices | null
): RentalEstimate | null {
  const nights = Math.max(0, Math.round((utc(end) - utc(start)) / DAY));
  const special = new Map((dayPrices ?? []).filter((d) => d.listingModelKey === option.listingModelKey).map((d) => [d.date, d.price]));
  const priceOn = (offset: number) => special.get(new Date(utc(start) + offset * DAY).toISOString().slice(0, 10)) ?? option.price;
  const sumDays = (count: number) => {
    const list = Array.from({ length: count }, (_, i) => priceOn(i));
    return { total: list.reduce((a, b) => a + b, 0), unitPrice: list.every((p) => p === list[0]) ? (list[0] ?? option.price) : null };
  };
  switch (option.listingModelKey) {
    case "hourly": {
      if (!isClock(startTime) || !isClock(endTime) || startTime === endTime) return null;
      const hours = tourHours(startTime, endTime);
      const perHour = priceOn(0);
      const total = perHour === option.price ? hourlyRentalTotal(hours, perHour, hourPrices) : hours * perHour;
      return { unit: "hour", count: hours, total, unitPrice: total === hours * perHour ? perHour : null };
    }
    case "daily":
      return { unit: "day", count: nights + 1, ...sumDays(nights + 1) };
    case "overnight":
      return nights > 0 ? { unit: "night", count: nights, ...sumDays(nights) } : null;
    case "weekly_charter": {
      const weeks = Math.max(1, Math.ceil(nights / 7));
      return { unit: "week", count: weeks, total: weeks * option.price, unitPrice: option.price };
    }
    default:
      return null;
  }
}

/** A chosen menu, package or extra for this tour. `hours`: length of an hourly tour, otherwise 1. */
export function offerCost(offer: Pick<IstanbulOffer, "price" | "unit">, guests: number, hours: number): number {
  return offer.unit === "person" ? offer.price * guests : offer.unit === "hour" ? offer.price * hours : offer.price;
}

/** ListingModelOption keys and RentalType are two vocabularies; an unknown key is booked by the day. */
export function rentalTypeOfModel(listingModelKey?: string | null): RentalType {
  switch (listingModelKey) {
    case "hourly":
      return RentalType.HOURLY;
    case "weekly_charter":
      return RentalType.WEEKLY;
    case "overnight":
      return RentalType.STAY;
    default:
      return RentalType.DAILY;
  }
}

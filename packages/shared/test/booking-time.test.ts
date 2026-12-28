import { test } from "node:test";
import assert from "node:assert/strict";
import {
  answerDeadline,
  busyMinutes,
  clockOf,
  estimateRental,
  ISTANBUL_START_CHOICES,
  istanbulEndChoices,
  istanbulWholeHours,
  istanbulHoursAllowed,
  istanbulProfilePatchSchema,
  rentalEndsAt,
  rentalStartsAt,
  rentalsOverlap,
  tourDayOf,
  tourEnds,
  tourStarts,
} from "../src/index.ts";

const tour = (day: string, startTime: string, endTime: string) => ({ startDate: day, endDate: day, startTime, endTime });
const days = (startDate: string, endDate = startDate) => ({ startDate, endDate });
const rules = (schedule?: object) => ({ market: "istanbul", istanbul_profile: JSON.stringify(schedule ? { schedule } : {}) });

test("an hourly tour takes its own hours and nothing else", () => {
  const morning = tour("2027-01-16", "10:00", "12:00");
  assert.equal(rentalsOverlap(morning, tour("2027-01-16", "18:00", "20:00")), false);
  assert.equal(rentalsOverlap(morning, tour("2027-01-16", "12:00", "14:00")), false, "touching");
  assert.equal(rentalsOverlap(morning, tour("2027-01-16", "11:00", "13:00")), true);
  assert.equal(rentalsOverlap(morning, days("2027-01-16")), true, "a whole day needs all of it");
  const night = tour("2027-01-16", "22:00", "02:00");
  assert.equal(rentalsOverlap(night, tour("2027-01-16", "23:00", "03:00")), true, "past midnight");
  assert.equal(rentalsOverlap(night, tour("2027-01-17", "07:00", "09:00")), false);
  assert.equal(rentalsOverlap(night, days("2027-01-17")), false, "the next closed day starts at 03:00");
  assert.equal(rentalsOverlap(days("2027-01-10", "2027-01-12"), days("2027-01-12", "2027-01-14")), true, "changeover day counts");
});

test("start, end and deadline are moments on the Turkish clock", () => {
  const night = tour("2027-01-16", "22:00", "02:00");
  assert.equal(rentalStartsAt(night).toISOString(), "2027-01-16T19:00:00.000Z");
  assert.equal(rentalEndsAt(night).toISOString(), "2027-01-16T23:00:00.000Z");
  assert.equal(rentalStartsAt(days("2027-01-16")).toISOString(), "2027-01-16T07:00:00.000Z");
  const now = new Date("2027-01-16T09:00:00Z");
  assert.equal(answerDeadline(tour("2027-01-20", "10:00", "12:00"), now).toISOString(), "2027-01-16T13:00:00.000Z", "four hours");
  assert.equal(answerDeadline(night, new Date("2027-01-16T17:00:00Z")).toISOString(), "2027-01-16T19:00:00.000Z", "never after the tour begins");
});

test("İstanbul boats: 07:00 at the earliest, 03:00 the next morning at the latest", () => {
  for (const [from, to, ok] of [
    ["07:00", "03:00", true], ["09:00", "23:00", true], ["18:00", "00:00", true],
    ["06:30", "22:00", false], ["09:00", "03:30", false], ["10:00", "09:00", false], ["10:00", "10:00", false],
  ] as const) {
    assert.equal(istanbulHoursAllowed(from, to), ok, `${from}–${to}`);
    assert.equal(istanbulProfilePatchSchema.safeParse({ schedule: { startTime: from, endTime: to, minHours: 1 } }).success, ok);
  }
  assert.equal(istanbulEndChoices("23:30")[0], "00:00");
  assert.equal(istanbulEndChoices("07:00").at(-1), "03:00");
  assert.ok([...ISTANBUL_START_CHOICES, ...istanbulEndChoices("07:00"), ...istanbulEndChoices("09:30")].every((t) => t.endsWith(":00")), "on the hour");
  assert.deepEqual([ISTANBUL_START_CHOICES[0], ISTANBUL_START_CHOICES.at(-1)], ["07:00", "23:00"]);
  assert.deepEqual(istanbulWholeHours("09:30", "22:30"), { startTime: "10:00", endTime: "22:00" });
});

test("the hours on offer follow the captain's schedule and what is taken", () => {
  const late = tourDayOf(rules({ startTime: "18:00", endTime: "03:00", minHours: 2 }));
  assert.deepEqual(tourStarts(late).map(clockOf), ["18:00", "19:00", "20:00", "21:00", "22:00", "23:00"]);
  assert.deepEqual(tourEnds(late, 23 * 60).map(clockOf), ["01:00", "02:00", "03:00"]);
  const day = tourDayOf(rules({ startTime: "09:30", endTime: "14:00", minHours: 2 }));
  const busy = busyMinutes("2027-01-16", [tour("2027-01-16", "12:00", "13:00"), tour("2027-01-15", "22:00", "02:00")]);
  assert.deepEqual(tourStarts(day, busy).map(clockOf), ["10:00"], "on the hour, and the shortest tour must fit");
  assert.deepEqual(tourEnds(day, 600, busy).map(clockOf), ["12:00"]);
  assert.deepEqual(tourStarts(day, [], 11 * 60).map(clockOf), ["12:00"], "today: only later hours");
  assert.deepEqual(tourStarts(day, busyMinutes("2027-01-16", [days("2027-01-16")])), []);
  // Older records: hours outside today's limits are cut to them.
  assert.deepEqual(tourDayOf(rules({ startTime: "05:00", endTime: "05:00", minHours: 1 })), { open: 420, close: 1620, step: 60, minHours: 1 });
  assert.deepEqual(tourDayOf(null), { open: 480, close: 1320, step: 30, minHours: null });
});

test("estimates: hours past midnight, day prices, nights and weeks", () => {
  const hourly = { listingModelKey: "hourly", price: 1000 };
  assert.equal(estimateRental(hourly, "2027-01-16", "2027-01-16", "23:00", "02:00")?.total, 3000);
  assert.equal(estimateRental(hourly, "2027-01-16", "2027-01-16", "10:00", "12:00", null, { 2: 1500 })?.total, 1500);
  assert.equal(estimateRental(hourly, "2027-01-16", "2027-01-16", null, null), null);
  const special = [{ date: "2027-03-28", listingModelKey: "daily", price: 700 }];
  assert.deepEqual(estimateRental({ listingModelKey: "daily", price: 500 }, "2027-03-27", "2027-03-29", null, null, special), {
    unit: "day", count: 3, total: 1700, unitPrice: null,
  });
  assert.equal(estimateRental({ listingModelKey: "overnight", price: 500 }, "2027-03-27", "2027-03-29")?.count, 2);
  assert.equal(estimateRental({ listingModelKey: "weekly_charter", price: 500 }, "2027-03-01", "2027-03-09")?.total, 1000);
});

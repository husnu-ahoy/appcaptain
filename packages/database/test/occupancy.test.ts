import { test } from "node:test";
import assert from "node:assert/strict";
import { blockCoversBooking, timeRangesOverlap } from "../src/repositories/occupancy.ts";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const block = (over: Partial<Parameters<typeof blockCoversBooking>[0]> = {}) => ({
  model: "DAILY",
  startDate: d("2030-06-10"),
  endDate: d("2030-06-12"),
  startTime: null,
  endTime: null,
  ...over,
});
const booking = (over: Partial<Parameters<typeof blockCoversBooking>[1]> = {}) => ({
  rentalType: "DAILY",
  startDate: d("2030-06-12"),
  endDate: d("2030-06-14"),
  startTime: null,
  endTime: null,
  ...over,
});

test("a day block covers any booking that touches it, dates inclusive", () => {
  assert.equal(blockCoversBooking(block(), booking()), true, "changeover day counts");
  assert.equal(blockCoversBooking(block(), booking({ startDate: d("2030-06-13") })), false);
  assert.equal(blockCoversBooking(block(), booking({ startDate: d("2030-06-01"), endDate: d("2030-06-09") })), false);
  assert.equal(blockCoversBooking(block({ model: null }), booking({ startDate: d("2030-06-11"), endDate: d("2030-06-11") })), true);
});

test("an hourly block only takes its own time window from an hourly booking on that day", () => {
  const hb = block({ model: "HOURLY", startDate: d("2030-06-10"), endDate: d("2030-06-10"), startTime: "09:00", endTime: "12:00" });
  const same = { startDate: d("2030-06-10"), endDate: d("2030-06-10") };
  assert.equal(blockCoversBooking(hb, booking({ rentalType: "HOURLY", ...same, startTime: "14:00", endTime: "16:00" })), false);
  assert.equal(blockCoversBooking(hb, booking({ rentalType: "HOURLY", ...same, startTime: "11:00", endTime: "13:00" })), true);
  assert.equal(blockCoversBooking(hb, booking({ rentalType: "HOURLY", ...same, startTime: "12:00", endTime: "13:00" })), false, "touching windows");
  // a day booking, or an hourly booking without times, still loses the whole day
  assert.equal(blockCoversBooking(hb, booking({ ...same })), true);
  assert.equal(blockCoversBooking(hb, booking({ rentalType: "HOURLY", ...same })), true);
});

test("time windows compare as HH:mm text", () => {
  assert.equal(timeRangesOverlap("09:00", "12:00", "11:30", "13:00"), true);
  assert.equal(timeRangesOverlap("09:00", "12:00", "12:00", "13:00"), false);
  assert.equal(timeRangesOverlap("20:00", "23:00", "08:00", "09:00"), false);
});

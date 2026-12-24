import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { BOOKING_MAX_SPAN_DAYS, createBookingSchema } from "@ahoy/shared";

const DAY = 24 * 60 * 60 * 1000;
const day = (offset: number) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);

const base = {
  boatId: "boat_1",
  guestName: "Ayşe Yılmaz",
  guestEmail: "ayse@example.com",
  guestPhone: "0532 000 00 00",
  guestCount: 4,
  rentalType: "DAILY",
};

const issues = (input: object) => {
  const r = createBookingSchema.safeParse({ ...base, ...input });
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
};

test("accepts a normal request for next week", () => {
  assert.deepEqual(issues({ startDate: day(7), endDate: day(9) }), []);
});

const at = (iso: string) => mock.timers.enable({ apis: ["Date"], now: new Date(iso) });
afterEach(() => mock.timers.reset());

test("today: by the day until ten in the morning, by the hour until the hour itself (Turkish clock)", () => {
  const today = { startDate: "2027-01-16", endDate: "2027-01-16" };
  const hourly = (startTime: string, endTime: string) => issues({ ...today, rentalType: "HOURLY", startTime, endTime });
  at("2027-01-16T06:30:00Z"); // 09:30 in Istanbul
  assert.deepEqual(issues(today), []);
  mock.timers.reset();
  at("2027-01-16T11:30:00Z"); // 14:30 in Istanbul
  assert.match(issues(today).join("\n"), /startDate: Bugün için artık çok geç/);
  assert.match(hourly("14:00", "17:00").join("\n"), /startTime: Bu saat geçti/);
  assert.deepEqual(hourly("15:00", "17:00"), []);
  mock.timers.reset();
  at("2027-01-15T22:00:00Z"); // 01:00 on the 16th in Istanbul: the 15th is over although UTC still has it
  assert.match(issues({ startDate: "2027-01-15", endDate: "2027-01-15" }).join("\n"), /startDate: Geçmiş/);
});

test("a phone number the captain can call is required", () => {
  const dates = { startDate: day(7), endDate: day(7) };
  for (const guestPhone of [undefined, null, "", "12345", "arama beni"]) {
    assert.match(issues({ ...dates, guestPhone }).join("\n"), /guestPhone: Tur günü/, String(guestPhone));
  }
  for (const guestPhone of ["+49 151 2345 6789", "+376 312 345", "+298 211234"]) assert.deepEqual(issues({ ...dates, guestPhone }), [], guestPhone);
  assert.notDeepEqual(issues({ ...dates, guestPhone: "+90 532" }), []);
});

test("rejects dates in the past", () => {
  assert.match(issues({ startDate: day(-10), endDate: day(-8) }).join("\n"), /startDate: Geçmiş/);
});

test("rejects a single request that would lock the calendar for years", () => {
  assert.match(issues({ startDate: day(1), endDate: "2099-12-31" }).join("\n"), /endDate: Tek talepte/);
  assert.deepEqual(issues({ startDate: day(1), endDate: day(1 + BOOKING_MAX_SPAN_DAYS) }), []);
});

test("rejects requests further than two years ahead", () => {
  assert.match(issues({ startDate: day(800), endDate: day(802) }).join("\n"), /startDate: En fazla 2 yıl/);
});

test("rejects end before start and absurd guest counts", () => {
  assert.match(issues({ startDate: day(5), endDate: day(3) }).join("\n"), /endDate: Bitiş/);
  assert.match(issues({ startDate: day(5), endDate: day(6), guestCount: 10_000 }).join("\n"), /guestCount/);
});

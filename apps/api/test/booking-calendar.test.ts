import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { boatRepository, bookingCalendarRepository } from "@ahoy/database";
import { DAY_PRICE_MAX_DAYS, createBlockSchema, setDayPriceSchema } from "@ahoy/shared";
import {
  clearDayPrices,
  createBlock,
  setDayPrices,
} from "../src/modules/booking-calendar/booking-calendar.service.ts";

/** Repository calls are replaced per test; nothing here reaches a database. */
type Stubbed = Record<string, (...args: never[]) => unknown>;
const repo = bookingCalendarRepository as unknown as Stubbed;
const user = { id: "cap_1", email: "kaptan@example.com", role: "OWNER" } as Parameters<typeof createBlock>[1];
let saved: Record<string, unknown>[] = [];
let listingKeys: string[] = [];

beforeEach(() => {
  saved = [];
  listingKeys = ["hourly"];
  repo.getBoatListingModelKeys = async () => listingKeys;
  repo.getBlocksByBoatAndRange = async () => [];
  repo.getActiveBookingsByBoatAndRange = async () => [];
  repo.createBlock = async (data: never) => {
    saved.push(data);
    return { id: "blk_1", ...(data as object) };
  };
});

const status = async (p: Promise<unknown>) =>
  p.then(
    () => 200,
    (e: { statusCode?: number }) => e.statusCode ?? 500
  );

/** What the route does: the body goes through the schema first. */
const viaRoute = (body: Record<string, unknown>) =>
  createBlock(createBlockSchema.parse({ ...body, boatId: "boat_1" }), user);

test("the block schema keeps the model (it used to strip it, so every block was refused)", () => {
  const parsed = createBlockSchema.parse({ boatId: "b", model: "HOURLY", date: "2030-01-10", startTime: "09:00", endTime: "12:00" });
  assert.equal(parsed.model, "HOURLY");
});

test("an hourly boat can close a time range on a day", async () => {
  assert.equal(await status(viaRoute({ model: "HOURLY", date: "2030-01-10", startTime: "09:00", endTime: "12:00" })), 200);
  assert.equal(saved[0]?.startTime, "09:00");
});

test("an hourly-only boat can close whole days too", async () => {
  assert.equal(await status(viaRoute({ model: "DAILY", startDate: "2030-01-10", endDate: "2030-01-12" })), 200);
  assert.equal(saved.length, 1);
});

test("without a model, a date range is a full-day closure", async () => {
  listingKeys = ["daily"];
  assert.equal(await status(viaRoute({ startDate: "2030-02-01", endDate: "2030-02-01" })), 200);
  assert.equal(saved[0]?.model, "DAILY");
});

test("a time range on a boat that is not rented by the hour is refused", async () => {
  listingKeys = ["daily"];
  assert.equal(await status(viaRoute({ model: "HOURLY", date: "2030-01-10", startTime: "09:00", endTime: "12:00" })), 400);
  assert.equal(saved.length, 0);
});

test("closing past days is refused", async () => {
  assert.equal(await status(viaRoute({ model: "DAILY", startDate: "2020-01-10", endDate: "2020-01-11" })), 400);
});

test("closing days that hold a guest booking is a conflict", async () => {
  repo.getActiveBookingsByBoatAndRange = async () => [
    { id: "bk_1", startDate: new Date("2030-03-02T00:00:00Z"), endDate: new Date("2030-03-02T00:00:00Z") },
  ];
  assert.equal(await status(viaRoute({ model: "DAILY", startDate: "2030-03-01", endDate: "2030-03-03" })), 409);
});

/* ---------------- Day prices: only the chosen days change ---------------- */

const isoDay = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
let priceWrites: Array<{ key: string; days: string[]; price: number; currency: string }> = [];
let cleared: string[][] = [];

beforeEach(() => {
  priceWrites = [];
  cleared = [];
  (boatRepository as unknown as Stubbed).getOwnership = async () => ({ id: "boat_1", ownerId: "cap_1" });
  repo.setDayPrices = async (_b: never, key: never, days: never, price: never, currency: never) => {
    priceWrites.push({ key, days, price, currency });
  };
  repo.clearDayPrices = async (_b: never, _k: never, days: never) => {
    cleared.push(days);
  };
  repo.listDayPrices = async () => [];
});

test("a day price is written for exactly the picked days, never as the standard price", async () => {
  repo.replacePricing = async () => {
    throw new Error("the standard price must not be touched");
  };
  const body = setDayPriceSchema.parse({ listingModelKey: "hourly", startDate: isoDay(10), endDate: isoDay(12), price: 9000 });
  await setDayPrices("boat_1", body, user);
  assert.deepEqual(priceWrites, [{ key: "hourly", days: [isoDay(10), isoDay(11), isoDay(12)], price: 9000, currency: "TRY" }]);
});

test("a range reaching into the past starts today; a fully past range is refused", async () => {
  await setDayPrices("boat_1", { listingModelKey: "hourly", startDate: isoDay(-3), endDate: isoDay(1), price: 100, currency: "TRY" }, user);
  assert.deepEqual(priceWrites[0]!.days, [isoDay(0), isoDay(1)]);
  const past = setDayPrices("boat_1", { listingModelKey: "hourly", startDate: isoDay(-5), endDate: isoDay(-2), price: 100, currency: "TRY" }, user);
  assert.equal(await status(past), 400);
});

test("a model the boat does not offer, or another captain's boat, is refused", async () => {
  const daily = setDayPrices("boat_1", { listingModelKey: "daily", startDate: isoDay(3), endDate: isoDay(3), price: 100, currency: "TRY" }, user);
  assert.equal(await status(daily), 400);
  (boatRepository as unknown as Stubbed).getOwnership = async () => ({ id: "boat_1", ownerId: "someone_else" });
  const other = setDayPrices("boat_1", { listingModelKey: "hourly", startDate: isoDay(3), endDate: isoDay(3), price: 100, currency: "TRY" }, user);
  assert.equal(await status(other), 403);
  assert.equal(priceWrites.length, 0);
});

test("resetting to the standard price clears only the picked days", async () => {
  await clearDayPrices("boat_1", { listingModelKey: "hourly", startDate: isoDay(4), endDate: isoDay(5) }, user);
  assert.deepEqual(cleared, [[isoDay(4), isoDay(5)]]);
});

test("the day price schema refuses reversed, too long and non-positive ranges", () => {
  const ok = { listingModelKey: "hourly", startDate: isoDay(1), endDate: isoDay(1), price: 1 };
  assert.equal(setDayPriceSchema.safeParse(ok).success, true);
  assert.equal(setDayPriceSchema.safeParse({ ...ok, startDate: isoDay(3), endDate: isoDay(1) }).success, false);
  assert.equal(setDayPriceSchema.safeParse({ ...ok, endDate: isoDay(1 + DAY_PRICE_MAX_DAYS) }).success, false);
  assert.equal(setDayPriceSchema.safeParse({ ...ok, price: 0 }).success, false);
});

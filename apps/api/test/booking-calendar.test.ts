import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { bookingCalendarRepository } from "@ahoy/database";
import { createBlockSchema } from "@ahoy/shared";
import { createBlock } from "../src/modules/booking-calendar/booking-calendar.service.ts";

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

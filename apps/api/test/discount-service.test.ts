import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { discountRepository } from "@ahoy/database";
import { createDiscount, updateDiscount } from "../src/modules/discounts/services/discount.service.ts";

/** Repository calls are replaced per test; nothing reaches a database. */
type Stubbed = Record<string, (...args: never[]) => unknown>;
const repo = discountRepository as unknown as Stubbed;
let updates: unknown[] = [];

const existing = () => ({
  id: "d1",
  name: "Yaz",
  description: null,
  type: "PERCENTAGE",
  value: 10,
  target: "BOAT",
  boatId: "boat_mine",
  experienceId: null,
  startDate: null,
  endDate: null,
  timeStart: null,
  timeEnd: null,
  dayFilter: "ALL",
  isActive: true,
  maxUses: null,
  usedCount: 0,
  createdBy: "cap_1",
});

const captain = { userId: "cap_1", isAdmin: false };
const status = (p: Promise<unknown>) => p.then(() => 200, (e: { statusCode?: number }) => e.statusCode ?? 500);

beforeEach(() => {
  updates = [];
  repo.getById = async () => existing();
  repo.isBoatOwnedBy = async (boatId: never) => boatId === "boat_mine";
  repo.isExperienceOwnedBy = async () => false;
  repo.update = async (_id: never, input: never) => {
    updates.push(input);
    return { ...existing(), ...(input as object) };
  };
  repo.create = async () => existing();
});

test("a captain cannot move their discount onto another captain's boat by patching boatId alone (A-16)", async () => {
  assert.equal(await status(updateDiscount("d1", { boatId: "boat_other" } as never, captain)), 403);
  assert.deepEqual(updates, []);
});

test("a patch without `type` is still bounded by the stored type", async () => {
  assert.equal(await status(updateDiscount("d1", { value: 500 } as never, captain)), 400);
  assert.equal(await status(updateDiscount("d1", { value: 0 } as never, captain)), 400);
  assert.equal(await status(updateDiscount("d1", { value: 25 } as never, captain)), 200);
  assert.equal((updates[0] as { target: string; boatId: string }).target, "BOAT");
  assert.equal((updates[0] as { boatId: string }).boatId, "boat_mine");
});

test("fixed amounts have an upper bound; admins keep their rights", async () => {
  assert.equal(await status(updateDiscount("d1", { type: "FIXED", value: 5_000_000 } as never, captain)), 400);
  assert.equal(await status(updateDiscount("d1", { type: "FIXED", value: 500 } as never, captain)), 200);
  assert.equal(await status(updateDiscount("d1", { boatId: "boat_other" } as never, { userId: "adm", isAdmin: true })), 200);
  assert.equal(
    await status(createDiscount({ name: "x", type: "PERCENTAGE", value: 101, target: "BOAT", boatId: "boat_mine" } as never, captain)),
    400
  );
});

import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { bookingPaymentRepository, bookingRepository, guestConversationRepository } from "@ahoy/database";
import { approveBooking, createBooking, rejectBooking } from "../src/modules/bookings/services/booking.service.ts";

/** Repository calls are replaced per test; nothing here reaches a database. */
type Stubbed = Record<string, (...args: never[]) => unknown>;
const repo = bookingRepository as unknown as Stubbed;
const calls: string[] = [];

const booking = (over: Partial<Record<string, unknown>> = {}) => ({
  id: "bk_1",
  boatId: "boat_1",
  captainId: "cap_1",
  guestName: "Ayşe",
  guestEmail: "ayse@example.com",
  status: "PENDING",
  totalPrice: null,
  currency: "TRY",
  startDate: "2030-06-01T00:00:00.000Z",
  endDate: "2030-06-03T00:00:00.000Z",
  boat: { name: "Bavaria" },
  ...over,
});

const input = {
  boatId: "boat_1",
  guestName: "Ayşe",
  guestEmail: "ayse@example.com",
  guestCount: 2,
  rentalType: "DAILY",
  startDate: "2030-06-01",
  endDate: "2030-06-03",
} as Parameters<typeof createBooking>[0];

beforeEach(() => {
  calls.length = 0;
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE" });
  repo.countOpenRequests = async () => ({ forBoat: 0, total: 0 });
  repo.createIfAvailable = async () => ({ ok: true, booking: booking() });
  repo.getById = async () => booking();
  (guestConversationRepository as unknown as Stubbed).getOrCreateForBooking = async () => {
    calls.push("conversation");
    return {};
  };
  const payments = bookingPaymentRepository as unknown as Stubbed;
  payments.existsForBooking = async () => false;
  payments.create = async () => {
    calls.push("payment");
    return {};
  };
});

const status = async (p: Promise<unknown>) =>
  p.then(
    () => 200,
    (e: { statusCode?: number }) => e.statusCode ?? 500
  );

test("bookings for a non-ACTIVE listing are refused as not found", async () => {
  for (const s of ["DRAFT", "PENDING_REVIEW", "SUSPENDED", "REJECTED"]) {
    repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: s });
    assert.equal(await status(createBooking(input)), 404, s);
  }
  repo.getBoatForBooking = async () => null;
  assert.equal(await status(createBooking(input)), 404);
});

test("a sample listing refuses bookings before anything is written", async () => {
  let created = false;
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: { sample_listing: true } });
  repo.createIfAvailable = async () => {
    created = true;
    return { ok: true, booking: booking() };
  };
  const err = await createBooking(input).then(
    () => null,
    (e: { statusCode?: number; code?: string }) => e
  );
  assert.equal(err?.statusCode, 400);
  assert.equal(err?.code, "SAMPLE_LISTING");
  assert.equal(created, false);
  assert.deepEqual(calls, []);

  // Only the boolean true marks a sample; anything else books as usual.
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: { sample_listing: "true" } });
  assert.equal(await status(createBooking(input)), 200);
});

test("the captain id comes from the boat, never from the request", async () => {
  let usedCaptain = "";
  repo.createIfAvailable = async (_i: never, captainId: never) => {
    usedCaptain = captainId;
    return { ok: true, booking: booking() };
  };
  await createBooking({ ...input, captainId: "attacker" } as typeof input);
  assert.equal(usedCaptain, "cap_1");
});

test("an overlapping request is a 409 and opens no conversation", async () => {
  repo.createIfAvailable = async () => ({
    ok: false,
    conflict: { startDate: new Date("2030-06-02"), endDate: new Date("2030-06-04") },
  });
  assert.equal(await status(createBooking(input)), 409);
  assert.deepEqual(calls, []);
});

test("approve only works on PENDING requests", async () => {
  repo.approveIfPending = async () => ({ ok: false, reason: "not_pending" });
  assert.equal(await status(approveBooking("bk_1", "cap_1", 1000)), 409);
  assert.deepEqual(calls, [], "no payment row for a refused approval");
});

test("approve is refused when another APPROVED booking overlaps", async () => {
  repo.approveIfPending = async () => ({
    ok: false,
    reason: "conflict",
    conflict: { startDate: new Date("2030-06-01"), endDate: new Date("2030-06-02") },
  });
  assert.equal(await status(approveBooking("bk_1", "cap_1", 1000)), 409);
});

test("a successful approval records the expected payment", async () => {
  repo.approveIfPending = async () => ({ ok: true, booking: booking({ status: "APPROVED", totalPrice: 1000 }) });
  assert.equal(await status(approveBooking("bk_1", "cap_1", 1000)), 200);
  assert.deepEqual(calls, ["payment"]);
});

test("another captain cannot approve or reject the booking", async () => {
  repo.approveIfPending = async () => assert.fail("must not reach the repository");
  repo.rejectIfOpen = async () => assert.fail("must not reach the repository");
  assert.equal(await status(approveBooking("bk_1", "cap_2", 1000)), 403);
  assert.equal(await status(rejectBooking("bk_1", "cap_2", null)), 403);
});

test("rejecting an already closed booking is a 409", async () => {
  repo.rejectIfOpen = async () => ({ ok: false, reason: "closed" });
  assert.equal(await status(rejectBooking("bk_1", "cap_1", "dolu")), 409);
});

test("a booking whose payment was collected cannot be cancelled by the captain", async () => {
  repo.rejectIfOpen = async () => ({ ok: false, reason: "paid" });
  await assert.rejects(rejectBooking("bk_1", "cap_1", null), (e: { statusCode: number; message: string }) =>
    e.statusCode === 409 && /Ödemesi alınmış/.test(e.message));
});

/* ---------------------- İstanbul: chosen extras ---------------------- */

const istanbulRules = {
  market: "istanbul",
  istanbul_profile: JSON.stringify({
    menus: [{ id: "m1", name: "Balık menü", price: 2500, unit: "person" }],
    extras: [
      { id: "e1", name: "DJ", price: 3000, unit: "hour" },
      { id: "e2", name: "Servis Elemanı", price: 1500, unit: "booking" },
    ],
  }),
};

test("chosen extras are written into the request message, in the profile's order", async () => {
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: istanbulRules });
  let sent: { message?: string | null; offerIds?: unknown } = {};
  repo.createIfAvailable = async (i: never) => {
    sent = i;
    return { ok: true, booking: booking() };
  };
  await createBooking({ ...input, message: "Doğum günü", offerIds: ["e2", "m1"] });
  assert.equal("offerIds" in sent, false, "the ids are not stored as a booking column");
  assert.equal(
    sent.message,
    "Doğum günü\n\nSeçilen ekstralar:\n• Menü: Balık menü — ₺2.500 kişi başı\n• Ekstra: Servis Elemanı — ₺1.500 rezervasyon başı"
  );
});

test("an unknown extra, or extras on a non-Istanbul boat, are refused before anything is written", async () => {
  let written = false;
  repo.createIfAvailable = async () => {
    written = true;
    return { ok: true, booking: booking() };
  };
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: istanbulRules });
  assert.equal(await status(createBooking({ ...input, offerIds: ["gone"] })), 400);
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: { market: "coastal" } });
  assert.equal(await status(createBooking({ ...input, offerIds: ["m1"] })), 400);
  assert.equal(written, false);
  // No extras chosen: the message is left as the guest wrote it.
  await createBooking({ ...input, message: "Merhaba", offerIds: [] });
  assert.equal(written, true);
});

test("a tour shorter than the captain's minimum is refused before anything is written", async () => {
  let written = 0;
  repo.createIfAvailable = async () => {
    written += 1;
    return { ok: true, booking: booking() };
  };
  const schedule = { startTime: "10:00", endTime: "22:00", minHours: 2 };
  const rules = { market: "istanbul", istanbul_profile: JSON.stringify({ schedule }) };
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: rules });
  assert.equal(await status(createBooking({ ...input, startTime: "10:00", endTime: "11:00" })), 400);
  assert.equal(written, 0);
  await createBooking({ ...input, startTime: "10:00", endTime: "12:00" });
  assert.equal(written, 1);
});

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
  guestPhone: "0532 000 00 00",
  guestCount: 2,
  rentalType: "DAILY",
  startDate: "2030-06-01",
  endDate: "2030-06-03",
} as Parameters<typeof createBooking>[0];

beforeEach(() => {
  calls.length = 0;
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE" });
  repo.countOpenRequests = async () => ({ forBoat: 0, total: 0 });
  repo.listDue = async () => [];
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
    conflict: { startDate: new Date("2030-06-02"), endDate: new Date("2030-06-04"), startTime: null, endTime: null },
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
    conflict: { startDate: new Date("2030-06-01"), endDate: new Date("2030-06-02"), startTime: null, endTime: null },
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
    "Doğum günü\n\nSeçilen ekstralar:\n• Menü: Balık menü — ₺2.500 kişi başı, 2 kişi\n• Ekstra: Servis Elemanı — ₺1.500 rezervasyon başı"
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
  const tour = (startTime: string, endTime: string) =>
    status(createBooking({ ...input, rentalType: "HOURLY", endDate: input.startDate, startTime, endTime }));
  assert.equal(await tour("10:00", "11:00"), 400);
  assert.equal(await tour("09:00", "12:00"), 400, "before the boat's first tour");
  assert.equal(await tour("21:00", "23:00"), 400, "after its last one");
  assert.equal(written, 0);
  assert.equal(await tour("10:00", "12:00"), 200);
  assert.equal(written, 1);
});

test("the estimate the guest saw is worked out here and stored with the request", async () => {
  const rules = {
    market: "istanbul",
    istanbul_profile: JSON.stringify({
      ...JSON.parse(istanbulRules.istanbul_profile),
      schedule: { startTime: "07:00", endTime: "03:00", minHours: 2 },
      pricing: { hourPrices: { 3: 8000 } },
    }),
  };
  const pricing = [{ listingModelKey: "hourly", price: 3000 }];
  let sent: Record<string, unknown> = {};
  repo.createIfAvailable = async (i: never) => {
    sent = i;
    return { ok: true, booking: booking() };
  };
  const tour = { ...input, rentalType: "HOURLY" as const, endDate: input.startDate };
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: rules, pricing, dayPrices: [] });
  await createBooking({ ...tour, startTime: "14:00", endTime: "17:00", offerIds: ["m1", "e1"], estimatedPrice: 1 } as typeof tour);
  assert.equal(sent.estimatedPrice, 8000 + 2 * 2500 + 3 * 3000, "package price, menu per person, DJ per hour");
  assert.deepEqual(sent.estimateLines, [
    { label: "Tekne kirası, 3 saat", amount: 8000 },
    { label: "Balık menü, 2 kişi", amount: 5000 },
    { label: "DJ", amount: 9000 },
  ]);
  // Past midnight, on a day with its own price.
  repo.getBoatForBooking = async () => ({
    ownerId: "cap_1", status: "ACTIVE", structuredRules: rules, pricing,
    dayPrices: [{ date: input.startDate, listingModelKey: "hourly", price: 4000 }],
  });
  await createBooking({ ...tour, startTime: "23:00", endTime: "02:00" });
  assert.equal(sent.estimatedPrice, 12_000);
  // A boat without such a price: nothing is made up.
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: null, pricing: [], dayPrices: [] });
  await createBooking(input);
  assert.equal(sent.estimatedPrice, null);
});

test("another price than the estimate books nothing yet", async () => {
  repo.approveIfPending = async () => ({ ok: true, booking: booking({ status: "OFFERED", totalPrice: 1000 }) });
  assert.equal(await status(approveBooking("bk_1", "cap_1", 1000)), 200);
  assert.deepEqual(calls, [], "no payment row until the guest agrees");
});

test("the chosen service fee and the number of each menu are part of the stored total; unchosen, the fee is not", async () => {
  const profile = {
    menus: [
      { id: "m1", name: "Tavuk", price: 900, unit: "person" },
      { id: "m2", name: "Et", price: 1400, unit: "person" },
    ],
    pricing: { serviceFee: { charged: true, amount: 100, unit: "person" } },
  };
  let sent: Record<string, unknown> = {};
  repo.createIfAvailable = async (i: never) => {
    sent = i;
    return { ok: true, booking: booking() };
  };
  repo.getBoatForBooking = async () => ({
    ownerId: "cap_1", status: "ACTIVE", dayPrices: [], pricing: [{ listingModelKey: "hourly", price: 3000 }],
    structuredRules: { market: "istanbul", istanbul_profile: JSON.stringify({ ...profile, schedule: { startTime: "07:00", endTime: "03:00", minHours: 2 } }) },
  });
  const tour = { ...input, guestCount: 7, rentalType: "HOURLY" as const, endDate: input.startDate, startTime: "14:00", endTime: "16:00" };
  await createBooking({ ...tour, offerIds: ["m1", "m2", "servis-ucreti"], offerCounts: { m1: 4, m2: 3 } });
  assert.deepEqual(sent.estimateLines, [
    { label: "Tekne kirası, 2 saat", amount: 6000 },
    { label: "Tavuk, 4 kişi", amount: 3600 },
    { label: "Et, 3 kişi", amount: 4200 },
    { label: "Servis ücreti, 7 kişi", amount: 700 },
  ]);
  assert.equal(sent.estimatedPrice, 14_500);
  assert.match(String(sent.message), /Tavuk — ₺900 kişi başı, 4 kişi\n.*Et — ₺1.400 kişi başı, 3 kişi/);
  assert.equal("offerCounts" in sent, false, "the counts are not stored as a booking column");
  // Pages and phone apps from before the counts existed: everyone gets what was chosen.
  await createBooking({ ...tour, offerIds: ["m1"] });
  assert.equal(sent.estimatedPrice, 6000 + 6300);
});

test("the note of a request reaches the captain before approval: no phone, account or IBAN in it", async () => {
  let written = 0;
  repo.createIfAvailable = async () => {
    written++;
    return { ok: true, booking: booking() };
  };
  for (const message of ["Beni 0532 123 45 67 den arayın", "instagram @ayse.yilmaz yazın", "Kaporayı TR33 0006 1005 1978 6457 8413 26 hesabına atarım"]) {
    const err = await createBooking({ ...input, message }).then(
      () => null,
      (e: { statusCode: number; code: string }) => e
    );
    assert.equal(err?.statusCode, 422, message);
    assert.match(err!.code, /^(CONTACT|PAYMENT)_BLOCKED$/);
  }
  assert.equal(written, 0, "nothing is written");

  // What the checkout page itself adds under the guest's note must pass.
  const own = "Doğum günü için 8 kişiyiz, 14:00 gibi geliriz.\n\nÖdeme zamanı: %20 onaydan sonra, %80 teknede\nÖdeme yöntemi: Havale / EFT";
  assert.equal(await status(createBooking({ ...input, message: own })), 200);
  assert.equal(written, 1);
});

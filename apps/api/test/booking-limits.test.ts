import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/**
 * Anonymous booking requests (security audit 2026-12-19, A-17): a cap on open
 * requests per guest and per-address / per-e-mail limits, both before any
 * write. Repository calls stubbed; no database.
 */

const db = await import("@ahoy/database");
const { createBooking } = await import("../src/modules/bookings/services/booking.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

let open: { forBoat: number; total: number };
let createdFor: string[];

const bookingRow = (guestEmail: string) => ({
  id: `bk_${createdFor.length}`,
  boatId: "boat_1",
  captainId: "cap_1",
  guestName: "Ayşe",
  guestEmail,
  guestPhone: null,
  guestCount: 2,
  rentalType: "DAILY",
  startDate: "2027-06-01T00:00:00.000Z",
  endDate: "2027-06-03T00:00:00.000Z",
  startTime: null,
  endTime: null,
  totalPrice: null,
  currency: "TRY",
  message: null,
  status: "PENDING",
  rejectionNote: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  boat: null,
});

beforeEach(() => {
  open = { forBoat: 0, total: 0 };
  createdFor = [];
  const repo = stub(db.bookingRepository);
  repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE" });
  repo.countOpenRequests = async () => open;
  repo.createIfAvailable = async (input: never) => {
    const { guestEmail } = input as { guestEmail: string };
    createdFor.push(guestEmail);
    return { ok: true, booking: bookingRow(guestEmail) };
  };
  stub(db.guestConversationRepository).getOrCreateForBooking = async () => ({});
});

const input = (guestEmail = "ayse@example.com") => ({
  boatId: "boat_1",
  guestName: "Ayşe Yılmaz",
  guestEmail,
  guestPhone: "0532 000 00 00",
  guestCount: 2,
  rentalType: "DAILY",
  startDate: "2027-06-01",
  endDate: "2027-06-03",
});

const status = (p: Promise<unknown>) =>
  p.then(
    () => 201,
    (e: { statusCode?: number; code?: string }) => `${e.statusCode ?? 500} ${e.code ?? ""}`.trim()
  );

test("a guest with two open requests for the boat is refused before anything is written", async () => {
  open = { forBoat: 2, total: 2 };
  assert.equal(await status(createBooking(input() as never)), "409 TOO_MANY_OPEN_REQUESTS");
  assert.deepEqual(createdFor, []);
  await assert.rejects(createBooking(input() as never), /Bu tekne için bekleyen talebin zaten var/);
});

test("ten open requests across all boats is the overall cap", async () => {
  open = { forBoat: 0, total: 10 };
  assert.equal(await status(createBooking(input() as never)), "409 TOO_MANY_OPEN_REQUESTS");
  open = { forBoat: 1, total: 9 };
  assert.equal(await status(createBooking(input() as never)), 201);
  assert.equal(createdFor.length, 1);
});

const { issueEmailProof } = await import("../src/modules/bookings/services/guest-email.service.ts");

let app: FastifyInstance;
before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});
after(async () => {
  await app?.close();
});

let ipCounter = 0;
const freshIp = () => `10.8.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;
const post = (payload: { guestEmail: string }, ip = freshIp()) =>
  app.inject({ method: "POST", url: "/api/v1/bookings", payload: { ...payload, emailProof: issueEmailProof(payload.guestEmail) }, remoteAddress: ip });

test("one address may send five requests in ten minutes; the sixth is a 429 with Retry-After", async () => {
  const ip = "203.0.113.50";
  for (let i = 0; i < 5; i++) {
    const res = await post(input(`misafir${i}@example.com`), ip);
    assert.equal(res.statusCode, 201, `request ${i + 1}`);
  }
  const res = await post(input("misafir5@example.com"), ip);
  assert.equal(res.statusCode, 429);
  assert.equal(res.json().code, "RATE_LIMITED");
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  assert.equal(createdFor.length, 5, "the refused request wrote nothing");
});

test("one guest e-mail may send five requests a day, from any address", async () => {
  for (let i = 0; i < 5; i++) {
    assert.equal((await post(input("Tek@Example.com"))).statusCode, 201);
  }
  const res = await post(input("tek@example.com"));
  assert.equal(res.statusCode, 429);
  assert.equal(createdFor.length, 5);
});

test("validation errors do not count against the limits", async () => {
  const ip = "203.0.113.51";
  for (let i = 0; i < 8; i++) {
    assert.equal((await post({ ...input(), guestEmail: "not-an-email" }, ip)).statusCode, 400);
  }
  assert.equal((await post(input("gecerli@example.com"), ip)).statusCode, 201);
});

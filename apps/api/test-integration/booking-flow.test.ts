import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";
import { startMockResend } from "../test/mail-mock-resend.ts";

/** A booking from request to rating, through the real routes and Postgres. Everyone here is made up. */
const resend = await startMockResend();
const CRON = "cron-degeri-deneme-0123456789";
Object.assign(process.env, { CRON_SECRET: CRON, RESEND_API_KEY: "deneme", RESEND_API_URL: resend.url });

const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const { bookingLinkCode } = await import("../src/lib/booking-link.ts");

const run = randomUUID().slice(0, 8);
const captainId = randomUUID();
const otherCaptain = randomUUID();
const adminId = randomUUID();
const boatId = `akis${run}`;
const captainMail = `kaptan.${run}@example.com`;
const DAY = 86_400_000;

let app: FastifyInstance;
let n = 0;
const call = (method: string, path: string, headers: Record<string, string> = {}, payload?: unknown) =>
  app.inject({ method: method as "GET", url: `/api/v1${path}`, headers, payload: payload as object | undefined, remoteAddress: `10.50.${Math.floor(++n / 250)}.${n % 250}` });
const captain = (id = captainId) => ({ authorization: `Bearer ${jwt.sign({ sub: id, role: "OWNER", email: "x@example.com" }, process.env.JWT_SECRET!, { expiresIn: "10m" })}` });
const admin = () => ({ cookie: `admin_token=${signAdminToken({ id: adminId, email: "x@example.com", role: "SUPER_ADMIN" })}` });

let offset = 40;
const freeDay = () => new Date(Date.now() + ++offset * DAY).toISOString().slice(0, 10);
const ask = (day: string, startTime: string, endTime: string, over: object = {}) =>
  call("POST", "/bookings", {}, {
    boatId, guestName: "Ayşe Deneme", guestEmail: `misafir.${++n}.${run}@example.com`, guestPhone: "0532 000 00 00", guestCount: 4,
    rentalType: "HOURLY", startDate: day, endDate: day, startTime, endTime, ...over,
  });
async function request(day = freeDay(), from = "10:00", to = "12:00"): Promise<string> {
  const res = await ask(day, from, to);
  assert.equal(res.statusCode, 201, res.body);
  return res.json().booking.id;
}
const approve = (id: string, totalPrice?: number, as = captain()) => call("PATCH", `/bookings/${id}/approve`, as, { totalPrice });
const track = (id: string, step = "", payload?: unknown) => call(step ? "POST" : "GET", `/bookings/track/${bookingLinkCode(id)}${step && `/${step}`}`, {}, payload);
const statusOf = async (id: string) => (await prisma.booking.findUniqueOrThrow({ where: { id } })).status;
const subjects = () => resend.sent.map((m) => `${m.body.to[0]!.startsWith("kaptan") ? "kaptan" : m.body.to[0]!.startsWith("misafir") ? "misafir" : "ekip"}: ${m.body.subject.split(":")[0]}`).sort();
const past = (id: string, data: object) => prisma.booking.update({ where: { id }, data });
/** Moves an approved tour into the past. */
const sailed = (id: string, daysAgo = 1) => {
  const day = new Date(Math.floor(Date.now() / DAY - daysAgo) * DAY);
  return past(id, { startDate: day, endDate: day });
};

before(async () => {
  app = await buildApp();
  await app.ready();
  await prisma.profile.createMany({ data: [{ id: captainId, email: captainMail, fullName: "Kemal Reis" }, { id: otherCaptain, email: `diger.${run}@example.com`, fullName: "Diğer" }] });
  await prisma.adminUser.create({ data: { id: adminId, email: `yonetici.${run}@example.com`, passwordHash: "-", fullName: "Yönetici", role: "SUPER_ADMIN" } });
  await prisma.listingModelOption.upsert({ where: { key: "hourly" }, create: { key: "hourly", label: "Saatlik" } as never, update: {} });
  await prisma.boat.create({
    data: {
      id: boatId, ownerId: captainId, status: "ACTIVE", title: "Mavi Rüya", latitude: 41.07, longitude: 29.04,
      structuredRules: { market: "istanbul", istanbul_profile: JSON.stringify({ schedule: { startTime: "07:00", endTime: "03:00", minHours: 2 } }) },
      listingModels: { create: { listingModelKey: "hourly" } },
      pricing: { create: { listingModelKey: "hourly", price: 1000, currency: "TRY" } },
    } as never,
  });
});
beforeEach(() => {
  resend.sent.length = 0;
});
after(async () => {
  await app?.close();
  await prisma.$disconnect();
  await resend.close();
});

describe("hours", () => {
  test("a tour takes only its own hours, for guests, for approval and in the open calendar", async () => {
    const day = freeDay();
    const first = await request(day, "10:00", "12:00");
    assert.equal((await ask(day, "11:00", "13:00")).statusCode, 409);
    const evening = await request(day, "18:00", "20:00");
    const night = await request(day, "23:00", "03:00");
    for (const id of [first, evening, night]) {
      assert.equal((await approve(id, id === night ? 4000 : 2000)).statusCode, 200);
      assert.equal(await statusOf(id), "APPROVED");
    }
    const ranges = (await call("GET", `/bookings/boat/${boatId}/availability`)).json().blockedRanges as Array<{ startDate: string; startTime: string }>;
    assert.deepEqual(ranges.filter((r) => r.startDate.startsWith(day)).map((r) => r.startTime).sort(), ["10:00", "18:00", "23:00"]);
    assert.equal((await ask(day, "13:00", "15:00")).statusCode, 201);
  });

  test("the captain closes a day or some hours: no request gets in", async () => {
    const [closed, partly] = [freeDay(), freeDay()];
    assert.equal((await call("POST", `/boats/${boatId}/calendar/blocks`, captain(), { boatId, model: "DAILY", startDate: closed, endDate: closed })).statusCode, 201);
    assert.equal((await call("POST", `/boats/${boatId}/calendar/blocks`, captain(), { boatId, model: "HOURLY", date: partly, startTime: "14:00", endTime: "18:00" })).statusCode, 201);
    const refused = await ask(closed, "10:00", "12:00");
    assert.equal(refused.statusCode, 409);
    assert.match(refused.json().message, /tekne dolu/);
    assert.equal((await ask(partly, "16:00", "19:00")).statusCode, 409);
    assert.equal((await ask(partly, "18:00", "20:00")).statusCode, 201);
    // The other way round: a waiting request keeps its hours from being closed, the rest of the day stays the captain's.
    assert.equal((await call("POST", `/boats/${boatId}/calendar/blocks`, captain(), { boatId, model: "HOURLY", date: partly, startTime: "19:00", endTime: "21:00" })).statusCode, 409);
    assert.equal((await call("POST", `/boats/${boatId}/calendar/blocks`, captain(), { boatId, model: "HOURLY", date: partly, startTime: "21:00", endTime: "22:00" })).statusCode, 201);
  });

  test("past hours, hours outside the boat's day and missing phones are refused", async () => {
    const yesterday = new Date(Date.now() - DAY).toISOString().slice(0, 10);
    assert.equal((await ask(yesterday, "10:00", "12:00")).statusCode, 400);
    assert.equal((await ask(freeDay(), "05:00", "08:00")).statusCode, 400);
    assert.equal((await ask(freeDay(), "10:00", "12:00", { guestPhone: null })).statusCode, 400);
    assert.equal((await ask(freeDay(), "10:00", "12:00", { startTime: null, endTime: null })).statusCode, 400);
  });
});

describe("price", () => {
  test("the captain sees the guest's estimate; the same sum books at once", async () => {
    const id = await request();
    const list = (await call("GET", "/bookings/captain?limit=100", captain())).json().bookings as Array<Record<string, unknown>>;
    const seen = list.find((b) => b.id === id)!;
    assert.equal(seen.estimatedPrice, 2000);
    assert.deepEqual(seen.estimateLines, [{ label: "Tekne kirası, 2 saat", amount: 2000 }]);
    assert.equal((await approve(id)).statusCode, 400, "no approval without a price");
    assert.equal((await approve(id, 2000, captain(otherCaptain))).statusCode, 403);
    resend.sent.length = 0;
    assert.equal((await approve(id, 2000)).json().booking.status, "APPROVED");
    assert.deepEqual(subjects(), ["misafir: Rezervasyonun onaylandı"]);
    assert.equal((await prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } })).amount, 2000);
  });

  test("another sum waits for the guest: accept", async () => {
    const day = freeDay();
    const id = await request(day);
    resend.sent.length = 0;
    assert.equal((await approve(id, 2600)).json().booking.status, "OFFERED");
    assert.deepEqual(subjects(), ["misafir: Kaptan fiyatını yazdı"]);
    assert.equal(await prisma.bookingPayment.count({ where: { bookingId: id } }), 0);
    assert.equal((await ask(day, "10:00", "12:00")).statusCode, 409, "the hours stay held");
    const page = (await track(id)).json().booking;
    assert.equal(page.status, "OFFERED");
    assert.deepEqual([page.estimatedPrice, page.totalPrice, page.boarding], [2000, 2600, null]);
    assert.equal(page.guestEmail, undefined);
    resend.sent.length = 0;
    const accepted = await track(id, "accept");
    assert.equal(accepted.statusCode, 200, accepted.body);
    assert.equal(accepted.json().booking.status, "APPROVED");
    assert.equal(accepted.json().booking.boarding.captainName, "Kemal Reis");
    assert.deepEqual(subjects(), ["kaptan: Fiyatın onaylandı", "misafir: Rezervasyonun onaylandı"]);
    assert.equal((await prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } })).amount, 2600);
    assert.equal((await track(id, "accept")).statusCode, 409, "only once");
  });

  test("another sum waits for the guest: no", async () => {
    const day = freeDay();
    const id = await request(day);
    await approve(id, 9000);
    resend.sent.length = 0;
    assert.equal((await track(id, "cancel")).json().booking.status, "CANCELLED");
    assert.deepEqual(subjects(), ["kaptan: Fiyat kabul edilmedi"]);
    assert.equal((await ask(day, "10:00", "12:00")).statusCode, 201, "free again");
  });
});

describe("deadline", () => {
  test("an unanswered request frees its hours at once and is closed when somebody looks", async () => {
    const day = freeDay();
    const id = await request(day);
    await past(id, { respondBy: new Date(Date.now() - 1000) });
    assert.equal((await ask(day, "10:00", "12:00")).statusCode, 201, "free before anything closed it");
    resend.sent.length = 0;
    assert.equal((await approve(id, 2000)).statusCode, 409);
    assert.equal(await statusOf(id), "EXPIRED");
    assert.deepEqual(subjects(), ["kaptan: Yanıtlanmayan talep kapandı", "misafir: Talebin yanıtlanmadı"]);
    assert.equal((await track(id)).json().booking.closedBy, "CAPTAIN");
  });

  test("the daily run closes offers nobody accepted; an old request without a deadline has a day", async () => {
    const offer = await request();
    await approve(offer, 5000);
    await past(offer, { respondBy: new Date(Date.now() - 1000) });
    const old = await request();
    await past(old, { respondBy: null, createdAt: new Date(Date.now() - 25 * 3_600_000) });
    const fresh = await request();
    await past(fresh, { respondBy: null });
    const res = await call("GET", "/cron/calendar", { authorization: `Bearer ${CRON}` });
    assert.equal(res.statusCode, 200, res.body);
    assert.deepEqual([await statusOf(offer), await statusOf(old), await statusOf(fresh)], ["EXPIRED", "EXPIRED", "PENDING"]);
    assert.equal((await track(offer, "accept")).statusCode, 409);
    assert.equal((await track(offer)).json().booking.closedBy, "GUEST");
  });
});

describe("the guest cancels", () => {
  test("before any payment: closed with the booking, the captain hears of it", async () => {
    const day = freeDay();
    const id = await request(day);
    await approve(id, 2000);
    resend.sent.length = 0;
    const res = await track(id, "cancel");
    assert.equal(res.json().booking.status, "CANCELLED");
    assert.equal(res.json().booking.canCancel, false);
    assert.equal((await prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } })).status, "FAILED");
    assert.deepEqual(subjects(), ["kaptan: Rezervasyon iptal edildi", "misafir: İptalin alındı"]);
    assert.equal((await track(id, "cancel")).statusCode, 409);
    assert.equal((await ask(day, "10:00", "12:00")).statusCode, 201);
  });

  test("after payment: the money stays on record, the team is told and can still refund", async () => {
    const id = await request();
    await approve(id, 2000);
    const payment = await prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } });
    assert.equal((await call("PATCH", `/admin/finance/payments/${payment.id}/mark-paid`, admin(), {})).statusCode, 200);
    resend.sent.length = 0;
    assert.equal((await track(id)).json().booking.paid, true);
    assert.equal((await track(id, "cancel")).statusCode, 200);
    assert.ok(subjects().includes("ekip: İade gerekiyor"), subjects().join());
    assert.equal((await prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } })).status, "PAID");
    const payout = await call("PATCH", `/admin/finance/payments/${payment.id}/payout`, admin(), {});
    assert.notEqual(payout.statusCode, 200, "a cancelled booking is never paid out");
    assert.equal((await call("POST", `/admin/reservations/${id}/refund`, admin(), { note: "deneme" })).statusCode, 200);
  });

  test("not once the tour has begun", async () => {
    const id = await request();
    await approve(id, 2000);
    // Out since midnight, back at 23:59: on the water whatever the time of this test (Turkish clock), except its last minute.
    const wall = new Date(Date.now() + 3 * 3_600_000);
    const today = new Date(Math.floor(wall.getTime() / DAY) * DAY);
    await past(id, { startDate: today, endDate: today, startTime: "00:00", endTime: "23:59" });
    assert.equal((await track(id, "cancel")).statusCode, 409);
    assert.equal((await track(id)).json().booking.canCancel, false);
  });
});

describe("after the tour", () => {
  test("finished tours are completed and both sides rate each other, blind", async () => {
    const id = await request();
    await approve(id, 2000);
    assert.equal((await track(id, "review", { rating: 5 })).statusCode, 409, "not before the tour");
    await sailed(id);
    resend.sent.length = 0;
    assert.equal((await track(id)).json().booking.status, "COMPLETED");
    assert.deepEqual(subjects(), ["kaptan: Misafirini değerlendir", "misafir: Turun nasıldı? Mavi Rüya"]);
    assert.equal((await track(id, "review", { rating: 6 })).statusCode, 400);
    assert.equal((await track(id, "review", { rating: 5, scores: { cleanliness: 6 } })).statusCode, 400);
    const rated = (await track(id, "review", { rating: 5, comment: "  Harikaydı  ", scores: { cleanliness: 4, unknown: 5 } })).json().booking.reviews;
    assert.deepEqual((await prisma.bookingReview.findFirstOrThrow({ where: { bookingId: id, author: "GUEST" } })).scores, { cleanliness: 4 });
    assert.deepEqual([rated.canReview, rated.mine.rating, rated.mine.comment, rated.theirs], [false, 5, "Harikaydı", null]);
    assert.equal((await track(id, "review", { rating: 1 })).statusCode, 409, "once");
    const mine = async () =>
      ((await call("GET", "/bookings/captain?limit=100", captain())).json().bookings as Array<{ id: string; reviews: { canReview: boolean; theirs: { rating: number } | null } }>).find((b) => b.id === id)!.reviews;
    assert.deepEqual([(await mine()).canReview, (await mine()).theirs], [true, null], "the captain does not see it before writing");
    assert.equal((await call("POST", `/bookings/${id}/review`, captain(otherCaptain), { rating: 1 })).statusCode, 403);
    assert.equal((await call("POST", `/bookings/${id}/review`, captain(), { rating: 4 })).statusCode, 200);
    assert.equal((await mine()).theirs!.rating, 5);
    assert.equal((await track(id)).json().booking.reviews.theirs.rating, 4);
  });

  test("a tour long gone is completed without asking anybody", async () => {
    const id = await request();
    await approve(id, 2000);
    await sailed(id, 45);
    resend.sent.length = 0;
    assert.equal((await track(id)).json().booking.status, "COMPLETED");
    assert.deepEqual(subjects(), []);
    assert.equal((await track(id, "review", { rating: 5 })).statusCode, 409);
  });
});

test("only our own links open a booking", async () => {
  const id = await request();
  const good = bookingLinkCode(id);
  for (const code of [id, `${id}-`, good.slice(0, -1), `${good}0`, `${id}-${"0".repeat(40)}`, `${good}-x`]) {
    assert.equal((await call("GET", `/bookings/track/${code}`)).statusCode, 404, code);
    assert.equal((await call("POST", `/bookings/track/${code}/cancel`)).statusCode, 404, code);
  }
  assert.equal(await statusOf(id), "PENDING");
  const res = await track(id);
  assert.equal(res.headers["cache-control"], "no-store");
});

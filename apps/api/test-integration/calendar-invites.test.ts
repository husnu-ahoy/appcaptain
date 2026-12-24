import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";
import { SignJWT } from "jose";
import { startMockGoogle } from "../test/mock-google-calendar.ts";
import { startMockResend } from "../test/mail-mock-resend.ts";

/**
 * Google Calendar invitations end to end: the real routes and Postgres, a local
 * stand-in for Google. Everyone here is made up.
 */
const google = await startMockGoogle();
const resend = await startMockResend();
const CRON = "cron-degeri-deneme-0123456789";
Object.assign(process.env, {
  GOOGLE_CALENDAR_CLIENT_ID: "istemci",
  GOOGLE_CALENDAR_CLIENT_SECRET: "deneme",
  GOOGLE_CALENDAR_REFRESH_TOKEN: "deneme",
  GOOGLE_CALENDAR_API_URL: google.url,
  GOOGLE_TOKEN_URL: `${google.url}/token`,
  CRON_SECRET: CRON,
  RESEND_API_KEY: "deneme",
  RESEND_API_URL: resend.url,
});

const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const { calendarEventId } = await import("../src/modules/calendar-invites/booking-event.ts");
const service = await import("../src/modules/calendar-invites/calendar.service.ts");
const { forgetAccessToken } = await import("../src/modules/calendar-invites/google-calendar.ts");
Object.assign(service.timing, { quickRetryMs: [0, 0], busyWaitMs: 20 });

const run = randomUUID().slice(0, 8);
const captainId = randomUUID();
const otherCaptain = randomUUID();
const adminId = randomUUID();
const boatId = `takvim-${run}`;
const captainMail = `kaptan.${run}@example.com`;
const guestMail = `misafir.${run}@firma.example.com.tr`; // not Gmail
const quiet = { info() {}, warn() {}, error() {} };

let app: FastifyInstance;
let n = 0;
const call = (method: string, path: string, headers: Record<string, string> = {}, payload?: unknown) =>
  app.inject({ method: method as "GET", url: `/api/v1${path}`, headers, payload: payload as object | undefined, remoteAddress: `10.40.0.${++n % 250}` });
const captain = (id = captainId) => ({ authorization: `Bearer ${jwt.sign({ sub: id, role: "OWNER", email: "x@example.com" }, process.env.JWT_SECRET!, { expiresIn: "10m" })}` });
const admin = () => ({ cookie: `admin_token=${signAdminToken({ id: adminId, email: "x@example.com", role: "SUPER_ADMIN" })}` });

let offset = 200;
async function pending(over: Record<string, unknown> = {}): Promise<string> {
  const date = new Date(Math.floor(Date.now() / 86_400_000 + ++offset) * 86_400_000);
  const row = await prisma.booking.create({
    data: { boatId, captainId, guestName: "Ayşe Deneme", guestEmail: guestMail, guestCount: 4, rentalType: "DAILY", startDate: date, endDate: date, message: "Numaram 0532 000 00 00", estimatedPrice: 5000, ...over } as never,
  });
  return row.id;
}
const rowsOf = (bookingId: string) => prisma.bookingCalendarEvent.findMany({ where: { bookingId }, orderBy: { role: "asc" } });
async function until(what: string, check: () => Promise<boolean>) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  assert.fail(`timed out: ${what}`);
}
const settled = (id: string, state: string) =>
  until(`${state} for both`, async () => {
    const rows = await rowsOf(id);
    return rows.length === 2 && rows.every((r) => r.status === "DONE" && r.state === state);
  });
const approve = (id: string, totalPrice: number | undefined = 5000) => call("PATCH", `/bookings/${id}/approve`, captain(), { totalPrice });
const eventsOf = (id: string) => ({ captain: google.events.get(calendarEventId(id, "CAPTAIN")), guest: google.events.get(calendarEventId(id, "GUEST")) });
const callsFor = (id: string, method: string) => google.calls.filter((c) => c.startsWith(method) && (c.includes(calendarEventId(id, "CAPTAIN")) || c.includes(calendarEventId(id, "GUEST"))));

before(async () => {
  app = await buildApp();
  await app.ready();
  await prisma.profile.createMany({ data: [{ id: captainId, email: captainMail, fullName: "Kaptan" }, { id: otherCaptain, email: `diger.${run}@example.com`, fullName: "Diğer" }] });
  await prisma.boat.create({ data: { id: boatId, ownerId: captainId, status: "ACTIVE", title: "Mavi Rüya", latitude: 41.07, longitude: 29.04 } });
  await prisma.adminUser.create({ data: { id: adminId, email: `yonetici.${run}@example.com`, passwordHash: "-", fullName: "Yönetici", role: "SUPER_ADMIN" } });
});
beforeEach(() => {
  google.calls.length = 0;
  google.failures.length = 0;
  Object.assign(google.state, { down: false, tokenError: null });
});
after(async () => {
  await app?.close();
  await prisma.$disconnect();
  await google.close();
  await resend.close();
});

describe("a booking's life", () => {
  test("a request sends nothing; approval makes two separate events", async () => {
    const id = await pending();
    assert.equal(google.calls.length, 0);
    assert.equal((await approve(id)).statusCode, 200);
    await settled(id, "AWAITING_PAYMENT");
    const e = eventsOf(id);
    assert.deepEqual(e.captain!.attendees, [{ email: captainMail }]);
    assert.deepEqual(e.guest!.attendees, [{ email: guestMail }]);
    assert.match(e.captain!.description, /^Ödeme bekleniyor/);
    assert.doesNotMatch(JSON.stringify(e.captain), /Deneme|0532|firma\.example/);
    assert.ok(e.captain!.start.date && !e.captain!.start.dateTime);
    assert.ok(google.calls.filter((c) => c.startsWith("POST")).every((c) => c.endsWith(" all")));
  });

  test("payment changes the same events, cancellation cancels them", async () => {
    const id = await pending();
    await approve(id);
    await settled(id, "AWAITING_PAYMENT");
    const payment = await prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } });
    const paid = await call("PATCH", `/admin/finance/payments/${payment.id}/mark-paid`, admin(), {});
    assert.equal(paid.statusCode, 200);
    await settled(id, "CONFIRMED");
    assert.match(eventsOf(id).guest!.description, /^Kesinleşti/);
    assert.equal(callsFor(id, "POST").length, 2, "no new event");
    assert.equal((await call("POST", `/admin/finance/payments/${payment.id}/refund`, admin(), { note: "deneme notu" })).statusCode, 200);
    await settled(id, "CANCELLED");
    assert.equal(eventsOf(id).captain!.status, "cancelled");
    assert.equal(eventsOf(id).guest!.status, "cancelled");
    assert.ok(callsFor(id, "DELETE").every((c) => c.endsWith(" all")));
  });

  test("the captain or the team calling it off cancels the events", async () => {
    const byCaptain = await pending();
    await approve(byCaptain);
    await settled(byCaptain, "AWAITING_PAYMENT");
    assert.equal((await call("PATCH", `/bookings/${byCaptain}/reject`, captain(), { rejectionNote: "Hava bozuk" })).statusCode, 200);
    await settled(byCaptain, "CANCELLED");
    const byTeam = await pending();
    await approve(byTeam);
    await settled(byTeam, "AWAITING_PAYMENT");
    const cancelled = await call("PATCH", `/admin/reservations/${byTeam}/cancel`, admin(), { note: "deneme notu", reason: "deneme notu" });
    assert.equal(cancelled.statusCode, 200, cancelled.body);
    await settled(byTeam, "CANCELLED");
  });

  test("a declined request never reaches Google", async () => {
    const id = await pending();
    assert.equal((await call("PATCH", `/bookings/${id}/reject`, captain(), {})).statusCode, 200);
    await service.syncBooking(id, quiet);
    assert.equal(callsFor(id, "").length, 0);
    assert.equal((await rowsOf(id)).length, 0);
  });

  test("hours: timed, and past midnight on the next day", async () => {
    const id = await pending({ rentalType: "HOURLY", startTime: "22:00", endTime: "02:00" });
    await approve(id);
    await settled(id, "AWAITING_PAYMENT");
    const { start, end } = eventsOf(id).guest!;
    assert.equal(start.timeZone, "Europe/Istanbul");
    assert.match(start.dateTime!, /T22:00:00$/);
    assert.equal(Date.parse(`${end.dateTime}Z`) - Date.parse(`${start.dateTime}Z`), 4 * 3_600_000);
  });
});

test("the guest's own list carries the link for approved bookings only", async () => {
  const email = `liste.${run}@example.com`;
  const waiting = await pending({ guestEmail: email });
  const approved = await pending({ guestEmail: email, status: "APPROVED" });
  const session = await new SignJWT({ role: "authenticated", email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(randomUUID())
    .setAudience("authenticated")
    .setExpirationTime("10m")
    .sign(new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET!));
  const res = await call("GET", "/bookings/mine", { authorization: `Bearer ${session}` });
  assert.equal(res.statusCode, 200, res.body);
  const list = (res.json().items ?? res.json().bookings) as Array<{ id: string; calendarUrl: string | null }>;
  assert.equal(list.find((b) => b.id === waiting)!.calendarUrl, null);
  assert.match(list.find((b) => b.id === approved)!.calendarUrl!, /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
});

describe("no copies", () => {
  test("approving twice", async () => {
    const id = await pending();
    const [a, b] = await Promise.all([approve(id), approve(id)]);
    assert.ok([a.statusCode, b.statusCode].includes(200));
    await approve(id);
    await settled(id, "AWAITING_PAYMENT");
    await Promise.all([service.syncBooking(id, quiet), service.syncBooking(id, quiet)]);
    assert.equal(callsFor(id, "POST").length, 2);
    assert.equal((await rowsOf(id)).length, 2);
  });

  test("an answer that got lost: the event is found, not made or sent again", async () => {
    const id = await pending({ status: "APPROVED" });
    google.failures.push({ status: 500, afterWrite: true });
    await service.syncBooking(id, quiet);
    await settled(id, "AWAITING_PAYMENT");
    assert.equal(google.events.get(calendarEventId(id, "CAPTAIN"))!.status, "confirmed");
    assert.equal(callsFor(id, "PATCH").length, 0, "no second invitation");
  });
});

describe("when Google fails", () => {
  test("approval still succeeds, the daily job finishes the work", async () => {
    google.state.down = true;
    const id = await pending();
    const res = await approve(id);
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().booking?.status ?? res.json().status, "APPROVED");
    await until("two failed rows", async () => (await rowsOf(id)).filter((r) => r.status === "FAILED").length === 2);
    const [row] = await rowsOf(id);
    assert.equal(row!.lastError, "HTTP_503:backendError");
    assert.equal(row!.attempts, 1);
    assert.ok(row!.nextAttemptAt! > new Date());
    google.state.down = false;
    await prisma.bookingCalendarEvent.updateMany({ where: { bookingId: id }, data: { nextAttemptAt: new Date(0) } });
    assert.equal((await call("GET", "/cron/calendar")).statusCode, 401);
    assert.equal((await call("GET", "/cron/calendar", { authorization: "Bearer yanlis" })).statusCode, 401);
    assert.equal((await call("GET", "/cron/calendar", { authorization: `Bearer ${CRON}` })).statusCode, 200);
    await settled(id, "AWAITING_PAYMENT");
  });

  test("a short hiccup is tried again at once", async () => {
    const id = await pending({ status: "APPROVED" });
    google.failures.push({ status: 403, reason: "rateLimitExceeded" }, { status: 503 });
    assert.deepEqual(await service.syncBooking(id, quiet), { CAPTAIN: "done", GUEST: "done" });
  });

  test("a lost connection to the account does not use up the attempts; an old access token is renewed", async () => {
    forgetAccessToken();
    google.state.tokenError = "invalid_grant";
    const id = await pending({ status: "APPROVED" });
    await service.syncBooking(id, quiet);
    const [row] = await rowsOf(id);
    assert.equal(row!.lastError, "AUTH:invalid_grant");
    assert.equal(row!.attempts, 0);
    google.state.tokenError = null;
    await service.syncBooking(id, quiet);
    await settled(id, "AWAITING_PAYMENT");
    google.state.revoked.add(`erisim-${google.state.tokens}`);
    const next = await pending({ status: "APPROVED" });
    assert.deepEqual(await service.syncBooking(next, quiet), { CAPTAIN: "done", GUEST: "done" });
  });

  test("cancelled while Google was down: the event that may exist is cancelled", async () => {
    const id = await pending({ status: "APPROVED" });
    google.failures.push({ status: 500, afterWrite: true }, { status: 500 }, { status: 500 });
    await service.syncBooking(id, quiet);
    assert.equal(google.events.get(calendarEventId(id, "CAPTAIN"))!.status, "confirmed");
    await prisma.booking.update({ where: { id }, data: { status: "CANCELLED" } });
    await service.syncBooking(id, quiet);
    await settled(id, "CANCELLED");
    assert.equal(google.events.get(calendarEventId(id, "CAPTAIN"))!.status, "cancelled");
  });

  test("the daily job also finds approvals nobody started and missed payments; old and skipped ones stay", async () => {
    const lost = await pending({ status: "APPROVED" });
    const missed = await pending({ status: "APPROVED" });
    await service.syncBooking(missed, quiet);
    await prisma.bookingPayment.create({ data: { bookingId: missed, captainId, guestName: "x", guestEmail: guestMail, boatName: "x", amount: 100, commission: 15, netAmount: 85, status: "PAID" } });
    const past = await pending({ status: "APPROVED", startDate: new Date("2020-01-01"), endDate: new Date("2020-01-01") });
    const before = await pending({ status: "APPROVED" });
    await prisma.bookingCalendarEvent.createMany({ data: ["CAPTAIN", "GUEST"].map((role) => ({ bookingId: before, role, status: "SKIPPED" })) });
    await prisma.booking.updateMany({ where: { id: { in: [lost, missed, past, before] } }, data: { updatedAt: new Date(Date.now() - 600_000) } });
    await service.sweepCalendar(200, quiet);
    await settled(lost, "AWAITING_PAYMENT");
    await settled(missed, "CONFIRMED");
    assert.equal(callsFor(past, "").length, 0);
    await service.syncBooking(before, quiet);
    assert.equal(callsFor(before, "").length, 0);
  });

  test("a boat in another country gets no invitation", async () => {
    await prisma.featureGroup.upsert({ where: { key: "t_place" }, update: {}, create: { key: "t_place", label: "Yer" } });
    await prisma.featureDefinition.upsert({ where: { key: "country" }, update: {}, create: { key: "country", label: "Ülke", groupKey: "t_place" } });
    const abroad = `yurtdisi-${run}`;
    await prisma.boat.create({ data: { id: abroad, ownerId: captainId, status: "ACTIVE", title: "Rodos", featureValues: { create: { featureKey: "country", value: "Yunanistan" } } } });
    const id = await pending({ boatId: abroad, status: "APPROVED" });
    assert.deepEqual(await service.syncBooking(id, quiet), { CAPTAIN: "skipped", GUEST: "skipped" });
    assert.equal(callsFor(id, "").length, 0);
  });
});

describe("the captain's settings", () => {
  const base = "/profile/me/calendar";
  const codeIn = () => /\b(\d{6})\b/.exec(resend.sent.at(-1)!.body.text)![1]!;

  test("another address counts only after its code", async () => {
    assert.deepEqual((await call("GET", base, captain())).json(), { available: true, enabled: true, email: null });
    const other = `ofis.${run}@example.com`;
    const started = await call("POST", `${base}/email`, captain(), { email: other.toUpperCase() });
    assert.equal(started.statusCode, 200, started.body);
    assert.deepEqual(resend.sent.at(-1)!.body.to, [other]);
    assert.doesNotMatch(started.body, new RegExp(codeIn()));
    const { ticket } = started.json();
    const code = codeIn();
    assert.equal((await call("GET", base, captain())).json().email, null);
    const wrong = await call("POST", `${base}/email/verify`, captain(), { ticket, code: code === "000000" ? "111111" : "000000" });
    assert.equal(wrong.json().code, "CALENDAR_CODE_WRONG");
    assert.equal((await call("POST", `${base}/email/verify`, captain(otherCaptain), { ticket, code })).statusCode, 400, "somebody else's code");
    assert.equal((await call("POST", `${base}/email/verify`, captain(), { ticket, code })).json().email, other);

    const id = await pending({ status: "APPROVED" });
    await service.syncBooking(id, quiet);
    assert.deepEqual(eventsOf(id).captain!.attendees, [{ email: other }]);
    assert.equal((await call("DELETE", `${base}/email`, captain())).json().email, null);
  });

  test("a sign-up code does not pass here, and too many requests are refused", async () => {
    const { issueSignupCode } = await import("../src/modules/auth-captain/services/signup-code.service.ts");
    const foreign = issueSignupCode(`${captainId} x@example.com`);
    assert.equal((await call("POST", `${base}/email/verify`, captain(), foreign)).json().code, "CALENDAR_CODE_EXPIRED");
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await call("POST", `${base}/email`, captain(otherCaptain), { email: `a${i}.${run}@example.com` })).statusCode);
    assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
  });

  test("switched off: no new event for the captain, the guest still gets one, old events stay correct", async () => {
    const old = await pending();
    await approve(old);
    await settled(old, "AWAITING_PAYMENT");
    assert.equal((await call("PATCH", base, captain(), { enabled: false })).json().enabled, false);
    const id = await pending({ status: "APPROVED" });
    assert.deepEqual(await service.syncBooking(id, quiet), { CAPTAIN: "skipped", GUEST: "done" });
    assert.equal(eventsOf(id).captain, undefined);
    await call("PATCH", `/bookings/${old}/reject`, captain(), {});
    await settled(old, "CANCELLED");
    await call("PATCH", base, captain(), { enabled: true });
  });
});

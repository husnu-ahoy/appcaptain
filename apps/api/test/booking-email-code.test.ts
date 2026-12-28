import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { SignJWT } from "jose";
import { startMockResend } from "./mail-mock-resend.ts";

/**
 * A guest without an account proves the e-mail address before a request reaches
 * a captain; a signed-in customer does not have to. Real routes and e-mails;
 * the database is stubbed.
 */

const resend = await startMockResend();
const SIGNING = "musteri-imzasi-deneme-0123456789abcdef";
Object.assign(process.env, { RESEND_API_KEY: "deneme", RESEND_API_URL: resend.url, SUPABASE_JWT_SECRET: SIGNING });
delete process.env.SUPABASE_URL;

const db = await import("@ahoy/database");
const { issueEmailProof } = await import("../src/modules/bookings/services/guest-email.service.ts");

let written: string[] = [];
const repo = db.bookingRepository as unknown as Record<string, unknown>;
repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE", structuredRules: {}, pricing: [], dayPrices: [] });
repo.countOpenRequests = async () => ({ forBoat: 0, total: 0 });
repo.createIfAvailable = async (i: Record<string, unknown>) => {
  assert.equal("emailProof" in i, false, "the proof is not stored");
  written.push(i.guestEmail as string);
  return { ok: true, booking: { id: "b1", guestName: "x", guestEmail: i.guestEmail, boatId: "boat_1", message: null } };
};
(db.guestConversationRepository as unknown as Record<string, unknown>).getOrCreateForBooking = async () => ({});
(db.prisma.booking as unknown as Record<string, unknown>).findUnique = async () => null;

let app: FastifyInstance;
before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});
after(async () => {
  await app?.close();
  await resend.close();
});
beforeEach(() => {
  written = [];
  resend.sent.length = 0;
  resend.fail(null);
});

let n = 0;
const post = (path: string, payload: object, headers: Record<string, string> = {}, ip = `10.9.0.${++n}`) =>
  app.inject({ method: "POST", url: `/api/v1/bookings${path}`, payload, headers, remoteAddress: ip });
const book = (guestEmail: string, over: object = {}, headers = {}) =>
  post("", { boatId: "boat_1", guestName: "Ayşe Deneme", guestEmail, guestPhone: "0532 000 00 00", guestCount: 2, rentalType: "DAILY", startDate: "2027-06-01", endDate: "2027-06-03", ...over }, headers);
const mailedCode = () => /Kod: (\d{6})/.exec(resend.sent.at(-1)!.body.text)![1]!;
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");
const signedIn = async (email: string) => ({
  authorization: `Bearer ${await new SignJWT({ role: "authenticated", email }).setProtectedHeader({ alg: "HS256" }).setSubject("c1").setAudience("authenticated").setExpirationTime("10m").sign(new TextEncoder().encode(SIGNING))}`,
});

test("the code from the e-mail lets the request through, once or for several boats", async () => {
  const refused = await book("ayse@example.com");
  assert.equal(refused.statusCode, 403);
  assert.equal(refused.json().code, "EMAIL_NOT_VERIFIED");

  const first = await post("/email-code", { email: "Ayse@Example.com" });
  assert.equal(first.statusCode, 202, first.body);
  assert.deepEqual(Object.keys(first.json()).sort(), ["ticket", "validMinutes"]);
  const mail = resend.sent[0]!.body;
  const code = mailedCode();
  assert.deepEqual(mail.to, ["ayse@example.com"]);
  assert.ok(!mail.subject.includes(code) && !first.body.includes(code), "the code is only inside the e-mail");

  const { ticket } = first.json();
  const miss = await post("/email-code/verify", { ticket, code: wrong(code) });
  assert.equal(miss.json().code, "EMAIL_CODE_WRONG");
  const ok = await post("/email-code/verify", { ticket, code });
  assert.equal(ok.statusCode, 200, ok.body);
  const emailProof = ok.json().proof;
  assert.equal((await book("AYSE@example.com", { emailProof })).statusCode, 201);
  assert.equal((await book("ayse@example.com", { emailProof })).statusCode, 201);
  assert.equal((await book("baskasi@example.com", { emailProof })).statusCode, 403, "the proof is for one address");
  assert.equal(written.length, 2);
});

test("a changed, foreign or old proof does not pass", async () => {
  const good = issueEmailProof("ayse@example.com");
  const [, signature] = good.split(".");
  const forged = `${Buffer.from(JSON.stringify({ email: "ayse@example.com", exp: Date.now() + 9e9 })).toString("base64url")}.${signature}`;
  const old = issueEmailProof("ayse@example.com", Date.now() - 25 * 3_600_000);
  for (const emailProof of [forged, old, `${good}.x`, "x", ""]) {
    assert.equal((await book("ayse@example.com", { emailProof })).statusCode, 403, emailProof);
  }
  assert.equal(written.length, 0);
});

test("a signed-in customer needs no code for the account's own address only", async () => {
  const headers = await signedIn("uye@example.com");
  assert.equal((await book("Uye@example.com", {}, headers)).statusCode, 201);
  assert.equal((await book("baskasi@example.com", {}, headers)).statusCode, 403);
  assert.equal((await book("uye@example.com", {}, { authorization: "Bearer bozuk" })).statusCode, 403);
});

test("five wrong codes close the ticket; no address gets more than five codes an hour", async () => {
  const { ticket } = (await post("/email-code", { email: "bes@example.com" })).json();
  const code = mailedCode();
  for (let i = 0; i < 5; i++) await post("/email-code/verify", { ticket, code: wrong(code) });
  assert.equal((await post("/email-code/verify", { ticket, code })).json().code, "EMAIL_CODE_LOCKED");
  for (let i = 0; i < 4; i++) assert.equal((await post("/email-code", { email: "bes@example.com" })).statusCode, 202);
  const sent = resend.sent.length;
  const res = await post("/email-code", { email: "BES@example.com" });
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  assert.equal(resend.sent.length, sent);
});

test("without the e-mail the guest hears it at once", async () => {
  resend.fail({ status: 422, name: "validation_error", message: "deneme" });
  const res = await post("/email-code", { email: "gitmedi@example.com" });
  assert.equal(res.statusCode, 503);
  assert.equal(res.json().code, "MAIL_FAILED");
});

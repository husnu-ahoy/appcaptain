import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { startMockResend } from "./mail-mock-resend.ts";

/**
 * Captain sign-up with a code from the e-mail: no account before the code, five
 * guesses per code, ten minutes, and the same answer for a registered address.
 * Real routes and e-mails; the database is stubbed.
 */

const resend = await startMockResend();
process.env.RESEND_API_KEY = "re_test_key_not_real";
process.env.RESEND_API_URL = resend.url;

const db = await import("@ahoy/database");
const codes = await import("../src/modules/auth-captain/services/signup-code.service.ts");
const { RateLimiter } = await import("../src/lib/rate-limit.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const auth = db.authRepository as unknown as Stubbed;

// Made-up value; the plain name keeps secret scanners quiet.
const CHOSEN = "DogruSifre2030";
type Row = { id: string; email: string; fullName: string | null; role: string; passwordHash: string | null; suspendedAt: null };
let rows: Map<string, Row>;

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
  rows = new Map();
  resend.sent.length = 0;
  resend.fail(null);
  auth.findByEmail = async (email: never) => rows.get((email as string).toLowerCase()) ?? null;
  auth.createCaptain = async (input: never) => {
    const data = input as { email: string; passwordHash: string; fullName: string };
    const row: Row = { id: `00000000-0000-4000-8000-00000000000${rows.size + 1}`, role: "OWNER", suspendedAt: null, ...data };
    rows.set(data.email, row);
    return row;
  };
  auth.saveRefreshToken = async () => undefined;
});

let ips = 0;
const post = (step: "start" | "verify", payload: object, ip = `10.7.0.${++ips}`) =>
  app.inject({ method: "POST", url: `/api/v1/auth/signup/${step}`, payload, remoteAddress: ip });
const start = (email: string) => post("start", { email, password: CHOSEN, fullName: "Deniz Kaptan" });
const verify = (ticket: string, code: string) => post("verify", { ticket, code, password: CHOSEN, fullName: "Deniz Kaptan" });
const mailedCode = () => /Kod: (\d{6})/.exec(resend.sent.at(-1)!.body.text)![1]!;
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

test("the code from the e-mail opens the account; before it there is none", async () => {
  const first = await start("Deniz@Example.com");
  assert.equal(first.statusCode, 202, first.body);
  assert.deepEqual(Object.keys(first.json()).sort(), ["ticket", "validMinutes"]);
  assert.equal(rows.size, 0, "nothing is created yet");
  assert.equal(first.headers["set-cookie"], undefined);

  const mail = resend.sent[0]!.body;
  const code = mailedCode();
  assert.deepEqual(mail.to, ["deniz@example.com"]);
  assert.ok(!mail.subject.includes(code), "not on the lock screen");
  const payload = Buffer.from(first.json().ticket.split(".")[0], "base64url").toString();
  assert.ok(!payload.includes(`"${code}"`), "the browser never receives the code");

  const done = await verify(first.json().ticket, code);
  assert.equal(done.statusCode, 201, done.body);
  assert.equal(done.json().user.email, "deniz@example.com");
  assert.ok(done.json().accessToken);
  assert.notEqual(rows.get("deniz@example.com")!.passwordHash, CHOSEN);
  assert.ok(resend.sent.some((m) => m.body.subject.includes("hoş geldin")), "welcome only after the code");

  const again = await verify(first.json().ticket, code);
  assert.equal(again.statusCode, 409, "a used code opens nothing more");
  assert.equal(rows.size, 1);
});

test("five wrong guesses kill the code, even for the right one after them", async () => {
  const { ticket } = (await start("tahmin@example.com")).json();
  const code = mailedCode();
  for (let left = 4; left >= 1; left--) {
    const res = await verify(ticket, wrong(code));
    assert.equal(res.json().code, "SIGNUP_CODE_WRONG");
    assert.match(res.json().message, new RegExp(`${left} deneme`));
  }
  assert.equal((await verify(ticket, wrong(code))).json().code, "SIGNUP_CODE_LOCKED");
  assert.equal((await verify(ticket, code)).json().code, "SIGNUP_CODE_LOCKED");
  assert.equal(rows.size, 0);
});

test("a code dies after ten minutes, and a changed ticket is refused", async () => {
  const issued = codes.issueSignupCode("sure@example.com", Date.now() - codes.SIGNUP_CODE_TTL_MS - 1);
  assert.equal((await verify(issued.ticket, issued.code)).json().code, "SIGNUP_CODE_EXPIRED");

  const own = codes.issueSignupCode("ben@example.com");
  const [payload, signature] = own.ticket.split(".");
  const data = JSON.parse(Buffer.from(payload!, "base64url").toString());
  const forged = Buffer.from(JSON.stringify({ ...data, email: "baskasi@example.com" })).toString("base64url");
  assert.equal((await verify(`${forged}.${signature}`, own.code)).statusCode, 400);

  // A code belongs to its own ticket.
  const other = codes.issueSignupCode("ben@example.com");
  if (other.code !== own.code) assert.equal((await verify(own.ticket, other.code)).json().code, "SIGNUP_CODE_WRONG");
  assert.equal(rows.size, 0);
});

test("a registered address gets the same answer and a different e-mail", async () => {
  const fresh = await start("yeni@example.com");
  rows.set("kayitli@example.com", { id: "x", email: "kayitli@example.com", fullName: "Eski", role: "OWNER", passwordHash: "x", suspendedAt: null });
  const taken = await start("kayitli@example.com");
  assert.equal(taken.statusCode, fresh.statusCode);
  assert.deepEqual(Object.keys(taken.json()), Object.keys(fresh.json()));
  const mail = resend.sent.at(-1)!.body;
  assert.match(mail.subject, /zaten var/);
  assert.doesNotMatch(mail.text, /Kod:/);
  assert.equal((await verify(taken.json().ticket, "123456")).statusCode, 400);
});

test("no code screen when the e-mail could not be sent", async () => {
  resend.fail({ status: 500, name: "application_error", message: "down" });
  const res = await start("gitmeyen@example.com");
  assert.equal(res.statusCode, 503);
  assert.equal(res.json().code, "MAIL_FAILED");
});

test("the old one-step sign-up is gone", async () => {
  const res = await app.inject({ method: "POST", url: "/api/v1/auth/signup", payload: { email: "eski@example.com", password: CHOSEN, fullName: "Eski Yol" } });
  assert.equal(res.statusCode, 404);
});

test("guesses are refused, not waved through, when they cannot be counted", async () => {
  const broken = new RateLimiter("x", [{ limit: 5, ms: 1000 }], async () => { throw new Error("db down"); }, () => undefined);
  assert.equal((await broken.hit("a")).ok, true);
  await assert.rejects(broken.hit("a", { strict: true }), /db down/);
});

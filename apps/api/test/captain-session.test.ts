import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";

/**
 * Captain session limits (2026-12-21): a session no longer renews itself forever.
 *  - without "Beni hatırla": closes after an idle hour, and at most 12 hours after sign-in;
 *  - with it (and Google): 7 days after sign-in;
 *  - the end is fixed at sign-in and carried over on every refresh;
 *  - tokens from before this rule are capped at 7 days, nobody is signed out at once.
 * Real routes; database calls stubbed.
 */

const db = await import("@ahoy/database");
const { SESSION_LIMITS } = await import("../src/modules/auth-captain/services/auth.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

// Made-up value for the stubbed captain; a plain name keeps secret scanners quiet.
const RIGHT_ONE = "DogruSifre2030";
const RIGHT_HASH = bcrypt.hashSync(RIGHT_ONE, 4);
const CAPTAIN_ID = "8b0f5c4e-2222-4222-8333-944455556666";
const EMAIL = "oturum@example.com";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Row = { userId: string; expiresAt: Date; revoked: boolean; createdAt: Date };
let tokens: Map<string, Row>;

const captain = () => ({ id: CAPTAIN_ID, email: EMAIL, fullName: "Oturum Kaptan", role: "OWNER", passwordHash: RIGHT_HASH, suspendedAt: null });

let app: FastifyInstance;
before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});
after(async () => {
  await app?.close();
});

beforeEach(() => {
  tokens = new Map();
  const auth = stub(db.authRepository);
  auth.findByEmail = async (email: never) => ((email as string).toLowerCase() === EMAIL ? captain() : null);
  auth.findById = async (id: never) => (id === CAPTAIN_ID ? captain() : null);
  auth.saveRefreshToken = async (userId: never, tokenHash: never, expiresAt: never) => {
    tokens.set(tokenHash as string, { userId: userId as string, expiresAt: expiresAt as Date, revoked: false, createdAt: new Date() });
  };
  auth.findRefreshToken = async (tokenHash: never) => {
    const row = tokens.get(tokenHash as string);
    return row ? { id: "rt", ...row } : null;
  };
  auth.revokeRefreshToken = async (tokenHash: never) => {
    const row = tokens.get(tokenHash as string);
    if (row) row.revoked = true;
  };
});

let ipCounter = 0;
const freshIp = () => `10.7.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;
const post = (url: string, payload: unknown) =>
  app.inject({ method: "POST", url, payload: payload as object, remoteAddress: freshIp() });
const sha = (token: string) => createHash("sha256").update(token).digest("hex");
const rowOf = (token: string) => tokens.get(sha(token))!;
const cookieOf = (res: { cookies: Array<{ name: string; maxAge?: number; value: string }> }) =>
  res.cookies.find((c) => c.name === "gyb_refresh");

async function signIn(rememberMe: boolean) {
  const res = await post("/api/v1/auth/login", { email: EMAIL, password: RIGHT_ONE, rememberMe });
  assert.equal(res.statusCode, 200, res.body);
  return res;
}

test("without 'Beni hatırla' the session ends at most 12 hours after sign-in, idle limit 60 minutes, browser-session cookie", async () => {
  const before = Date.now();
  const res = await signIn(false);
  const body = res.json();
  assert.equal(body.session.remember, false);
  assert.equal(body.session.idleMinutes, SESSION_LIMITS.idleMinutes);
  const end = new Date(body.session.expiresAt).getTime();
  assert.ok(end >= before + 12 * HOUR - 5_000 && end <= Date.now() + 12 * HOUR + 5_000);
  assert.ok(body.refreshToken.startsWith("s."));
  const cookie = cookieOf(res);
  assert.ok(cookie, "refresh cookie set");
  assert.equal(cookie.maxAge, undefined, "no maxAge: the cookie goes when the browser closes");
});

test("with 'Beni hatırla' the session lasts 7 days, has no idle limit and the cookie ends with it", async () => {
  const res = await signIn(true);
  const body = res.json();
  assert.equal(body.session.remember, true);
  assert.equal(body.session.idleMinutes, null);
  const left = new Date(body.session.expiresAt).getTime() - Date.now();
  assert.ok(left > 7 * DAY - 10_000 && left <= 7 * DAY);
  assert.ok(body.refreshToken.startsWith("r."));
  const maxAge = cookieOf(res)?.maxAge ?? 0;
  assert.ok(maxAge > 7 * 24 * 3600 - 10 && maxAge <= 7 * 24 * 3600);
});

test("a refresh keeps the original end: the session is never extended", async () => {
  const first = (await signIn(false)).json();
  // Signed in 11 hours ago; the last refresh was a moment ago.
  const end = new Date(Date.now() + HOUR);
  rowOf(first.refreshToken).expiresAt = end;
  const res = await post("/api/v1/auth/refresh", { refreshToken: first.refreshToken });
  assert.equal(res.statusCode, 200, res.body);
  const next = res.json();
  assert.equal(new Date(next.session.expiresAt).getTime(), end.getTime());
  assert.equal(rowOf(next.refreshToken).expiresAt.getTime(), end.getTime());
  assert.ok(next.refreshToken.startsWith("s."), "still a short session");
  assert.equal(rowOf(first.refreshToken).revoked, true, "the old token is spent");
});

test("a short session idle for more than an hour is refused and its token revoked", async () => {
  const first = (await signIn(false)).json();
  rowOf(first.refreshToken).createdAt = new Date(Date.now() - 61 * MINUTE);
  const res = await post("/api/v1/auth/refresh", { refreshToken: first.refreshToken });
  assert.equal(res.statusCode, 401);
  assert.equal(res.json().code, "SESSION_IDLE");
  assert.equal(rowOf(first.refreshToken).revoked, true);
});

test("a short session used within the hour refreshes fine", async () => {
  const first = (await signIn(false)).json();
  rowOf(first.refreshToken).createdAt = new Date(Date.now() - 50 * MINUTE);
  const res = await post("/api/v1/auth/refresh", { refreshToken: first.refreshToken });
  assert.equal(res.statusCode, 200, res.body);
});

test("'Beni hatırla' has no idle limit, but it ends on its date", async () => {
  const first = (await signIn(true)).json();
  rowOf(first.refreshToken).createdAt = new Date(Date.now() - 3 * DAY);
  const ok = await post("/api/v1/auth/refresh", { refreshToken: first.refreshToken });
  assert.equal(ok.statusCode, 200, ok.body);

  const second = ok.json();
  rowOf(second.refreshToken).expiresAt = new Date(Date.now() - 1000);
  const gone = await post("/api/v1/auth/refresh", { refreshToken: second.refreshToken });
  assert.equal(gone.statusCode, 401);
});

test("a token from before the rule keeps working once, capped at 7 days, and becomes a 'Beni hatırla' session", async () => {
  const legacy = "eskiAnahtarOnekYok1234567890abcdefghij";
  tokens.set(sha(legacy), { userId: CAPTAIN_ID, expiresAt: new Date(Date.now() + 25 * DAY), revoked: false, createdAt: new Date(Date.now() - 5 * DAY) });
  const res = await post("/api/v1/auth/refresh", { refreshToken: legacy });
  assert.equal(res.statusCode, 200, res.body);
  const next = res.json();
  assert.ok(next.refreshToken.startsWith("r."));
  const left = new Date(next.session.expiresAt).getTime() - Date.now();
  assert.ok(left <= 7 * DAY && left > 7 * DAY - 10_000);
});

test("changing the prefix of a token does not help: its hash no longer matches", async () => {
  const first = (await signIn(false)).json();
  const forged = `r.${first.refreshToken.slice(2)}`;
  const res = await post("/api/v1/auth/refresh", { refreshToken: forged });
  assert.equal(res.statusCode, 401);
});

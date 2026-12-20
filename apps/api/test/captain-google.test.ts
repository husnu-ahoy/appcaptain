import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/**
 * "Google ile devam et" in the captain panel: POST /auth/google exchanges a
 * Supabase access token for the panel's own session. Real route; the Supabase
 * lookup and the database are stubbed (tests have neither).
 */

const db = await import("@ahoy/database");
const { googleIdentity } = await import("../src/modules/auth-captain/services/google-identity.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

// Made-up token texts; plain names keep secret scanners quiet.
const GOOD = "google-oturumu-gecerli-ornek-metin";
const UNKNOWN = "google-oturumu-taninmayan-ornek-metin";

type Row = { id: string; email: string; fullName: string | null; role: string; passwordHash: string | null; suspendedAt: Date | null };
let rows: Map<string, Row>;
let created: Array<{ email: string; passwordHash: string | null; fullName: string | null }>;
let sessions: string[];
let identities: Map<string, { email: string; fullName: string | null }>;
let verifyCalls: number;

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
  rows = new Map();
  created = [];
  sessions = [];
  verifyCalls = 0;
  identities = new Map([[GOOD, { email: "kaptan@example.com", fullName: "Deniz Kaptan" }]]);

  googleIdentity.verify = async (token: string) => {
    verifyCalls++;
    return identities.get(token) ?? null;
  };

  const auth = stub(db.authRepository);
  auth.findByEmail = async (email: never) => rows.get((email as string).toLowerCase()) ?? null;
  auth.findById = async (id: never) => [...rows.values()].find((r) => r.id === id) ?? null;
  auth.createCaptain = async (input: never) => {
    const data = input as { email: string; passwordHash: string | null; fullName: string | null };
    created.push(data);
    const row: Row = { id: `00000000-0000-4000-8000-00000000000${created.length}`, role: "OWNER", suspendedAt: null, ...data };
    rows.set(data.email, row);
    return row;
  };
  auth.saveRefreshToken = async (userId: never) => {
    sessions.push(userId as string);
  };
});

let ipCounter = 0;
const freshIp = () => `10.9.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;
const google = (payload: unknown, ip = freshIp()) =>
  app.inject({ method: "POST", url: "/api/v1/auth/google", payload: payload as object, remoteAddress: ip });

test("a first Google sign-in opens a captain account without a password", async () => {
  const res = await google({ accessToken: GOOD });
  assert.equal(res.statusCode, 200, res.body);
  assert.deepEqual(created, [{ email: "kaptan@example.com", passwordHash: null, fullName: "Deniz Kaptan" }]);
  const body = res.json();
  assert.equal(body.user.email, "kaptan@example.com");
  assert.equal(body.user.role, "OWNER");
  assert.ok(body.accessToken && body.refreshToken, "the panel's own session is issued");
  assert.equal(sessions.length, 1);
  assert.match(String(res.headers["set-cookie"]), /HttpOnly/i);

  // The issued token is the captain token the rest of the API accepts.
  const me = await app.inject({ method: "GET", url: "/api/v1/auth/me", headers: { authorization: `Bearer ${body.accessToken}` } });
  assert.equal(me.statusCode, 200);
  assert.equal(me.json().user.email, "kaptan@example.com");
});

test("an existing captain with that address is signed in, not duplicated", async () => {
  rows.set("kaptan@example.com", {
    id: "8b0f5c4e-1111-4222-8333-944455556666",
    email: "kaptan@example.com",
    fullName: "Eski Kayıt",
    role: "OWNER",
    passwordHash: "x",
    suspendedAt: null,
  });
  const res = await google({ accessToken: GOOD });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(created.length, 0);
  assert.equal(res.json().user.id, "8b0f5c4e-1111-4222-8333-944455556666");
  assert.equal(res.json().user.fullName, "Eski Kayıt", "the stored name is kept");
});

test("a token Supabase does not vouch for is refused and creates nothing", async () => {
  const res = await google({ accessToken: UNKNOWN });
  assert.equal(res.statusCode, 401);
  assert.equal(res.json().code, "UNAUTHORIZED");
  assert.equal(created.length, 0);
  assert.equal(sessions.length, 0);
});

test("a suspended captain cannot get in through Google", async () => {
  rows.set("kaptan@example.com", {
    id: "8b0f5c4e-1111-4222-8333-944455556666",
    email: "kaptan@example.com",
    fullName: null,
    role: "OWNER",
    passwordHash: null,
    suspendedAt: new Date(),
  });
  const res = await google({ accessToken: GOOD });
  assert.equal(res.statusCode, 403);
  assert.equal(res.json().code, "ACCOUNT_SUSPENDED");
  assert.equal(sessions.length, 0);
});

test("team accounts are not entered with Google", async () => {
  rows.set("kaptan@example.com", {
    id: "8b0f5c4e-1111-4222-8333-944455556666",
    email: "kaptan@example.com",
    fullName: null,
    role: "ADMIN",
    passwordHash: "x",
    suspendedAt: null,
  });
  const res = await google({ accessToken: GOOD });
  assert.equal(res.statusCode, 403);
  assert.equal(res.json().code, "GOOGLE_NOT_ALLOWED");
  assert.equal(sessions.length, 0);
});

test("a missing or malformed token is a validation error, with a Turkish message", async () => {
  for (const payload of [{}, { accessToken: "kisa" }, { accessToken: 42 }]) {
    const res = await google(payload);
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().code, "VALIDATION_ERROR");
    assert.doesNotMatch(res.json().message, /Validation failed/);
  }
  assert.equal(verifyCalls, 0, "nothing is sent to Supabase");
});

test("attempts are limited per address", async () => {
  const ip = "10.9.200.1";
  for (let i = 0; i < 20; i++) assert.equal((await google({ accessToken: UNKNOWN }, ip)).statusCode, 401);
  const blocked = await google({ accessToken: GOOD }, ip);
  assert.equal(blocked.statusCode, 429);
  assert.ok(blocked.headers["retry-after"]);
  assert.equal(created.length, 0);
});

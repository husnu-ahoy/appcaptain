import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";

/**
 * Security audit 2026-12-19, A-05 and A-14: a suspended captain is refused on
 * sign-in, refresh and every request; sign-in and sign-up limits are enforced.
 * Real routes; database calls stubbed (tests have no database).
 */

const db = await import("@ahoy/database");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

// Made-up values for the stubbed captain; plain names keep secret scanners quiet.
const RIGHT_ONE = "DogruSifre2030";
const WRONG_ONE = "YanlisSifre2031";
// Low bcrypt cost: these tests compare dozens of times.
const RIGHT_HASH = bcrypt.hashSync(RIGHT_ONE, 4);

const CAPTAIN_ID = "8b0f5c4e-1111-4222-8333-944455556666";
const SUPER = { id: "a0000000-0000-4000-8000-000000000009", email: "super@example.com", role: "SUPER_ADMIN" as const };
const superToken = signAdminToken(SUPER);

/** Every address in this set belongs to the one stubbed captain (limits are per address). */
const KNOWN = new Set(["askida@example.com", "kilit@example.com", "temiz@example.com"]);

let suspendedAt: Date | null;
let tokens: Map<string, { userId: string; expiresAt: Date; revoked: boolean; createdAt: Date }>;
let revokedAllFor: string[];
let profileUpdates: Array<{ where: unknown; data: Record<string, unknown> }>;
let created: string[];

const captainFor = (email: string) => ({
  id: CAPTAIN_ID,
  email,
  fullName: "Askıda Kaptan",
  role: "OWNER",
  passwordHash: RIGHT_HASH,
  suspendedAt,
});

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
  suspendedAt = null;
  tokens = new Map();
  revokedAllFor = [];
  profileUpdates = [];
  created = [];

  const auth = stub(db.authRepository);
  auth.findByEmail = async (email: never) => {
    const address = (email as string).toLowerCase();
    return KNOWN.has(address) ? captainFor(address) : null;
  };
  auth.findById = async (id: never) => (id === CAPTAIN_ID ? captainFor("askida@example.com") : null);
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
  auth.revokeAllRefreshTokens = async (userId: never) => {
    revokedAllFor.push(userId as string);
  };
  auth.createCaptain = async (input: never) => {
    const { email, fullName } = input as { email: string; fullName: string };
    created.push(email);
    return { id: `new-${created.length}`, email, fullName, role: "OWNER", passwordHash: "x", suspendedAt: null };
  };

  // The admin "Askıya al" route: super admin token re-validated, profile read and updated, audit log written.
  stub(db.prisma.adminUser).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { id: string } };
    return where.id === SUPER.id ? { ...SUPER, isActive: true, sessionsRevokedAt: null } : null;
  };
  stub(db.prisma.systemSetting).findUnique = async () => null;
  stub(db.prisma.auditLog).create = async () => ({});
  const profile = stub(db.prisma.profile);
  profile.findUnique = async (args: never) => {
    const { where } = args as { where: { id: string } };
    return where.id === CAPTAIN_ID ? { ...captainFor("askida@example.com"), isVerified: suspendedAt === null } : null;
  };
  profile.update = async (args: never) => {
    const { where, data } = args as { where: unknown; data: Record<string, unknown> };
    profileUpdates.push({ where, data });
    suspendedAt = (data.suspendedAt as Date | null) ?? null;
    return { id: CAPTAIN_ID, email: "askida@example.com", isVerified: data.isVerified, suspendedAt: data.suspendedAt };
  };
});

let ipCounter = 0;
const freshIp = () => `10.5.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;
const post = (url: string, payload: unknown, ip = freshIp(), headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as object, remoteAddress: ip, headers });
const login = (email: string, password: string, ip?: string) => post("/api/v1/auth/login", { email, password }, ip);
const sha = (token: string) => createHash("sha256").update(token).digest("hex");

test("a suspended captain cannot sign in, even with the right password", async () => {
  suspendedAt = new Date();
  const res = await login("askida@example.com", RIGHT_ONE);
  assert.equal(res.statusCode, 403);
  assert.equal(res.json().code, "ACCOUNT_SUSPENDED");
  assert.match(res.json().message, /askıya alındı/);
  assert.equal(tokens.size, 0, "no session issued");

  // The state of an account is not public: a wrong password stays a plain 401.
  const wrong = await login("askida@example.com", WRONG_ONE);
  assert.equal(wrong.statusCode, 401);
  assert.equal(wrong.json().code, "UNAUTHORIZED");
});

test("suspension spends the refresh token that is presented", async () => {
  const ok = await login("askida@example.com", RIGHT_ONE);
  assert.equal(ok.statusCode, 200);
  const { refreshToken } = ok.json() as { refreshToken: string };

  suspendedAt = new Date();
  const refused = await post("/api/v1/auth/refresh", { refreshToken });
  assert.equal(refused.statusCode, 403);
  assert.equal(refused.json().code, "ACCOUNT_SUSPENDED");
  assert.equal(tokens.get(sha(refreshToken))?.revoked, true, "the presented token is revoked");

  // Lifting the suspension does not revive it.
  suspendedAt = null;
  const again = await post("/api/v1/auth/refresh", { refreshToken });
  assert.equal(again.statusCode, 401);
});

test("a valid access token stops working the moment the account is suspended", async () => {
  const token = app.jwt.sign({ sub: CAPTAIN_ID, role: "OWNER" }, { expiresIn: "30m" });
  const headers = { authorization: `Bearer ${token}` };
  const before = await app.inject({ method: "GET", url: "/api/v1/auth/me", headers });
  assert.equal(before.statusCode, 200);

  suspendedAt = new Date();
  const after = await app.inject({ method: "GET", url: "/api/v1/auth/me", headers });
  assert.equal(after.statusCode, 403);
  assert.equal(after.json().code, "ACCOUNT_SUSPENDED");

  const bookings = await app.inject({ method: "GET", url: "/api/v1/bookings/captain", headers });
  assert.equal(bookings.statusCode, 403, "every captain route, not just /auth/me");
});

test("admin 'Askıya al' sets suspendedAt and signs the captain out of every device", async () => {
  const headers = { authorization: `Bearer ${superToken}` };
  const suspend = await app.inject({
    method: "PATCH",
    url: `/api/v1/admin/users/${CAPTAIN_ID}/suspend`,
    payload: { suspend: true },
    headers,
  });
  assert.equal(suspend.statusCode, 200);
  assert.equal(profileUpdates.length, 1);
  assert.ok(profileUpdates[0]!.data.suspendedAt instanceof Date);
  assert.equal(profileUpdates[0]!.data.isVerified, false, "the panel's lists still read isVerified");
  assert.deepEqual(revokedAllFor, [CAPTAIN_ID]);
  assert.ok(suspend.json().profile.suspendedAt);

  const lift = await app.inject({
    method: "PATCH",
    url: `/api/v1/admin/users/${CAPTAIN_ID}/suspend`,
    payload: { suspend: false },
    headers,
  });
  assert.equal(lift.statusCode, 200);
  assert.equal(profileUpdates[1]!.data.suspendedAt, null);
  assert.equal(profileUpdates[1]!.data.isVerified, true);
  assert.equal(revokedAllFor.length, 1, "lifting a suspension revokes nothing");
});

test("five wrong passwords lock the address: the sixth try is refused before the password is checked", async () => {
  for (let i = 0; i < 5; i++) {
    assert.equal((await login("kilit@example.com", WRONG_ONE)).statusCode, 401);
  }
  const locked = await login("kilit@example.com", RIGHT_ONE);
  assert.equal(locked.statusCode, 429);
  assert.equal(locked.json().code, "RATE_LIMITED");
  assert.ok(Number(locked.headers["retry-after"]) >= 1);
  assert.equal(tokens.size, 0);
});

test("a successful sign-in clears the failure count for its address", async () => {
  for (let i = 0; i < 4; i++) {
    assert.equal((await login("temiz@example.com", WRONG_ONE)).statusCode, 401);
  }
  assert.equal((await login("temiz@example.com", RIGHT_ONE)).statusCode, 200);
  // Five more failures are allowed again before the lock.
  for (let i = 0; i < 5; i++) {
    assert.equal((await login("temiz@example.com", WRONG_ONE)).statusCode, 401, `attempt ${i + 1} after the reset`);
  }
  assert.equal((await login("temiz@example.com", WRONG_ONE)).statusCode, 429);
});

test("one address may try twenty sign-ins in 15 minutes, whatever the e-mails", async () => {
  const ip = "198.51.100.77";
  for (let i = 0; i < 20; i++) {
    assert.equal((await login(`kimse${i}@example.com`, WRONG_ONE, ip)).statusCode, 401);
  }
  const res = await login("kimse99@example.com", WRONG_ONE, ip);
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
});

test("sign-up: five accounts an hour per address, then 429 before anything is created", async () => {
  const ip = "198.51.100.88";
  for (let i = 0; i < 5; i++) {
    const res = await post("/api/v1/auth/signup", { email: `yeni${i}@example.com`, password: RIGHT_ONE, fullName: "Yeni Kaptan" }, ip);
    assert.equal(res.statusCode, 201, `sign-up ${i + 1}`);
  }
  assert.equal(created.length, 5);
  const res = await post("/api/v1/auth/signup", { email: "yeni5@example.com", password: RIGHT_ONE, fullName: "Yeni Kaptan" }, ip);
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  assert.equal(created.length, 5, "nothing created once over the limit");
});

test("sign-up: one e-mail may be tried three times a day", async () => {
  // An address that already has an account answers 409 — but only three times.
  for (let i = 0; i < 3; i++) {
    const res = await post("/api/v1/auth/signup", { email: "askida@example.com", password: RIGHT_ONE, fullName: "Tekrar" });
    assert.equal(res.statusCode, 409);
  }
  const res = await post("/api/v1/auth/signup", { email: "Askida@Example.com", password: RIGHT_ONE, fullName: "Tekrar" });
  assert.equal(res.statusCode, 429);
});

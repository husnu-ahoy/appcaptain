import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";

/**
 * Admin sign-in (security audit 2026-12-19, A-14 and A-04): limits shared by
 * every instance, no account probing, a same-site cookie. Database stubbed.
 */

const db = await import("@ahoy/database");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

const RIGHT_ONE = "YoneticiSifre2030";
const WRONG_ONE = "YanlisSifre2031";
const RIGHT_HASH = bcrypt.hashSync(RIGHT_ONE, 4);

const ADMIN = {
  id: "a0000000-0000-4000-8000-000000000001",
  email: "yonetici@example.com",
  fullName: "Yönetici",
  role: "ADMIN",
  passwordHash: RIGHT_HASH,
  isActive: true,
  sessionsRevokedAt: null,
};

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
  stub(db.prisma.adminUser).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { email?: string; id?: string } };
    return where.id === ADMIN.id ? ADMIN : null;
  };
  // Sign-in looks the address up without regard to case.
  stub(db.prisma.adminUser).findFirst = async (args: never) => {
    const { where } = args as unknown as { where: { email: { equals: string; mode: string } } };
    assert.equal(where.email.mode, "insensitive");
    return where.email.equals.toLowerCase() === ADMIN.email ? ADMIN : null;
  };
  // The old per-e-mail counter lived in system_settings; nothing may touch it any more.
  const settings = stub(db.prisma.systemSetting);
  settings.findUnique = async () => assert.fail("system_settings read during login");
  settings.upsert = async () => assert.fail("system_settings written during login");
  settings.deleteMany = async () => assert.fail("system_settings deleted during login");
});

let ipCounter = 0;
const freshIp = () => `10.6.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;
const login = (email: string, password: string, ip = freshIp()) =>
  app.inject({ method: "POST", url: "/api/v1/admin/auth/login", payload: { email, password }, remoteAddress: ip });

test("an unknown e-mail and a wrong password get the same answer", async () => {
  const unknown = await login("kimse@example.com", WRONG_ONE);
  const wrong = await login(ADMIN.email, WRONG_ONE);
  assert.equal(unknown.statusCode, 401);
  assert.equal(wrong.statusCode, 401);
  assert.deepEqual(unknown.json(), wrong.json());
  assert.equal(unknown.json().message, "E-posta veya şifre hatalı");
});

test("a successful sign-in sets a Lax, HttpOnly cookie; the token never reaches page scripts", async () => {
  const res = await login(ADMIN.email, RIGHT_ONE);
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().token, undefined);
  assert.equal(res.json().admin.email, ADMIN.email);
  const cookie = String(res.headers["set-cookie"]);
  assert.match(cookie, /^admin_token=/);
  assert.match(cookie, /SameSite=Lax/i);
  assert.doesNotMatch(cookie, /SameSite=None/i);
  assert.match(cookie, /HttpOnly/i);
});

test("the cookie is Lax only when panel and API share a site (production)", async () => {
  const { adminCookieSameSite } = await import("../src/modules/admin/auth/admin-auth.controller.ts");
  const { env } = await import("../src/config/env.ts");
  const saved = env.NODE_ENV;
  (env as { NODE_ENV: string }).NODE_ENV = "production";
  try {
    assert.equal(adminCookieSameSite("https://admin.ahoyboat.com", "api.ahoyboat.com"), "lax");
    // The live panel used the vercel.app alias on 2026-12-19: Lax broke login there.
    assert.equal(adminCookieSameSite("https://admin.ahoyboat.com", "ahoy-boat.vercel.app"), "none");
    assert.equal(adminCookieSameSite("https://ahoy-admin.vercel.app", "ahoy-boat.vercel.app"), "none");
    assert.equal(adminCookieSameSite(undefined, "api.ahoyboat.com"), "none");
  } finally {
    (env as { NODE_ENV: string }).NODE_ENV = saved;
  }
  assert.equal(adminCookieSameSite("https://evil.example", "api.ahoyboat.com"), "lax", "dev/test always Lax");
});

test("five failures lock the e-mail for 15 minutes, a success clears the count", async () => {
  // The success above reset the counter for this address: five fresh failures are allowed.
  for (let i = 0; i < 5; i++) {
    assert.equal((await login(ADMIN.email, WRONG_ONE)).statusCode, 401, `failure ${i + 1}`);
  }
  const locked = await login(ADMIN.email, RIGHT_ONE);
  assert.equal(locked.statusCode, 429);
  assert.equal(locked.json().code, "RATE_LIMITED");
  assert.ok(Number(locked.headers["retry-after"]) >= 1);
  assert.equal(locked.json().token, undefined);
});

test("one address may try twenty sign-ins in 15 minutes, whatever the e-mails", async () => {
  const ip = "198.51.100.5";
  for (let i = 0; i < 20; i++) {
    assert.equal((await login(`kimse${i}@example.com`, WRONG_ONE, ip)).statusCode, 401);
  }
  const res = await login("kimse99@example.com", WRONG_ONE, ip);
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  // Another address is not affected.
  assert.equal((await login("kimse99@example.com", WRONG_ONE)).statusCode, 401);
});

import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { startMockResend } from "./mail-mock-resend.ts";

/** Captain "Şifremi unuttum": the real routes and e-mails; database calls stubbed. */

const resend = await startMockResend();
process.env.RESEND_API_KEY = "re_test_key_not_real";
process.env.RESEND_API_URL = resend.url;
process.env.CAPTAIN_ORIGIN = "https://captain.example";
delete process.env.CAPTAIN_APP_URL;

const db = await import("@ahoy/database");
const reset = await import("../src/modules/auth-captain/services/password-reset.service.ts");

// Made-up values for the stubbed captain. Plain names keep secret scanners from
// reading them as credentials.
const FIRST_NEW = "YeniSifre2030";
const SECOND_NEW = "BaskaSifre2031";

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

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

const captain = { id: "8b0f5c4e-1111-4222-8333-944455556666", email: "kaptan@example.com", fullName: "Kemal Reis", role: "OWNER", passwordHash: "$2a$10$oldhasholdhasholdhasholdhasholdhasholdhashold" };
const KNOWN = new Set(["kaptan@example.com", "kaptan2@example.com"]);
let currentHash = captain.passwordHash;
let updates: Array<{ where: unknown; data: unknown }> = [];
let revoked = 0;

beforeEach(() => {
  resend.sent.length = 0;
  currentHash = captain.passwordHash;
  updates = [];
  revoked = 0;
  const repo = stub(db.authRepository);
  // Two addresses for the same captain: the per-address limit lives for the whole file.
  repo.findByEmail = async (email: never) => {
    const address = (email as string).toLowerCase();
    return KNOWN.has(address) ? { ...captain, email: address, passwordHash: currentHash } : null;
  };
  repo.findById = async (id: never) => (id === captain.id ? { ...captain, passwordHash: currentHash } : null);
  stub(db.prisma.profile).updateMany = async (args: never) => {
    const { where, data } = args as { where: { passwordHash: string }; data: { passwordHash: string } };
    updates.push({ where, data });
    if (where.passwordHash !== currentHash) return { count: 0 };
    currentHash = data.passwordHash;
    return { count: 1 };
  };
  stub(db.prisma.refreshToken).updateMany = async () => {
    revoked++;
    return { count: 2 };
  };
});

let ip = 0;
const post = (url: string, payload: unknown) => app.inject({ method: "POST", url, payload: payload as object, remoteAddress: `10.7.0.${++ip}` });
const tokenFrom = (text: string) => /reset-password#token=([A-Za-z0-9_.-]+)/.exec(text)?.[1];

test("tokens are signed and expire", () => {
  const token = reset.issueResetToken({ id: captain.id, passwordHash: captain.passwordHash }, 1_000);
  assert.ok(reset.readResetToken(token, 1_001));
  assert.equal(reset.readResetToken(token, 1_000 + reset.RESET_TTL_MS), null, "expired after an hour");
  const [payload, signature] = token.split(".");
  assert.equal(reset.readResetToken(`${payload}.${signature!.slice(0, -2)}AA`, 1_001), null, "tampered signature");
  const forged = Buffer.from(JSON.stringify({ v: 1, sub: "someone-else", exp: 9e12, fp: "x" })).toString("base64url");
  assert.equal(reset.readResetToken(`${forged}.${signature}`, 1_001), null, "a payload needs its own signature");
  assert.equal(reset.readResetToken("x".repeat(700)), null);
});

test("forgot-password answers the same for any address and mails only real captains", async () => {
  const unknown = await post("/api/v1/auth/forgot-password", { email: "nobody@example.com" });
  assert.equal(unknown.statusCode, 202);
  assert.equal(resend.sent.length, 0);

  const known = await post("/api/v1/auth/forgot-password", { email: "Kaptan@Example.com" });
  assert.equal(known.statusCode, 202);
  assert.deepEqual(known.json(), unknown.json());
  assert.equal(resend.sent.length, 1);
  const mail = resend.sent[0]!.body;
  assert.deepEqual(mail.to, ["kaptan@example.com"]);
  assert.ok(mail.html.includes('href="https://captain.example/reset-password#token='), "the token rides in the fragment");
  assert.ok(tokenFrom(mail.text));
});

test("a link works once, signs every device out, and dies with the old password", async () => {
  await post("/api/v1/auth/forgot-password", { email: "kaptan@example.com" });
  const token = tokenFrom(resend.sent[0]!.body.text)!;
  resend.sent.length = 0;

  const weak = await post("/api/v1/auth/reset-password", { token, password: "short" });
  assert.equal(weak.statusCode, 400);
  assert.equal(updates.length, 0);

  const ok = await post("/api/v1/auth/reset-password", { token, password: FIRST_NEW });
  assert.equal(ok.statusCode, 200);
  assert.equal(updates.length, 1);
  assert.notEqual(currentHash, captain.passwordHash, "stored as a new bcrypt hash");
  assert.ok(currentHash.startsWith("$2"));
  assert.equal(revoked, 1, "refresh tokens revoked");
  assert.equal(resend.sent[0]!.body.subject, "Şifren değiştirildi – Ahoy Kaptan");

  const again = await post("/api/v1/auth/reset-password", { token, password: SECOND_NEW });
  assert.equal(again.statusCode, 400);
  assert.equal(again.json().code, "RESET_LINK_INVALID");
});

test("forgot-password mails one address at most three times an hour", async () => {
  for (let i = 0; i < 5; i++) {
    const res = await post("/api/v1/auth/forgot-password", { email: "kaptan2@example.com" });
    assert.equal(res.statusCode, 202);
  }
  assert.equal(resend.sent.length, 3);
});

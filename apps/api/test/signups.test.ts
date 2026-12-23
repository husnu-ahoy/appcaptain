/**
 * Sign-ups of affiliates and boat owners: the public form's checks run before the database,
 * the ticket text the form writes is what the admin list reads back, and the e-mails escape
 * visitor text and keep it out of the confirmation.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";

let app: FastifyInstance;
before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
});
after(() => app.close());

const valid = { name: "Deniz Kaya", email: "Deniz@Example.com", channel: "YouTube", link: "@denizkaya", note: "" };
const post = (payload: object, remoteAddress: string) =>
  app.inject({ method: "POST", url: "/api/v1/public/affiliate-requests", payload, remoteAddress });

test("bad input is a 400, and nothing is stored without the human check", async () => {
  for (const bad of [
    { ...valid, name: " " },
    { ...valid, email: "yok" },
    { ...valid, channel: "Radyo" },
    { ...valid, link: "a" },
    { ...valid, note: "x".repeat(1001) },
  ]) {
    assert.equal((await post(bad, "203.0.113.41")).statusCode, 400);
  }
  const res = await post(valid, "203.0.113.42");
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().code, "TURNSTILE_REQUIRED");
});

test("the 6th try of a visitor within an hour is a 429", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await post(valid, "203.0.113.43")).statusCode, 400);
  const res = await post(valid, "203.0.113.43");
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
});

test("a typed line break cannot forge another line of the ticket", async () => {
  const { affiliateRequestSchema } = await import("../src/modules/affiliate/affiliate.controller.ts");
  const out = affiliateRequestSchema.parse({ ...valid, link: "@a\nNot: sahte" });
  assert.equal(out.link, "@a Not: sahte");
  assert.equal(out.email, "deniz@example.com");
});

test("the admin list reads the form's ticket text", async () => {
  const { readAffiliateMessage } = await import("../src/modules/admin/signups/admin-signups.controller.ts");
  assert.deepEqual(readAffiliateMessage("Kanal: YouTube\nAdres: @a\nNot: yok"), { channel: "YouTube", link: "@a", note: null });
  assert.deepEqual(readAffiliateMessage("Kanal: Şirket\nAdres: a.com\nNot: bir\niki"), { channel: "Şirket", link: "a.com", note: "bir\niki" });
  assert.deepEqual(readAffiliateMessage("serbest metin"), { channel: null, link: null, note: "serbest metin" });
  assert.deepEqual(readAffiliateMessage(undefined), { channel: null, link: null, note: null });
});

test("team e-mails escape visitor text; the confirmation carries none", async () => {
  const t = await import("../src/lib/mail/templates/signups.ts");
  const evil = '<a href="https://evil.example">tıkla</a>';
  const team = t.affiliateRequestForTeam({ ticketId: "cm1234567890abcdef", name: evil, email: "a@example.com", channel: "Blog", link: evil, note: evil });
  assert.doesNotMatch(team.html, /<a href="https:\/\/evil/);
  assert.match(team.html, /\/support\/cm1234567890abcdef/);
  const owner = t.captainSignupForTeam({ id: "p1", name: evil, email: "a@example.com", viaGoogle: true });
  assert.doesNotMatch(owner.html, /<a href="https:\/\/evil/);
  assert.match(owner.text, /Google ile/);
  assert.match(t.affiliateRequestReceived({ ticketId: "cm1234567890abcdef" }).subject, /#90ABCDEF/);
});

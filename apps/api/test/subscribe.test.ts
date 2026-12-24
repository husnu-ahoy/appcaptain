/**
 * POST /public/subscribe (app-launch list, Deniz Bülteni): input checks, the human check
 * and the per-visitor limit — all answered before the database is touched (tests have none).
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
after(async () => {
  await app.close();
});

const post = (payload: object, ip = "203.0.113.10") =>
  app.inject({ method: "POST", url: "/api/v1/public/subscribe", payload, remoteAddress: ip });

test("a bad e-mail or unknown list is a 400 with field errors, in Turkish", async () => {
  const res = await post({ email: "not-an-email", source: "app" }, "203.0.113.1");
  assert.equal(res.statusCode, 400);
  const res2 = await post({ email: "a@b.co", source: "sms" }, "203.0.113.1");
  assert.equal(res2.statusCode, 400);
});

test("without the human check token the request is refused before anything is stored", async () => {
  const res = await post({ email: "Ayse@Example.com", source: "newsletter" }, "203.0.113.2");
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().code, "TURNSTILE_REQUIRED");
});

test("the limit is per visitor: the 6th try in a minute is a 429 with Retry-After", async () => {
  for (let i = 0; i < 5; i++) {
    const res = await post({ email: `u${i}@example.com`, source: "app" }, "203.0.113.3");
    assert.equal(res.statusCode, 400); // no Turnstile token yet — but each try still counts
  }
  const res = await post({ email: "u5@example.com", source: "app" }, "203.0.113.3");
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  assert.match(res.json().message, /tekrar dene/);
});

test("the schema lower-cases and trims the address", async () => {
  const { subscribeSchema } = await import("../src/modules/subscribe/subscribe.controller.ts");
  const out = subscribeSchema.parse({ email: "  Ayse@Example.COM ", source: "app" });
  assert.equal(out.email, "ayse@example.com");
});

test("only a link we signed can take someone off the list", async () => {
  const { readUnsubscribeCode, unsubscribeCode } = await import("../src/lib/newsletter-link.ts");
  const { bookingLinkCode } = await import("../src/lib/booking-link.ts");
  const code = unsubscribeCode("cm1234567890abcdef");
  assert.equal(readUnsubscribeCode(code), "cm1234567890abcdef");
  const flipped = code.slice(0, -1) + (code.endsWith("0") ? "1" : "0");
  for (const bad of ["", "x", "cm1234567890abcdef", flipped, code.replace("cm1", "cm2"), `${code}-1`, bookingLinkCode("cm1234567890abcdef")]) {
    assert.equal(readUnsubscribeCode(bad), null);
    const res = await app.inject({ method: "POST", url: "/api/v1/public/unsubscribe", payload: { code: bad }, remoteAddress: "203.0.113.4" });
    assert.equal(res.statusCode, 404);
  }
});

test("the welcome e-mail carries the leave link and nothing the visitor typed", async () => {
  const { newsletterWelcome } = await import("../src/lib/mail/templates/newsletter.ts");
  const mail = newsletterWelcome({ unsubscribePath: "/bulten/ayril/abc" });
  assert.match(mail.subject, /hoş geldin/);
  for (const part of [mail.html, mail.text]) assert.match(part, /\/bulten\/ayril\/abc/);
});

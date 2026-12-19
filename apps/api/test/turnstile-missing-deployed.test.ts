import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

// Own process: a deployed API with no TURNSTILE_SECRET_KEY at all. Before
// 2026-12-19 this silently accepted every booking request, first message,
// support ticket and newsletter sign-up without a human check (audit A-13).
delete process.env.TURNSTILE_SECRET_KEY;
Object.assign(process.env, {
  NODE_ENV: "production",
  JWT_SECRET: "e".repeat(40),
  ADMIN_JWT_SECRET: "f".repeat(40),
});

let app: FastifyInstance;

before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});

after(() => app?.close());

test("without a secret, a deployed API refuses every Turnstile-protected form with 503", async () => {
  const { turnstileMode, turnstileFailClosed } = await import("../src/lib/turnstile.ts");
  assert.equal(turnstileMode, "off");
  assert.equal(turnstileFailClosed, true);

  for (const [url, payload] of [
    ["/api/v1/bookings", { boatId: "boat_1" }],
    ["/api/v1/public/subscribe", { email: "a@example.com", source: "newsletter" }],
    ["/api/v1/admin/support/tickets", { name: "A", email: "a@example.com", subject: "x", message: "y" }],
  ] as const) {
    const res = await app.inject({ method: "POST", url, payload });
    assert.equal(res.statusCode, 503, url);
    assert.equal(res.json().code, "TURNSTILE_NOT_CONFIGURED", url);
  }
});

test("read-only public routes are unaffected", async () => {
  const res = await app.inject({ method: "GET", url: "/api/v1/public/chat/status" });
  assert.equal(res.statusCode, 200);
});

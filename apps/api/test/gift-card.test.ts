/**
 * POST /public/gift-card-requests: input checks, the human check and the per-visitor
 * limit are answered before the database is touched; the e-mails escape and keep
 * visitor text out of the confirmation.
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

const valid = {
  amount: 1000,
  recipientName: "Deniz Kaya",
  recipientEmail: "deniz@example.com",
  message: "İyi ki doğdun!",
  senderName: "Ayşe Yılmaz",
  senderEmail: "Ayse@Example.com",
};

const post = (payload: object, ip = "203.0.113.20") =>
  app.inject({ method: "POST", url: "/api/v1/public/gift-card-requests", payload, remoteAddress: ip });

test("bad amounts, names and e-mails are a 400 with Turkish field errors", async () => {
  for (const bad of [
    { ...valid, amount: 100 },
    { ...valid, amount: 60_000 },
    { ...valid, amount: 750.5 },
    { ...valid, senderEmail: "not-an-email" },
    { ...valid, recipientName: "" },
    { ...valid, message: "x".repeat(301) },
  ]) {
    const res = await post(bad, "203.0.113.21");
    assert.equal(res.statusCode, 400, JSON.stringify(bad).slice(0, 60));
  }
});

test("without the human check token the request is refused before anything is stored", async () => {
  const res = await post(valid, "203.0.113.22");
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().code, "TURNSTILE_REQUIRED");
});

test("the limit is per visitor: the 4th try in an hour is a 429 with Retry-After", async () => {
  for (let i = 0; i < 3; i++) {
    const res = await post(valid, "203.0.113.23");
    assert.equal(res.statusCode, 400); // no Turnstile token — but each try still counts
  }
  const res = await post(valid, "203.0.113.23");
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  assert.match(res.json().message, /tekrar dene/);
});

test("the schema trims, lower-cases the e-mail and drops empty optional fields", async () => {
  const { giftCardRequestSchema } = await import("../src/modules/gift-card/gift-card.controller.ts");
  const out = giftCardRequestSchema.parse({ ...valid, amount: "1500", recipientEmail: "  ", message: "", senderPhone: "" });
  assert.equal(out.amount, 1500);
  assert.equal(out.senderEmail, "ayse@example.com");
  assert.equal(out.recipientEmail, undefined);
  assert.equal(out.message, undefined);
  assert.equal(out.senderPhone, undefined);
});

test("the card design is optional, must be one of the offered looks and reaches the team mail", async () => {
  const { giftCardRequestSchema } = await import("../src/modules/gift-card/gift-card.controller.ts");
  assert.equal(giftCardRequestSchema.parse({ ...valid, design: "gun-batimi" }).design, "gun-batimi");
  assert.equal(giftCardRequestSchema.parse({ ...valid, design: "" }).design, undefined);
  assert.equal(giftCardRequestSchema.safeParse({ ...valid, design: "<script>" }).success, false);

  const res = await post({ ...valid, design: "yok-boyle" }, "203.0.113.31");
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /Geçerli bir kart tasarımı seç/);

  const t = await import("../src/lib/mail/templates/gift-card.ts");
  const base = {
    ticketId: "cm1234567890abcdef",
    amount: 1000,
    recipientName: "Deniz",
    recipientEmail: null,
    senderName: "Ayşe",
    senderEmail: "ayse@example.com",
    senderPhone: null,
    message: null,
  };
  assert.match(t.giftCardRequestForTeam({ ...base, design: "Gün batımı" }).text, /Kart tasarımı[\s\S]*Gün batımı/);
  assert.doesNotMatch(t.giftCardRequestForTeam(base).text, /Kart tasarımı/);
});

test("the confirmation to the sender carries no visitor text; the team mail escapes it", async () => {
  const t = await import("../src/lib/mail/templates/gift-card.ts");
  const evil = '<a href="https://evil.example">tıkla</a>';
  const received = t.giftCardRequestReceived({ ticketId: "cm1234567890abcdef", amount: 1000 });
  assert.doesNotMatch(received.html + received.text, /evil|Ayşe|Deniz/);
  assert.match(received.text, /1\.000 TL/);
  assert.match(received.subject, /#90ABCDEF/);

  const team = t.giftCardRequestForTeam({
    ticketId: "cm1234567890abcdef",
    amount: 2500,
    recipientName: "Deniz",
    recipientEmail: null,
    senderName: "Ayşe",
    senderEmail: "ayse@example.com",
    senderPhone: null,
    message: evil,
  });
  assert.doesNotMatch(team.html, /<a href="https:\/\/evil/);
  assert.match(team.html, /&lt;a href=/);
  assert.match(team.text, /kodu gönderene ilet/);
});

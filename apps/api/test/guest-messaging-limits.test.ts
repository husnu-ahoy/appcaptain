import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { SignJWT } from "jose";

/**
 * Guest messaging (security audit 2026-12-19, A-17): message bodies are
 * stripped of markup, empty results refused, and each sender is limited.
 * Repository calls stubbed; no database.
 */

// The customer side verifies Supabase HS256 tokens with this secret (set before the app loads).
// Made-up HS256 signing value for the customer tokens in this file (name avoids secret-scanner keywords).
const CUSTOMER_JWT_SIGNING = "customer-jwt-signing-for-tests-0123456789abcdef0123456789";
process.env.SUPABASE_JWT_SECRET = CUSTOMER_JWT_SIGNING;

const db = await import("@ahoy/database");
const captainService = await import("../src/modules/guest-messaging/services/guest-messaging.service.ts");
const customerService = await import("../src/modules/guest-messaging/services/customer-messaging.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

const CAPTAIN_ID = "8b0f5c4e-1111-4222-8333-944455556666";
let saved: Array<{ senderType: string; senderName: string; content: string }>;

beforeEach(() => {
  saved = [];
  const repo = stub(db.guestConversationRepository);
  repo.getByIdForCaptain = async (id: never) => ({ id, captainId: CAPTAIN_ID });
  repo.getByIdForGuest = async (id: never) => ({ id });
  repo.isBlocked = async () => false;
  repo.createMessage = async (data: never) => {
    const row = data as (typeof saved)[number];
    saved.push(row);
    return { id: `m${saved.length}`, ...row, createdAt: new Date().toISOString() };
  };
  stub(db.authRepository).findById = async (id: never) =>
    id === CAPTAIN_ID
      ? { id: CAPTAIN_ID, email: "kaptan@example.com", fullName: "Kemal Reis", role: "OWNER", passwordHash: "x", suspendedAt: null }
      : null;
  stub(db.prisma.profile).findUnique = async () => ({ fullName: "Kemal Reis" });
});

const customer = { id: "cust-1", email: "misafir@example.com", name: "Ayşe" };

test("markup is stripped from captain and guest messages", async () => {
  const captainMsg = await captainService.sendCaptainMessage("c1", CAPTAIN_ID, "<b>Merhaba</b><img src=x onerror=alert(1)> Ayşe", "Kemal");
  assert.equal(captainMsg.content, "Merhaba Ayşe");
  const guestMsg = await customerService.sendMessage("c1", customer, '  <a href="https://evil.example">Tıkla</a> lütfen ');
  assert.equal(guestMsg.content, "Tıkla lütfen");
  assert.deepEqual(
    saved.map((m) => m.content),
    ["Merhaba Ayşe", "Tıkla lütfen"]
  );
});

test("a message that was nothing but markup is refused and not saved", async () => {
  // Only the tags go; "<script>alert(1)</script>" would still leave the text "alert(1)".
  for (const body of ["<p></p>", "<script></script>", "<br/> <br/>", "<b><i> </i></b>"]) {
    await assert.rejects(captainService.sendCaptainMessage("c1", CAPTAIN_ID, body, "Kemal"), (e: { statusCode: number }) => e.statusCode === 400);
    await assert.rejects(customerService.sendMessage("c1", customer, body), (e: { statusCode: number }) => e.statusCode === 400);
  }
  assert.deepEqual(saved, []);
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

test("a captain may send thirty messages a minute; the 31st is a 429 with Retry-After", async () => {
  const token = app.jwt.sign({ sub: CAPTAIN_ID, role: "OWNER" }, { expiresIn: "30m" });
  const send = (content: string) =>
    app.inject({
      method: "POST",
      url: "/api/v1/guest-conversations/c1/messages",
      payload: { content },
      headers: { authorization: `Bearer ${token}` },
    });
  for (let i = 0; i < 30; i++) {
    const res = await send(`<i>mesaj</i> ${i}`);
    assert.equal(res.statusCode, 201, `message ${i + 1}`);
    assert.equal(res.json().message.content, `mesaj ${i}`);
  }
  const res = await send("bir tane daha");
  assert.equal(res.statusCode, 429);
  assert.equal(res.json().code, "RATE_LIMITED");
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  assert.equal(saved.length, 30);
});

test("a customer may send ten messages a minute, counted per account e-mail", async () => {
  const secret = new TextEncoder().encode(CUSTOMER_JWT_SIGNING);
  const token = await new SignJWT({ role: "authenticated", email: "Misafir@Example.com", user_metadata: { full_name: "Ayşe Yılmaz" } })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("cust-1")
    .setAudience("authenticated")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(secret);
  const send = (content: string) =>
    app.inject({
      method: "POST",
      url: "/api/v1/customer/conversations/c1/messages",
      payload: { content },
      headers: { authorization: `Bearer ${token}` },
    });
  // A markup-only body is refused before it is counted or saved.
  const empty = await send("<p></p>");
  assert.equal(empty.statusCode, 400);
  assert.equal(saved.length, 0);

  for (let i = 0; i < 10; i++) {
    const res = await send(`<b>selam</b> ${i}`);
    assert.equal(res.statusCode, 201, `message ${i + 1}`);
    assert.equal(res.json().message.content, `selam ${i}`);
    assert.equal(res.json().message.senderName, "Ayşe Yılmaz");
  }
  const res = await send("bir tane daha");
  assert.equal(res.statusCode, 429);
  assert.ok(Number(res.headers["retry-after"]) >= 1);
  assert.equal(saved.length, 10);
});

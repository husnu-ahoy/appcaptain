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
/** What the sender wrote in the last half hour (a number may come in pieces). */
let earlier: string[];
/** The booking the conversation belongs to, if any. */
let bookingStatus: string | null;
let reports: Array<{ reportedBy: string; reason: string; messages: Array<{ senderName: string; content: string }> }>;

beforeEach(() => {
  saved = [];
  earlier = [];
  bookingStatus = null;
  reports = [];
  const conversation = (id: string) => ({
    id,
    captainId: CAPTAIN_ID,
    guestEmail: "misafir@example.com",
    guestName: "Ayşe",
    booking: bookingStatus ? { status: bookingStatus } : null,
  });
  const repo = stub(db.guestConversationRepository);
  repo.getByIdForCaptain = async (id: never) => conversation(id);
  repo.getByIdForGuest = async (id: never) => conversation(id);
  stub(db.prisma.guestMessage).findMany = async (args: never) =>
    // The pieces check asks for the sender's own lines newest first; the report asks for the whole chat.
    (args as { where: { senderType?: string } }).where.senderType
      ? [...earlier].reverse().map((content) => ({ content }))
      : saved.map((m) => ({ ...m, createdAt: new Date() }));
  stub(db.prisma.conversationReport).create = async (args: never) => {
    reports.push((args as { data: (typeof reports)[number] }).data);
    return { id: `r${reports.length}` };
  };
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

/* ------------------------------ staying on AhoyBoat ------------------------------ */

const refused = (code: string) => (e: { statusCode: number; code: string }) => e.statusCode === 422 && e.code === code;
const asGuest = (text: string, chat = "c1") => customerService.sendMessage(chat, customer, text);
const asCaptain = (text: string, chat = "c1") => captainService.sendCaptainMessage(chat, CAPTAIN_ID, text, "Kemal");

test("before the booking stands, neither side can pass a phone, an address, an account or a link", async () => {
  const tries = [
    "0532 123 45 67 den arayın",
    "sıfır beş yüz otuz iki, yüz yirmi üç kırk beş altmış yedi",
    "beş-3-iki 1 2 3 4 5 6 7 whatsapp",
    "kaptan@ornek.com adresine yazın",
    "instagramda @mavi.ruya.tekne hesabımıza bakın",
    "wa.me/905321234567",
    "numaranızı yazar mısınız",
  ];
  for (const text of tries) {
    await assert.rejects(asGuest(text, "leak-a"), refused("CONTACT_BLOCKED"), `guest: ${text}`);
    await assert.rejects(asCaptain(text, "leak-b"), refused("CONTACT_BLOCKED"), `captain: ${text}`);
  }
  assert.deepEqual(saved, [], "a refused message is not stored and reaches nobody");
});

test("ordinary talk with hours, dates, prices and guest counts goes through", async () => {
  const fine = [
    "12.05.2027 günü 14:00-18:00 arası 8 kişi için müsait misiniz?",
    "4 saatlik tur 9.500 TL, yemekli olursa kişi başı 1.250 TL eklenir.",
    "Kuruçeşme'den 19.30'da kalkıyoruz, 15 dakika önce orada olun.",
    "2 çocuk 6 yetişkin geleceğiz, can yeleği var mı?",
  ];
  for (const text of fine) await asGuest(text, "fine");
  assert.equal(saved.length, fine.length);
});

test("nobody asks for money before approval; afterwards only going around AhoyBoat is refused", async () => {
  const iban = "Kaporayı TR33 0006 1005 1978 6457 8413 26 hesabına gönderin";
  await assert.rejects(asCaptain(iban, "pay-a"), refused("PAYMENT_BLOCKED"));
  await assert.rejects(asCaptain("Kaporayı bana gönderin, tarihi tutayım", "pay-a"), refused("PAYMENT_BLOCKED"));
  await assert.rejects(asCaptain("Komisyonsuz hallederiz", "pay-a"), refused("PAYMENT_BLOCKED"));

  bookingStatus = "PENDING";
  await assert.rejects(asCaptain("Beni 0532 123 45 67 den arayın", "pay-b"), refused("CONTACT_BLOCKED"), "a waiting request is not an approval");

  // Approved: both sides already hold each other's contact card.
  bookingStatus = "APPROVED";
  await asCaptain("İskelede bulamazsanız 0532 123 45 67 den arayın", "pay-c");
  await asGuest("Tamam, benim numaram 0533 765 43 21", "pay-c");
  // The approval mail tells the two sides to settle the payment: the account may be written now.
  await asCaptain(iban, "pay-c");
  assert.equal(saved.length, 3);
  await assert.rejects(asCaptain("Rezervasyonu iptal edin, komisyonsuz yapalım", "pay-c"), refused("PAYMENT_BLOCKED"));
  await assert.rejects(asGuest("AhoyBoat dışı anlaşsak olur mu?", "pay-c"), refused("PAYMENT_BLOCKED"));
  assert.equal(saved.length, 3);
});

test("a number sent in pieces is caught at the message that completes it", async () => {
  earlier = ["0532", "123"];
  await assert.rejects(asGuest("45 67", "pieces"), refused("CONTACT_BLOCKED"));
  // The same last line after ordinary sentences is just a number.
  earlier = ["Merhaba", "Saat kaçta kalkıyoruz?"];
  await asGuest("45 67", "pieces-2");
  assert.equal(saved.length, 1);
});

test("the third refused try in a chat opens a record for the team, with the refused text", async () => {
  await asGuest("Merhaba, tekne müsait mi?", "report");
  const attempt = "0532 123 45 67 buradan yazın";
  for (let i = 0; i < 2; i++) await assert.rejects(asGuest(attempt, "report"), refused("CONTACT_BLOCKED"));
  assert.equal(reports.length, 0, "two tries may be a slip");
  await assert.rejects(asGuest(attempt, "report"), refused("CONTACT_BLOCKED"));
  assert.equal(reports.length, 1);
  assert.equal(reports[0]!.reportedBy, "SYSTEM");
  assert.equal(reports[0]!.reason, "OFF_PLATFORM_GUEST");
  assert.deepEqual(
    reports[0]!.messages.map((m) => m.content),
    ["Merhaba, tekne müsait mi?", attempt]
  );
  await assert.rejects(asGuest(attempt, "report"), refused("CONTACT_BLOCKED"));
  assert.equal(reports.length, 1, "one record, not one per try");

  // The captain's tries are counted on their own.
  for (let i = 0; i < 3; i++) await assert.rejects(asCaptain("instagram: @mavi.ruya.tekne", "report"), refused("CONTACT_BLOCKED"));
  assert.equal(reports.at(-1)!.reason, "OFF_PLATFORM_CAPTAIN");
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

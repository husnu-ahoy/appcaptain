import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { startMockResend } from "./mail-mock-resend.ts";

/**
 * E-mail end to end, minus the network: the real templates and the real fetch
 * call, sent to a local mock of Resend. Database reads are stubbed per test.
 */

const resend = await startMockResend();
process.env.RESEND_API_KEY = "re_test_key_not_real";
process.env.RESEND_API_URL = resend.url;
process.env.WEB_ORIGIN = "https://web.example";
process.env.CAPTAIN_ORIGIN = "https://captain.example";
process.env.ADMIN_ORIGIN = "https://admin.example";
for (const key of ["CAPTAIN_APP_URL", "WEB_APP_URL", "MAIL_FROM", "TURNSTILE_SECRET_KEY", "SMTP_HOST"]) delete process.env[key];

const db = await import("@ahoy/database");
const { env } = await import("../src/config/env.ts");
const { esc, html, safeHref } = await import("../src/lib/mail/html.ts");
const { renderEmail, mailPhoto } = await import("../src/lib/mail/layout.ts");
const { sendMail } = await import("../src/lib/mail/send.ts");
const notify = await import("../src/lib/mail/notify.ts");
const legacy = await import("../src/lib/email.ts");
const bookings = await import("../src/modules/bookings/services/booking.service.ts");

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
beforeEach(() => {
  resend.sent.length = 0;
  resend.fail(null);
});

const HOSTILE_TITLE = 'Mavi <img src=x onerror=alert(1)> Rüya';
const bookingRow = (over: Record<string, unknown> = {}) => ({
  id: "ckbooking0000000000abcd1234",
  guestName: "Ayşe <b>Yılmaz</b>",
  guestEmail: "ayse@example.com",
  guestCount: 4,
  rentalType: "DAILY",
  startDate: new Date("2030-06-01T00:00:00.000Z"),
  endDate: new Date("2030-06-01T00:00:00.000Z"),
  startTime: "10:00",
  endTime: "18:00",
  totalPrice: 900,
  estimatedPrice: 900,
  respondBy: new Date("2030-05-20T11:30:00.000Z"),
  closedBy: null,
  status: "PENDING",
  currency: "TRY",
  message: "Merhaba <script>alert(1)</script>\nİkinci satır",
  rejectionNote: null,
  boat: { title: HOSTILE_TITLE, owner: { email: "kaptan@example.com", fullName: "Kemal Reis" } },
  ...over,
});
const to = (i: number) => resend.sent[i]!.body.to.join(",");

describe("html and layout", () => {
  test("escapes every interpolated value; nested html stays markup", () => {
    assert.equal(esc(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
    const inner = html`<b>${"<i>"}</b>`;
    assert.equal(html`<p>${inner}${["<", ">"]}${null}${false}</p>`.value, "<p><b>&lt;i&gt;</b>&lt;&gt;</p>");
  });

  test("links are http(s) only", () => {
    assert.equal(safeHref("https://web.example/a?b=1"), "https://web.example/a?b=1");
    assert.equal(safeHref("javascript:alert(1)"), "#");
    assert.equal(safeHref("data:text/html,x"), "#");
    assert.equal(safeHref("not a url"), "#");
  });

  test("the layout escapes user text, keeps line breaks and builds a text twin", () => {
    const mail = renderEmail({
      subject: "Satır\r\nBcc: x@evil.example",
      heading: "<h1>Başlık</h1>",
      paragraphs: ["Bir\nİki"],
      details: [{ label: "Tekne", value: "<script>x</script>" }],
      quote: { label: "Not", text: "<b>kalın değil</b>" },
      button: { label: "Aç", url: "javascript:alert(1)" },
    });
    assert.equal(mail.subject, "Satır Bcc: x@evil.example", "one line: no header injection");
    assert.ok(!mail.html.includes("<script>") && !mail.html.includes("<b>kalın"));
    assert.ok(mail.html.includes("&lt;script&gt;x&lt;/script&gt;"));
    assert.ok(mail.html.includes("Bir<br>İki"));
    assert.ok(mail.html.includes('href="#"'), "a javascript: button becomes a dead link");
    assert.ok(mail.text.includes("Tekne: <script>x</script>"), "plain text carries the raw text (it is not HTML)");
    assert.ok(mail.text.includes("Aç: #"));
  });
});

describe("photos and pictures", () => {
  const stored = "https://abc.supabase.co/storage/v1/object/public/boat-photos/b1/kapak.webp";

  test("only our own photos get into an e-mail", () => {
    assert.equal(mailPhoto(stored), `https://www.ahoyboat.com/_next/image?url=${encodeURIComponent(stored)}&w=1200&q=75`);
    assert.ok(mailPhoto("https://www.ahoyboat.com/home/hero.webp"));
    for (const bad of ["https://evil.example/storage/v1/object/public/x.png", "https://evil.example/a.supabase.co/x", "http://abc.supabase.co/storage/v1/object/public/x.png", "javascript:alert(1)", "", null])
      assert.equal(mailPhoto(bad), null, String(bad));
    assert.ok(!/['()]/.test(mailPhoto(`${stored}');x:url('y`)!), "the address cannot leave the CSS url()");
  });

  test("the card shows the photo; without one it stays a plain card", () => {
    const card = (photoUrl: string | null) => renderEmail({ subject: "S", heading: "H", card: { label: "Tekne", title: "Mavi <b>", photoUrl } });
    assert.ok(card(stored).html.includes("_next/image?url="));
    assert.ok(!card(null).html.includes("_next/image"));
    assert.ok(card(null).html.includes("Mavi &lt;b&gt;") && card(null).text.includes("Tekne: Mavi <b>"));
  });

  test("every picture a template may name exists in apps/web/public/mail", () => {
    const source = readFileSync(new URL("../src/lib/mail/layout.ts", import.meta.url), "utf8");
    const names = (type: string) => [...source.match(new RegExp(`export type ${type} =([^;]+);`))![1]!.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
    const files = ["logo", ...names("MailIcon").map((n) => `icon-${n}`), ...names("MailArt").map((n) => `ahoy-${n}`)];
    assert.ok(files.length > 20);
    for (const file of files) assert.ok(existsSync(new URL(`../../web/public/mail/${file}.png`, import.meta.url)), file);
  });
});

describe("sending through Resend", () => {
  test("posts the e-mail with the key, sender, reply-to, tag and idempotency key", async () => {
    const ok = await sendMail({ to: "ayse@example.com", tag: "test", idempotencyKey: "k-1", ...renderEmail({ subject: "S", heading: "H" }) });
    assert.equal(ok, true);
    const [mail] = resend.sent;
    assert.equal(mail!.headers.authorization, "Bearer re_test_key_not_real");
    assert.equal(mail!.headers["idempotency-key"], "k-1");
    assert.equal(mail!.body.from, "AhoyBoat <noreply@ahoyboat.com>");
    assert.equal(mail!.body.reply_to, "destek@ahoyboat.com");
    assert.deepEqual(mail!.body.tags, [{ name: "category", value: "test" }]);
    assert.deepEqual(mail!.body.to, ["ayse@example.com"]);
  });

  test("a Resend error or a bad address returns false and never throws", async () => {
    resend.fail({ status: 403, name: "validation_error", message: "The ahoyboat.com domain is not verified." });
    assert.equal(await sendMail({ to: "ayse@example.com", tag: "test", ...renderEmail({ subject: "S", heading: "H" }) }), false);
    resend.fail(null);
    assert.equal(await sendMail({ to: "not-an-address", tag: "test", ...renderEmail({ subject: "S", heading: "H" }) }), false);
    assert.equal(resend.sent.length, 0);
  });

  test("without a provider nothing is sent and nothing is queried", async () => {
    const saved = env.RESEND_API_KEY;
    (env as { RESEND_API_KEY?: string }).RESEND_API_KEY = undefined;
    stub(db.prisma.booking).findUnique = async () => {
      throw new Error("must not query without a provider");
    };
    try {
      await notify.notifyBookingRequested("bk");
      assert.equal(await sendMail({ to: "ayse@example.com", tag: "t", ...renderEmail({ subject: "S", heading: "H" }) }), false);
    } finally {
      (env as { RESEND_API_KEY?: string }).RESEND_API_KEY = saved;
    }
    assert.equal(resend.sent.length, 0);
  });
});

describe("booking e-mails", () => {
  beforeEach(() => {
    stub(db.prisma.booking).findUnique = async () => bookingRow();
    const repo = stub(db.bookingRepository);
    repo.getBoatForBooking = async () => ({ ownerId: "cap_1", status: "ACTIVE" });
    repo.countOpenRequests = async () => ({ forBoat: 0, total: 0 });
    repo.listDue = async () => [];
    repo.createIfAvailable = async () => ({ ok: true, booking: { ...bookingRow(), captainId: "cap_1", boatId: "boat_1" } });
    repo.getById = async () => ({ ...bookingRow(), captainId: "cap_1" });
    repo.approveIfPending = async () => ({ ok: true, booking: { ...bookingRow(), captainId: "cap_1", boat: { name: "x" } } });
    repo.rejectIfOpen = async () => ({ ok: true, booking: { ...bookingRow(), status: "REJECTED" } });
    stub(db.guestConversationRepository).getOrCreateForBooking = async () => ({});
    stub(db.bookingPaymentRepository).existsForBooking = async () => true;
  });

  test("a new request: the guest gets a receipt, the captain the request", async () => {
    await bookings.createBooking({ boatId: "boat_1", rentalType: "DAILY", startDate: "2030-06-01", endDate: "2030-06-01", guestCount: 4 } as Parameters<typeof bookings.createBooking>[0]);
    assert.equal(resend.sent.length, 2);
    const guest = resend.sent.find((m) => m.body.to[0] === "ayse@example.com")!;
    const captain = resend.sent.find((m) => m.body.to[0] === "kaptan@example.com")!;
    assert.equal(guest.body.subject, `Talebin alındı: ${HOSTILE_TITLE}`, "subjects are plain text");
    assert.equal(guest.headers["idempotency-key"], "booking-requested:ckbooking0000000000abcd1234:guest");
    assert.equal(captain.headers["idempotency-key"], "booking-requested:ckbooking0000000000abcd1234:captain");
    for (const mail of [guest, captain]) {
      assert.ok(!mail.body.html.includes("<img src=x") && !mail.body.html.includes("<script>"), "user text is escaped");
      assert.ok(mail.body.html.includes("1 Haziran 2030"), "the booking day, in UTC");
      assert.ok(mail.body.html.includes("10:00–18:00"));
      assert.ok(mail.body.html.includes("900 TL"));
      assert.ok(mail.body.html.includes("#ABCD1234"), "short reference");
    }
    const link = /href="https:\/\/web\.example(\/rezervasyon\/ckbooking0000000000abcd1234-[0-9a-f]{40})"/.exec(guest.body.html);
    assert.ok(link, "the guest's own page, no account needed");
    assert.ok(!captain.body.html.includes("/rezervasyon/ck") && !captain.body.text.includes("/rezervasyon/ck"), "the captain never gets that link");
    assert.ok(guest.body.text.includes("20 Mayıs 14:30") && captain.body.text.includes("20 Mayıs 14:30"), "the deadline on the Turkish clock");
    assert.ok(guest.body.text.includes("Bu aşamada hiçbir ödeme alınmadı"));
    assert.ok(captain.body.html.includes('href="https://captain.example/rezervasyonlar"'));
    assert.ok(captain.body.html.includes("Merhaba Kemal,"));
    assert.ok(!captain.body.html.includes("ayse@example.com"), "the guest's address is not handed to the captain");
  });

  test("approval and rejection reach the guest", async () => {
    await bookings.approveBooking("ckbooking0000000000abcd1234", "cap_1", 900);
    assert.equal(to(0), "ayse@example.com");
    assert.equal(resend.sent[0]!.body.subject, `Rezervasyonun onaylandı: ${HOSTILE_TITLE}`);
    assert.ok(resend.sent[0]!.body.text.includes("Toplam tutar: 900 TL"));

    resend.sent.length = 0;
    stub(db.prisma.booking).findUnique = async () => bookingRow({ rejectionNote: "Tekne <bakımda>" });
    await bookings.rejectBooking("ckbooking0000000000abcd1234", "cap_1", "Tekne <bakımda>");
    assert.equal(to(0), "ayse@example.com");
    assert.ok(resend.sent[0]!.body.html.includes("Tekne &lt;bakımda&gt;"));
    assert.ok(resend.sent[0]!.body.html.includes('href="https://web.example/tekne-kiralama"'));
  });

  test("an admin cancellation tells both sides, without the internal admin note", async () => {
    stub(db.prisma.booking).findUnique = async () => bookingRow({ rejectionNote: "iç not: şüpheli ödeme" });
    await notify.notifyBookingCancelled("ckbooking0000000000abcd1234");
    assert.deepEqual(resend.sent.map((m) => m.body.to[0]).sort(), ["ayse@example.com", "kaptan@example.com"]);
    for (const mail of resend.sent) assert.ok(!mail.body.text.includes("şüpheli"));
  });

  test("a provider outage does not fail the booking", async () => {
    resend.fail({ status: 500, name: "application_error", message: "down" });
    const booking = await bookings.createBooking({ boatId: "boat_1", rentalType: "DAILY", startDate: "2030-06-01", endDate: "2030-06-01", guestCount: 4 } as Parameters<typeof bookings.createBooking>[0]);
    assert.equal(booking.id, "ckbooking0000000000abcd1234");
  });
});

describe("message e-mails", () => {
  const t0 = new Date("2030-06-01T10:00:00Z").getTime();
  const msg = (id: string, sender: string, minutes: number) => ({ id, senderType: sender, createdAt: new Date(t0 + minutes * 60_000) });
  const history = (rows: ReturnType<typeof msg>[]) => {
    stub(db.prisma.guestMessage).findMany = async () => [...rows].reverse();
  };

  test("one e-mail per burst: first message, a reply, or after a quiet spell", async () => {
    history([msg("m1", "GUEST", 0)]);
    assert.equal(await notify.messageNeedsEmail("c", "m1"), true, "first message");
    history([msg("m1", "GUEST", 0), msg("m2", "GUEST", 5)]);
    assert.equal(await notify.messageNeedsEmail("c", "m2"), false, "same side within 30 minutes");
    history([msg("m1", "GUEST", 0), msg("m2", "GUEST", 31)]);
    assert.equal(await notify.messageNeedsEmail("c", "m2"), true, "same side after a quiet spell");
    history([msg("m1", "GUEST", 0), msg("m2", "CAPTAIN", 1)]);
    assert.equal(await notify.messageNeedsEmail("c", "m2"), true, "a reply from the other side");
    history([msg("m1", "GUEST", 0), msg("m2", "CAPTAIN", 1)]);
    assert.equal(await notify.messageNeedsEmail("c", "m1"), false, "not the newest message");
  });

  test("a guest message reaches the captain, a captain message the guest", async () => {
    history([msg("m1", "GUEST", 0)]);
    stub(db.prisma.guestConversation).findUnique = async () => ({
      guestEmail: "ayse@example.com",
      guestName: "Ayşe",
      captainId: "cap_1",
      boat: { title: "Mavi Rüya" },
    });
    stub(db.prisma.guestMessage).findUnique = async () => ({ content: "Saat kaçta <buluşuyoruz>?", senderName: "Ayşe" });
    stub(db.prisma.profile).findUnique = async () => ({ email: "kaptan@example.com", fullName: "Kemal Reis" });

    await notify.notifyGuestMessage("c", "m1");
    assert.equal(to(0), "kaptan@example.com");
    assert.equal(resend.sent[0]!.body.subject, "Ayşe sana yazdı: Mavi Rüya");
    assert.equal(resend.sent[0]!.headers["idempotency-key"], "message:m1");
    assert.ok(resend.sent[0]!.body.html.includes("Saat kaçta &lt;buluşuyoruz&gt;?"));
    assert.ok(resend.sent[0]!.body.html.includes('href="https://captain.example/mesajlar"'));

    resend.sent.length = 0;
    history([msg("m1", "GUEST", 0), msg("m2", "CAPTAIN", 3)]);
    stub(db.prisma.guestMessage).findUnique = async () => ({ content: "Saat 10'da marinada.", senderName: "Kemal Reis" });
    await notify.notifyCaptainMessage("c", "m2");
    assert.equal(to(0), "ayse@example.com");
    assert.equal(resend.sent[0]!.body.subject, "Kaptandan yeni mesaj: Mavi Rüya");
    assert.ok(resend.sent[0]!.body.html.includes('href="https://web.example/mesajlarim"'));
  });
});

describe("admin e-mails and the public support form", () => {
  test("admin e-mails escape what captains and admins typed", async () => {
    assert.equal(await legacy.sendBoatRejectionEmail({ to: "kaptan@example.com", boatTitle: HOSTILE_TITLE, rejectionReason: "<a href=//evil>tıkla</a>" }), true);
    const { html: body } = resend.sent[0]!.body;
    assert.ok(!body.includes("<img src=x") && !body.includes("<a href=//evil>"));
    assert.ok(body.includes('href="https://captain.example/teknelerim"'));
  });

  test("the guest password-reset e-mail points to the web, not a dead token link", async () => {
    await legacy.sendPasswordResetEmail({ to: "ayse@example.com", name: "Ayşe", token: "deadbeef" });
    assert.ok(resend.sent[0]!.body.html.includes('href="https://web.example/hesabim"'));
    assert.ok(!resend.sent[0]!.body.html.includes("deadbeef"));
  });

  test("a ticket confirmation echoes nothing from the form", async () => {
    stub(db.prisma.supportTicket).create = async () => ({ id: "ticket0000000000zz99yy88", subject: "x", guestEmail: "x", guestName: "x", createdAt: new Date() });
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/support/tickets",
      remoteAddress: "10.9.0.1",
      payload: { subject: "Kazandınız! http://evil.example", body: "x".repeat(20), guestEmail: "victim@example.com", guestName: "<a href=http://evil.example>Banka</a>" },
    });
    assert.equal(res.statusCode, 200);
    const mail = resend.sent[0]!;
    assert.equal(mail.body.to[0], "victim@example.com");
    assert.equal(mail.body.subject, "Destek talebin alındı [#ZZ99YY88]");
    for (const part of [mail.body.html, mail.body.text]) {
      assert.ok(!part.includes("evil.example") && !part.includes("Kazandınız") && !part.includes("Banka"));
    }
  });

  test("the support form is limited per address and per recipient", async () => {
    stub(db.prisma.supportTicket).create = async () => ({ id: "ticket0000000000aa11bb22", subject: "x", guestEmail: "x", guestName: "x", createdAt: new Date() });
    const send = (ip: string, guestEmail: string) =>
      app.inject({
        method: "POST",
        url: "/api/v1/admin/support/tickets",
        remoteAddress: ip,
        payload: { subject: "Yardım", body: "Merhaba, bir sorum var.", guestEmail, guestName: "A" },
      });
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await send("10.9.0.2", `user${i}@example.com`)).statusCode);
    assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);

    resend.sent.length = 0;
    for (let i = 0; i < 4; i++) await send(`10.9.1.${i}`, "same@example.com");
    assert.equal(resend.sent.length, 3, "at most three confirmations a day to one address");
  });
});

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";

/** What the captain phone app needs: blocking and reporting, notifications, closing the account. Everyone here is made up. */
const CRON = "cron-degeri-deneme-0123456789";
process.env.CRON_SECRET = CRON;

const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const { accountFiles } = await import("../src/modules/profile/services/account-files.ts");
const { purgeDueAccounts } = await import("../src/modules/profile/services/account-purge.service.ts");

const run = randomUUID().slice(0, 8);
const captainId = randomUUID();
const otherId = randomUUID();
const adminId = randomUUID();
const captainMail = `kaptan.${run}@example.com`;
const guestMail = `misafir.${run}@example.com`;
const PASSWORD = `deneme-${run}`;
const DAY = 86_400_000;

let app: FastifyInstance;
let boatId = "";
let chat = "";
let secondChat = "";
let otherChat = "";
let bookingId = "";
let n = 0;

type Headers = Record<string, string>;
const captain = (id = captainId): Headers => ({
  authorization: `Bearer ${jwt.sign({ sub: id, role: "OWNER", email: "x@example.com" }, process.env.JWT_SECRET!, { expiresIn: "10m" })}`,
});
const guest = (email = guestMail): Headers => ({
  authorization: `Bearer ${jwt.sign({ sub: randomUUID(), role: "authenticated", aud: "authenticated", email, user_metadata: { full_name: "Ayşe Deneme" } }, process.env.SUPABASE_JWT_SECRET!, { expiresIn: "10m" })}`,
});
const admin = (): Headers => ({ cookie: `admin_token=${signAdminToken({ id: adminId, email: "x@example.com", role: "SUPER_ADMIN" })}` });
const call = async (method: string, path: string, headers: Headers, payload?: unknown) => {
  const res = await app.inject({ method: method as "GET", url: `/api/v1${path}`, headers, payload: payload as object | undefined, remoteAddress: `10.72.0.${++n % 250}` });
  return { status: res.statusCode, body: res.body ? res.json() : null };
};
const captainWrites = (id = chat) => call("POST", `/guest-conversations/${id}/messages`, captain(), { content: "Merhaba" });
const guestWrites = (id = chat, content = "Merhaba") => call("POST", `/customer/conversations/${id}/messages`, guest(), { content });

before(async () => {
  app = await buildApp();
  await app.ready();
  await prisma.profile.create({ data: { id: captainId, email: captainMail, fullName: "Kemal Denemeoğlu", phone: "0533 000 00 00", address: "Gizli Sokak 5", passwordHash: await bcrypt.hash(PASSWORD, 4) } });
  await prisma.profile.create({ data: { id: otherId, email: `diger.${run}@example.com`, fullName: "Diğer Kaptan" } });
  await prisma.adminUser.create({ data: { id: adminId, email: `yonetici.${run}@example.com`, passwordHash: "-", fullName: "Yönetici", role: "SUPER_ADMIN" } });
  boatId = (await prisma.boat.create({ data: { ownerId: captainId, status: "ACTIVE", title: "Mavi Rüya" } })).id;
  const talk = async (owner: string, guestEmail: string) =>
    (await prisma.guestConversation.create({
      data: { boatId, captainId: owner, guestName: "Ayşe Deneme", guestEmail, messages: { create: [{ senderType: "GUEST", senderName: "Ayşe Deneme", content: "Selam" }] } },
    })).id;
  chat = await talk(captainId, guestMail);
  secondChat = await talk(captainId, guestMail);
  otherChat = await talk(otherId, `baskasi.${run}@example.com`);
  const day = new Date(Math.floor(Date.now() / DAY + 40) * DAY);
  bookingId = (await prisma.booking.create({
    data: { boatId, captainId, guestName: "Ayşe Deneme", guestEmail: guestMail, guestPhone: "0532 000 00 00", guestCount: 4, rentalType: "DAILY", startDate: day, endDate: day, status: "APPROVED", totalPrice: 5000 } as never,
  })).id;
});

after(async () => {
  await app?.close();
  await prisma.$disconnect();
});

test("a block stops both sides in every chat of the two, and only the blocker lifts it", async () => {
  assert.equal((await call("POST", `/guest-conversations/${chat}/block`, captain())).status, 204);
  assert.equal((await call("POST", `/guest-conversations/${chat}/block`, captain())).status, 204, "twice is fine");
  for (const id of [chat, secondChat]) {
    const mine = await captainWrites(id);
    assert.equal(mine.status, 403);
    assert.equal(mine.body.code, "CONVERSATION_BLOCKED");
    const theirs = await guestWrites(id);
    assert.equal(theirs.status, 403);
    assert.doesNotMatch(theirs.body.message, /engelle/, "the guest is not told who blocked whom");
  }
  const list = (await call("GET", "/guest-conversations", captain())).body.conversations;
  assert.deepEqual(list.map((c: { blockedByMe: boolean }) => c.blockedByMe), [true, true]);

  // The guest cannot undo the captain's block.
  assert.equal((await call("DELETE", `/customer/conversations/${chat}/block`, guest())).status, 204);
  assert.equal((await guestWrites()).status, 403);

  assert.equal((await call("DELETE", `/guest-conversations/${chat}/block`, captain())).status, 204);
  assert.equal((await captainWrites()).status, 201);
  assert.equal((await guestWrites()).status, 201);
});

test("a guest can block too", async () => {
  assert.equal((await call("POST", `/customer/conversations/${chat}/block`, guest())).status, 204);
  assert.equal((await captainWrites()).status, 403);
  assert.equal((await call("GET", "/guest-conversations", captain())).body.conversations[0].blockedByMe, false);
  assert.equal((await call("DELETE", `/customer/conversations/${chat}/block`, guest())).status, 204);
  assert.equal((await captainWrites()).status, 201);
});

test("somebody else's chat cannot be reported or blocked", async () => {
  for (const action of ["report", "block"]) {
    const body = action === "report" ? { reason: "SPAM" } : undefined;
    assert.equal((await call("POST", `/guest-conversations/${otherChat}/${action}`, captain(), body)).status, 404);
    assert.equal((await call("POST", `/customer/conversations/${otherChat}/${action}`, guest(), body)).status, 404);
  }
  assert.equal(await prisma.conversationReport.count({ where: { captainId: otherId } }), 0);
});

test("a report reaches the team with the messages and can be marked as reviewed", async () => {
  assert.equal((await call("POST", `/guest-conversations/${chat}/report`, captain(), { reason: "UYDURMA" })).status, 400);
  assert.equal((await call("POST", `/guest-conversations/${chat}/report`, captain(), { reason: "HARASSMENT" })).status, 204);
  const list = await call("GET", "/admin/reports/conversations?status=NEW", admin());
  assert.equal(list.status, 200);
  const row = list.body.items.find((r: { guestEmail: string }) => r.guestEmail === guestMail);
  assert.equal(row.reportedBy, "CAPTAIN");
  assert.equal(row.reason, "HARASSMENT");
  assert.equal(row.messages[0].content, "Selam");
  assert.equal(row.captain.id, captainId);
  assert.equal((await call("PATCH", `/admin/reports/conversations/${row.id}`, admin(), { status: "REVIEWED" })).status, 200);
  assert.ok((await prisma.conversationReport.findUniqueOrThrow({ where: { id: row.id } })).reviewedAt);
  assert.equal((await call("GET", "/admin/reports/conversations", captain())).status, 401);
});

test("an insult is refused with a message the writer can act on", async () => {
  const before = await prisma.guestMessage.count({ where: { conversationId: chat } });
  const res = await guestWrites(chat, "siktir git");
  assert.equal(res.status, 422);
  assert.equal(res.body.code, "MESSAGE_REJECTED");
  assert.equal(await prisma.guestMessage.count({ where: { conversationId: chat } }), before);
});

test("a phone moves to whoever signed in last, and settings are kept", async () => {
  const token = `ExponentPushToken[${run}]`;
  assert.equal((await call("POST", "/push/devices", captain(otherId), { token, platform: "ios" })).status, 204);
  assert.equal((await call("POST", "/push/devices", captain(), { token, platform: "ios" })).status, 204);
  assert.equal((await call("POST", "/push/devices/remove", captain(otherId), { token })).status, 204);
  assert.equal((await prisma.pushDevice.findUniqueOrThrow({ where: { token } })).captainId, captainId, "somebody else cannot remove it");
  assert.deepEqual((await call("GET", "/push/settings", captain())).body, { bookings: true, messages: true, listings: true });
  assert.deepEqual((await call("PATCH", "/push/settings", captain(), { messages: false })).body, { bookings: true, messages: false, listings: true });
});

test("the account closes only with the password and without open bookings", async () => {
  assert.deepEqual((await call("GET", "/profile/me/deletion", captain())).body, { hasPassword: true, appleLinked: false, openBookings: 1, publishedListings: 1 });
  const wrong = await call("POST", "/profile/me/deletion", captain(), { password: "yanlis" });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.code, "WRONG_PASSWORD");
  const open = await call("POST", "/profile/me/deletion", captain(), { password: PASSWORD });
  assert.equal(open.status, 409);
  assert.equal(open.body.code, "OPEN_BOOKINGS");
  assert.equal((await prisma.profile.findUniqueOrThrow({ where: { id: captainId } })).deletedAt, null);
});

test("a closed account is locked at once and off the site", async () => {
  const day = new Date(Math.floor(Date.now() / DAY - 5) * DAY);
  await prisma.booking.update({ where: { id: bookingId }, data: { status: "COMPLETED", startDate: day, endDate: day } });
  const session = captain();
  const res = await call("POST", "/profile/me/deletion", session, { password: PASSWORD });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.ok(Math.abs(new Date(res.body.purgeAt).getTime() - Date.now() - 30 * DAY) < 60_000);

  assert.equal((await prisma.boat.findUniqueOrThrow({ where: { id: boatId } })).status, "SUSPENDED");
  assert.equal(await prisma.pushDevice.count({ where: { captainId } }), 0);
  const again = await call("GET", "/profile/me", session);
  assert.equal(again.status, 403, "a token issued before stops working");
  assert.equal(again.body.code, "ACCOUNT_DELETED");
  const login = await call("POST", "/auth/login", {}, { email: captainMail, password: PASSWORD });
  assert.equal(login.status, 403);
  assert.equal(login.body.code, "ACCOUNT_DELETED");
});

test("after 30 days the personal data goes and the booking stays", async () => {
  const asked: string[] = [];
  accountFiles.removeAll = async (owner) => void asked.push(owner.captainId);
  assert.equal((await call("GET", "/cron/account-deletions", {})).status, 401);
  const early = await call("GET", "/cron/account-deletions", { authorization: `Bearer ${CRON}` });
  assert.equal(early.status, 200);
  assert.deepEqual(asked, [], "nothing before the day");

  // Storage down: nothing is lost, the next run finishes it.
  const later = new Date(Date.now() + 31 * DAY);
  accountFiles.removeAll = async () => {
    throw new Error("storage");
  };
  assert.equal((await purgeDueAccounts(later)).failed, 1);
  assert.equal((await prisma.profile.findUniqueOrThrow({ where: { id: captainId } })).email, captainMail);
  accountFiles.removeAll = async (owner) => void asked.push(owner.captainId);
  assert.equal((await purgeDueAccounts(later)).purged, 1);
  assert.deepEqual(asked, [captainId]);

  const left = await prisma.profile.findUniqueOrThrow({ where: { id: captainId } });
  assert.deepEqual([left.email, left.fullName, left.phone, left.address, left.passwordHash], [null, null, null, null, null]);
  const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
  assert.equal(Number(booking.totalPrice), 5000);
  assert.equal(booking.captainId, captainId);
  assert.equal(await prisma.guestMessage.count({ where: { conversation: { captainId }, senderName: { contains: "Deneme" }, senderType: "CAPTAIN" } }), 0);
  assert.equal((await prisma.profile.findUniqueOrThrow({ where: { id: otherId } })).fullName, "Diğer Kaptan", "nobody else is touched");
  assert.equal((await purgeDueAccounts(later)).purged, 0);
});

import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { pushDeviceSchema } from "@ahoy/shared";

/** Notifications on the captain's phone: who gets one and what is on the locked screen. Expo and the database are stubbed. */

const db = await import("@ahoy/database");
const { expoPush } = await import("../src/modules/push/expo-push.ts");
const push = await import("../src/modules/push/push.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;
const CAPTAIN = "8b0f5c4e-1111-4222-8333-944455556666";
const notice = { title: "Yeni mesaj", body: "Ayşe sana yazdı.", url: "/conversation/c1" };

let phones: string[];
let settings: { bookings: boolean; messages: boolean; listings: boolean } | null;
let sent: Awaited<Parameters<typeof expoPush.send>[0]>;
let answers: Awaited<ReturnType<typeof expoPush.send>>;
let removed: unknown[];
let findWhere: unknown;

beforeEach(() => {
  phones = ["ExponentPushToken[bir]", "ExponentPushToken[iki]"];
  settings = null;
  sent = [];
  answers = phones.map((id) => ({ status: "ok", id }));
  removed = [];
  const device = stub(db.prisma.pushDevice);
  device.findMany = async ({ where }: never) => {
    findWhere = where;
    return phones.map((token) => ({ token }));
  };
  device.deleteMany = async ({ where }: never) => void removed.push(where);
  stub(db.prisma.pushSettings).findUnique = async () => settings;
  expoPush.send = async (messages) => {
    sent.push(...messages);
    return answers;
  };
});

test("every phone of an open account gets it, with the screen to open", async () => {
  await push.sendToCaptain(CAPTAIN, "messages", notice);
  assert.deepEqual(sent.map((m) => m.to), phones);
  assert.deepEqual(sent[0]!.data, { url: "/conversation/c1" });
  assert.deepEqual(findWhere, { captainId: CAPTAIN, captain: { suspendedAt: null, deletedAt: null } });
});

test("a kind that is switched off sends nothing; the others still do", async () => {
  settings = { bookings: true, messages: false, listings: true };
  await push.sendToCaptain(CAPTAIN, "messages", notice);
  assert.equal(sent.length, 0);
  await push.sendToCaptain(CAPTAIN, "bookings", notice);
  assert.equal(sent.length, 2);
});

test("a phone without the app is forgotten, another error keeps it", async () => {
  answers = [
    { status: "error", details: { error: "DeviceNotRegistered" } },
    { status: "error", details: { error: "MessageRateExceeded" } },
  ];
  await push.sendToCaptain(CAPTAIN, "messages", notice);
  assert.deepEqual(removed, [{ token: { in: ["ExponentPushToken[bir]"] } }]);
});

test("a captain removes only their own phone", async () => {
  await push.removeDevice(CAPTAIN, "ExponentPushToken[baskasinin]");
  assert.deepEqual(removed, [{ token: "ExponentPushToken[baskasinin]", captainId: CAPTAIN }]);
});

test("a message notification carries no text, number or address", async () => {
  let row: object = {};
  stub(db.prisma.guestConversation).findUnique = async () => row;
  const until = async (count: number) => {
    for (let i = 0; i < 100 && sent.length < count; i++) await new Promise((r) => setTimeout(r, 5));
  };
  row = { captainId: CAPTAIN, guestName: "Ayşe Yılmaz", boat: { title: "Mavi Rüya" } };
  push.pushGuestMessage("c1");
  await until(2);
  assert.equal(sent[0]!.body, "Ayşe sana yazdı (Mavi Rüya).");
  row = { captainId: CAPTAIN, guestName: "0532 000 00 00", boat: null };
  push.pushGuestMessage("c1");
  await until(4);
  assert.equal(sent[2]!.body, "Misafir sana yazdı.");
});

test("only Expo addresses are taken", () => {
  const ok = (token: unknown) => pushDeviceSchema.safeParse({ token, platform: "ios" }).success;
  assert.equal(ok("ExponentPushToken[abc-123_X]"), true);
  for (const bad of ["https://kotu.example", "ExponentPushToken[]", "ExponentPushToken[a b]", "", 42]) assert.equal(ok(bad), false);
});

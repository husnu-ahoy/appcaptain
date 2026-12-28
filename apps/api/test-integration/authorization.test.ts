import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";
import { SignJWT } from "jose";

/**
 * Who may do what, against a real Postgres (never the shared project; see setup.ts).
 * Everyone here is made up. Every request goes through HTTP with that person's own
 * session; Prisma is used only to put the starting rows in place and to look at the
 * result.
 */
const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");
const { issueEmailProof } = await import("../src/modules/bookings/services/guest-email.service.ts");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");

/** Two connections at once are needed to prove anything about races. PGlite has one. */
const CONCURRENT = process.env.INTEGRATION_CONCURRENT === "1";

const run = randomUUID().slice(0, 8);
const captainA = randomUUID();
const captainB = randomUUID();
const superId = randomUUID();
const supportId = randomUUID();
const mail = (who: string) => `${who}.${run}@example.com`;
const boatA = `boat-a-${run}`;
const boatB = `boat-b-${run}`;
const draftA = `draft-a-${run}`;

let app: FastifyInstance;
let customerA: string;
let customerB: string;

const captain = (id: string) => ({ authorization: `Bearer ${jwt.sign({ sub: id, role: "OWNER", email: "x@example.com" }, process.env.JWT_SECRET!, { expiresIn: "10m" })}` });
const admin = (id: string) => ({ cookie: `admin_token=${signAdminToken({ id, email: "x@example.com", role: "SUPER_ADMIN" })}` });
const customer = async (email: string) =>
  new SignJWT({ role: "authenticated", email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(randomUUID())
    .setAudience("authenticated")
    .setExpirationTime("10m")
    .sign(new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET!));

let n = 0;
const call = (method: string, path: string, headers: Record<string, string> = {}, payload?: unknown) =>
  app.inject({
    method: method as "GET",
    url: `/api/v1${path}`,
    headers,
    payload: payload as object | undefined,
    remoteAddress: `10.30.${Math.floor(++n / 250) % 250}.${n % 250}`,
  });
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const refused = (status: number, what: string) => assert.ok([401, 403, 404].includes(status), `${what} answered ${status}`);

let day = 30;
/** A fresh pair of dates per call, so bookings do not collide by accident. */
const nextDay = () => new Date(Math.floor(Date.now() / 86_400_000 + ++day) * 86_400_000).toISOString();
const request = (over: Record<string, unknown> = {}) => {
  const date = nextDay();
  const guestEmail = typeof over.guestEmail === "string" ? over.guestEmail : mail(`misafir${day}`);
  return {
    boatId: boatA,
    guestName: "Ayşe Deneme",
    guestEmail,
    emailProof: issueEmailProof(guestEmail),
    guestPhone: "0532 000 00 00",
    guestCount: 4,
    rentalType: "DAILY",
    startDate: date,
    endDate: date,
    ...over,
  };
};
async function book(over: Record<string, unknown> = {}): Promise<string> {
  const res = await call("POST", "/bookings", {}, request(over));
  assert.equal(res.statusCode, 201, res.body);
  return res.json().booking.id;
}

before(async () => {
  app = await buildApp();
  await app.ready();
  await prisma.featureGroup.upsert({ where: { key: "t_identity" }, update: {}, create: { key: "t_identity", label: "Test" } });
  await prisma.featureDefinition.upsert({
    where: { key: "capacity" },
    update: {},
    create: { key: "capacity", label: "Kapasite", groupKey: "t_identity" },
  });
  for (const key of ["daily", "hourly"]) await prisma.listingModelOption.upsert({ where: { key }, update: {}, create: { key, label: key } });
  await prisma.profile.createMany({ data: [{ id: captainA, email: mail("kaptan-a"), fullName: "Kaptan A" }, { id: captainB, email: mail("kaptan-b"), fullName: "Kaptan B" }] });
  for (const [id, ownerId, status] of [[boatA, captainA, "ACTIVE"], [boatB, captainB, "ACTIVE"], [draftA, captainA, "DRAFT"]] as const) {
    await prisma.boat.create({
      data: { id, ownerId, status, title: id, listingModels: { create: { listingModelKey: "daily" } }, pricing: { create: { listingModelKey: "daily", price: 1000 } }, featureValues: { create: { featureKey: "capacity", value: "8" } } },
    });
  }
  await prisma.adminUser.createMany({
    data: [
      { id: superId, email: mail("super"), passwordHash: "-", fullName: "Süper", role: "SUPER_ADMIN" },
      { id: supportId, email: mail("destek"), passwordHash: "-", fullName: "Destek", role: "SUPPORT" },
    ],
  });
  customerA = await customer(mail("ayse"));
  customerB = await customer(mail("burak"));
});
after(async () => {
  await app?.close();
  await prisma.$disconnect();
});

describe("booking requests", () => {
  test("price, owner and status never come from the request", async () => {
    const id = await book({ status: "APPROVED", captainId: captainB, totalPrice: 1, currency: "USD", commission: 0 });
    const row = await prisma.booking.findUniqueOrThrow({ where: { id } });
    assert.equal(row.status, "PENDING");
    assert.equal(row.captainId, captainA);
    assert.equal(row.totalPrice, null);
    assert.equal(row.currency, "TRY");
  });

  test("the boat's own limits are applied on the server", async () => {
    const code = async (over: Record<string, unknown>) => (await call("POST", "/bookings", {}, request(over))).json().code;
    assert.equal(await code({ guestCount: 9 }), "OVER_CAPACITY");
    assert.equal(await code({ rentalType: "WEEKLY" }), "RENTAL_TYPE_NOT_OFFERED");
    const byTheDay = await call("POST", "/bookings", {}, request({ startTime: "18:00", endTime: "20:00" }));
    assert.deepEqual([byTheDay.statusCode, byTheDay.json().booking.startTime], [201, null], "hours belong to hourly tours; a day rental takes the day");
    assert.equal((await call("POST", "/bookings", {}, request({ guestCount: -1 }))).statusCode, 400);
    assert.notEqual((await call("POST", "/bookings", {}, request({ boatId: draftA }))).statusCode, 201);
  });

  test("a calendar is public for published boats only", async () => {
    const window = `rangeStart=${nextDay().slice(0, 10)}&rangeEnd=${nextDay().slice(0, 10)}`;
    for (const path of [`/bookings/boat/${draftA}/availability`, `/boats/${draftA}/calendar/availability?model=DAILY&${window}`]) {
      assert.equal((await call("GET", path)).statusCode, 404, "anonymous");
      assert.equal((await call("GET", path, captain(captainB))).statusCode, 404, "another captain");
      assert.equal((await call("GET", path, captain(captainA))).statusCode, 200, "the owner");
    }
    assert.equal((await call("GET", `/bookings/boat/${boatA}/availability`)).statusCode, 200);
    assert.equal((await call("GET", `/public/boats/${draftA}`)).statusCode, 404);
  });
});

describe("one person's data is not another's", () => {
  test("customers see their own bookings and conversations only", async () => {
    const id = await book({ guestEmail: mail("ayse") });
    const mine = (await call("GET", "/bookings/mine", bearer(customerA))).json().items as { id: string }[];
    const theirs = (await call("GET", "/bookings/mine", bearer(customerB))).json().items as { id: string }[];
    assert.ok(mine.some((b) => b.id === id));
    assert.ok(!theirs.some((b) => b.id === id));

    const conversation = await prisma.guestConversation.findFirstOrThrow({ where: { bookingId: id } });
    assert.equal((await call("GET", `/customer/conversations/${conversation.id}`, bearer(customerA))).statusCode, 200);
    refused((await call("GET", `/customer/conversations/${conversation.id}`, bearer(customerB))).statusCode, "customer B reading");
    refused((await call("POST", `/customer/conversations/${conversation.id}/messages`, bearer(customerB), { content: "merhaba" })).statusCode, "customer B writing");
    refused((await call("GET", `/guest-conversations/${conversation.id}`, captain(captainB))).statusCode, "captain B reading");
    refused((await call("POST", `/guest-conversations/${conversation.id}/messages`, captain(captainB), { content: "merhaba" })).statusCode, "captain B writing");
    assert.equal(await prisma.guestMessage.count({ where: { conversationId: conversation.id, content: "merhaba" } }), 0);
  });

  test("a captain cannot touch another captain's boat", async () => {
    const other = captain(captainB);
    const steps: [string, string, unknown?][] = [
      ["GET", `/boats/${draftA}`],
      ["PATCH", `/boats/${draftA}/draft`, { step: "DESCRIPTION_RULES", data: { title: "ele geçirildi" } }],
      ["PUT", `/boats/${draftA}/location`, {}],
      ["PUT", `/boats/${draftA}/pricing`, {}],
      ["POST", `/boats/${draftA}/submit`, {}],
      ["POST", `/boats/${draftA}/photos/upload-url`, { fileName: "a.jpg" }],
      ["POST", `/boats/${draftA}/photos`, { storagePath: `${draftA}/a.jpg` }],
      ["POST", `/boats/${draftA}/documents/upload-url`, { documentTypeKey: "INSURANCE", fileName: "a.pdf" }],
      ["GET", `/boats/${boatA}/calendar/blocks`],
      ["POST", `/boats/${boatA}/calendar/blocks`, { startDate: nextDay(), endDate: nextDay() }],
      ["PUT", `/boats/${boatA}/calendar/day-prices`, { listingModelKey: "daily", startDate: nextDay().slice(0, 10), endDate: nextDay().slice(0, 10), price: 1 }],
      ["DELETE", `/boats/${draftA}`],
    ];
    for (const [method, path, body] of steps) refused((await call(method, path, other, body)).statusCode, `${method} ${path}`);
    const row = await prisma.boat.findUniqueOrThrow({ where: { id: draftA } });
    assert.equal(row.title, draftA);
    assert.equal(row.status, "DRAFT");
    assert.equal((await call("GET", `/boats/${draftA}`, captain(captainA))).statusCode, 200, "the owner still can");
  });

  test("a captain cannot decide on, or see the payment of, another captain's booking", async () => {
    const id = await book();
    refused((await call("PATCH", `/bookings/${id}/approve`, captain(captainB), { totalPrice: 5000 })).statusCode, "approve");
    refused((await call("PATCH", `/bookings/${id}/reject`, captain(captainB), {})).statusCode, "reject");
    assert.equal((await call("PATCH", `/bookings/${id}/approve`, captain(captainA), { totalPrice: 1000 })).statusCode, 200);
    const payment = await prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } });
    refused((await call("GET", `/payments/${payment.id}`, captain(captainB))).statusCode, "payment");
    assert.equal((await call("GET", `/payments/${payment.id}`, captain(captainA))).statusCode, 200);
    const listed = (await call("GET", "/bookings/captain", captain(captainB))).body;
    assert.ok(!listed.includes(id));
  });

  test("a captain cannot raise their own rights or publish a boat themselves", async () => {
    await call("PATCH", "/profile/me", captain(captainA), { role: "ADMIN", isVerified: true, kycStatus: "APPROVED", fullName: "Kaptan A" });
    const me = await prisma.profile.findUniqueOrThrow({ where: { id: captainA } });
    assert.equal(me.role, "OWNER");
    assert.equal(me.kycStatus, null);
    const res = await call("PATCH", `/boats/${draftA}/draft`, captain(captainA), {
      step: "DESCRIPTION_RULES",
      data: { title: "Yeni başlık", status: "ACTIVE", ownerId: captainB, fieldValues: { sample_listing: "true", market: "istanbul", pets: "no" } },
    });
    assert.equal(res.statusCode, 200, res.body);
    const boat = await prisma.boat.findUniqueOrThrow({ where: { id: draftA } });
    assert.equal(boat.status, "DRAFT");
    assert.equal(boat.ownerId, captainA);
    const rules = (boat.structuredRules ?? {}) as Record<string, unknown>;
    assert.equal(rules.sample_listing, undefined);
    assert.equal(rules.market, undefined);
    await prisma.boat.update({ where: { id: draftA }, data: { title: draftA } });
  });
});

describe("payment records", () => {
  const approved = async (price = 10_000) => {
    const id = await book();
    // The price the guest saw: only then the captain's yes books at once.
    await prisma.booking.update({ where: { id }, data: { estimatedPrice: price } });
    assert.equal((await call("PATCH", `/bookings/${id}/approve`, captain(captainA), { totalPrice: price })).statusCode, 200);
    return prisma.bookingPayment.findUniqueOrThrow({ where: { bookingId: id } });
  };
  const status = async (id: string) => (await prisma.bookingPayment.findUniqueOrThrow({ where: { id } })).status;

  test("money moves only forward and only by a SUPER_ADMIN", async () => {
    const p = await approved();
    const base = `/admin/finance/payments/${p.id}`;
    for (const [method, path] of [["PATCH", "mark-paid"], ["PATCH", "payout"], ["POST", "refund"]] as const) {
      assert.equal((await call(method, `${base}/${path}`, admin(supportId), { action: "approve", note: "deneme notu" })).statusCode, 403, path);
      refused((await call(method, `${base}/${path}`, captain(captainA), { action: "approve", note: "deneme notu" })).statusCode, path);
    }
    assert.equal((await call("PATCH", `${base}/payout`, admin(superId), { action: "approve" })).statusCode, 409, "payout before payment");
    assert.equal((await call("POST", `${base}/refund`, admin(superId), { note: "deneme notu" })).statusCode, 409, "refund before payment");
    assert.equal((await call("PATCH", `${base}/mark-paid`, admin(superId), {})).statusCode, 200);
    assert.equal((await call("PATCH", `${base}/mark-paid`, admin(superId), {})).statusCode, 409, "twice");

    // Once money came in, neither the captain nor the team can simply cancel.
    assert.equal((await call("PATCH", `/bookings/${p.bookingId}/reject`, captain(captainA), {})).statusCode, 409);
    assert.equal((await call("PATCH", `/admin/reservations/${p.bookingId}/cancel`, admin(superId), {})).statusCode, 409);

    const payout = await call("PATCH", `${base}/payout`, admin(superId), { action: "approve" });
    assert.equal(payout.statusCode, 200, payout.body);
    assert.equal((await call("PATCH", `${base}/payout`, admin(superId), { action: "approve" })).statusCode, 409, "a second payout");
    assert.equal((await call("POST", `${base}/refund`, admin(superId), { note: "deneme notu" })).statusCode, 200);
    assert.equal((await call("POST", `${base}/refund`, admin(superId), { note: "deneme notu" })).statusCode, 409, "a second refund");

    const row = await prisma.bookingPayment.findUniqueOrThrow({ where: { id: p.id } });
    assert.equal(row.status, "REFUNDED");
    assert.equal(row.amount, 10_000, "amounts never change");
    assert.equal(row.commission + row.netAmount, row.amount);
    const actions = (await prisma.auditLog.findMany({ where: { targetId: p.id }, orderBy: { createdAt: "asc" } })).map((a) => a.action);
    assert.deepEqual(actions, ["PAYMENT_MARKED_PAID", "PAYOUT_APPROVED", "PAYMENT_REFUNDED"]);
  });

  test("cancelling an unpaid booking closes its payment for good", async () => {
    const p = await approved();
    assert.equal((await call("PATCH", `/bookings/${p.bookingId}/reject`, captain(captainA), {})).statusCode, 200);
    assert.equal(await status(p.id), "FAILED");
    assert.equal((await call("PATCH", `/admin/finance/payments/${p.id}/mark-paid`, admin(superId), {})).statusCode, 409);
  });

  test("ten clicks at once settle a payment once", { skip: !CONCURRENT && "needs a server with several connections" }, async () => {
    const p = await approved();
    const codes = await Promise.all(Array.from({ length: 10 }, async () => (await call("PATCH", `/admin/finance/payments/${p.id}/mark-paid`, admin(superId), {})).statusCode));
    assert.equal(codes.filter((c) => c === 200).length, 1, codes.join(","));
    assert.equal(await prisma.auditLog.count({ where: { targetId: p.id, action: "PAYMENT_MARKED_PAID" } }), 1);
  });

  test("a payment and a cancellation at the same moment cannot both win", { skip: !CONCURRENT && "needs a server with several connections" }, async () => {
    for (let i = 0; i < 5; i++) {
      const p = await approved();
      await Promise.all([
        call("PATCH", `/admin/finance/payments/${p.id}/mark-paid`, admin(superId), {}),
        call("PATCH", `/bookings/${p.bookingId}/reject`, captain(captainA), {}),
      ]);
      const booking = await prisma.booking.findUniqueOrThrow({ where: { id: p.bookingId } });
      assert.ok(["PAID/APPROVED", "FAILED/REJECTED"].includes(`${await status(p.id)}/${booking.status}`), `${await status(p.id)}/${booking.status}`);
    }
  });
});

test("the same days are sold once, however many ask at once", { skip: !CONCURRENT && "needs a server with several connections" }, async () => {
  const date = nextDay();
  const codes = await Promise.all(
    Array.from({ length: 8 }, async (_, i) => (await call("POST", "/bookings", {}, request({ boatId: boatB, guestEmail: mail(`yaris${i}`), startDate: date, endDate: date }))).statusCode)
  );
  assert.equal(codes.filter((c) => c === 201).length, 1, codes.join(","));
});

test("the last SUPER_ADMIN cannot be switched off", async () => {
  const second = randomUUID();
  await prisma.adminUser.updateMany({ where: { role: "SUPER_ADMIN", id: { not: superId } }, data: { isActive: false } });
  assert.notEqual((await call("PATCH", `/admin/admins/${superId}`, admin(superId), { isActive: false })).statusCode, 200);
  assert.notEqual((await call("PATCH", `/admin/admins/${superId}`, admin(superId), { role: "SUPPORT" })).statusCode, 200);
  await prisma.adminUser.create({ data: { id: second, email: mail("super2"), passwordHash: "-", fullName: "İkinci", role: "SUPER_ADMIN" } });
  // Two of them removing each other in the same moment.
  await Promise.all([
    call("PATCH", `/admin/admins/${second}`, admin(superId), { isActive: false }),
    call("PATCH", `/admin/admins/${superId}`, admin(second), { isActive: false }),
  ]);
  assert.ok((await prisma.adminUser.count({ where: { role: "SUPER_ADMIN", isActive: true } })) >= 1);
});

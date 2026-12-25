import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";

/** What visitors see of guests' reviews, and which boats a dated search leaves out. Everyone here is made up. */
const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");

const run = randomUUID().slice(0, 8);
const captainId = randomUUID();
const adminId = randomUUID();
const supportId = randomUUID();
const hourlyBoat = `saat${run}`;
const dailyBoat = `gunl${run}`;
const DAY = 86_400_000;
const dayAt = (offset: number) => new Date(Math.floor(Date.now() / DAY + offset) * DAY);
const iso = (offset: number) => dayAt(offset).toISOString().slice(0, 10);

let app: FastifyInstance;
let n = 0;
const get = async (path: string) => {
  const res = await app.inject({ method: "GET", url: `/api/v1${path}`, remoteAddress: `10.60.0.${++n % 250}` });
  return { status: res.statusCode, body: res.json() };
};
const hide = (bookingId: string, hidden: boolean, role?: "SUPER_ADMIN" | "SUPPORT") =>
  app.inject({
    method: "PATCH",
    url: `/api/v1/admin/reservations/${bookingId}/guest-review`,
    headers: role ? { cookie: `admin_token=${signAdminToken({ id: role === "SUPPORT" ? supportId : adminId, email: "x@example.com", role })}` } : {},
    payload: { hidden },
    remoteAddress: "10.60.1.1",
  });
const booking = (over: object) =>
  prisma.booking.create({
    data: {
      boatId: hourlyBoat, captainId, guestName: "zeynep Gizlisoyad", guestEmail: `gizli.${run}@example.com`, guestCount: 2,
      rentalType: "HOURLY", startDate: dayAt(-5), endDate: dayAt(-5), startTime: "10:00", endTime: "12:00", status: "COMPLETED", completedAt: dayAt(-5), ...over,
    } as never,
  });
const review = (bookingId: string, author: string, rating: number, comment: string | null = null, scores?: object) => prisma.bookingReview.create({ data: { bookingId, author, rating, comment, scores } });
const taken = async (query: string) => {
  const { status, body } = await get(`/public/boats/availability?${query}`);
  assert.equal(status, 200, JSON.stringify(body));
  return new Map((body.taken as { id: string; alternatives: unknown[] }[]).map((b) => [b.id, b.alternatives]));
};

before(async () => {
  app = await buildApp();
  await app.ready();
  await prisma.profile.create({ data: { id: captainId, email: `yorum.${run}@example.com`, fullName: "Kemal Reis" } });
  for (const [id, role] of [[adminId, "SUPER_ADMIN"], [supportId, "SUPPORT"]] as const) {
    await prisma.adminUser.create({ data: { id, email: `yorum.${role}.${run}@example.com`, passwordHash: "-", fullName: role, role } });
  }
  for (const [id, key] of [[hourlyBoat, "hourly"], [dailyBoat, "daily"]] as const) {
    await prisma.listingModelOption.upsert({ where: { key }, create: { key, label: key } as never, update: {} });
    await prisma.boat.create({
      data: {
        id, ownerId: captainId, status: "ACTIVE", title: id,
        ...(key === "hourly" ? { structuredRules: { market: "istanbul", istanbul_profile: JSON.stringify({ schedule: { startTime: "10:00", endTime: "22:00", minHours: 2 } }) } } : {}),
        listingModels: { create: { listingModelKey: key } },
        pricing: { create: { listingModelKey: key, price: 1000, currency: "TRY" } },
      } as never,
    });
  }
});
after(async () => {
  await app?.close();
  await prisma.$disconnect();
});

describe("guests' reviews", () => {
  test("public once the captain wrote too or 30 days passed; first name only; the team can hide one", async () => {
    const waiting = await booking({});
    const answered = await booking({ startDate: dayAt(-6), endDate: dayAt(-6) });
    const old = await booking({ startDate: dayAt(-40), endDate: dayAt(-40), completedAt: dayAt(-31) });
    await review(waiting.id, "GUEST", 1, "Kaptan henüz yazmadı");
    await review(answered.id, "GUEST", 5, "Harika bir gündü", { cleanliness: 4 });
    await review(answered.id, "CAPTAIN", 2, "Kaptanın notu");
    await review(old.id, "GUEST", 4);

    const seen = await get(`/public/boats/${hourlyBoat}`);
    assert.deepEqual([seen.body.rating, seen.body.reviewCount, seen.body.guestFavorite], [4.5, 2, false]);
    assert.deepEqual(seen.body.reviews.map((r: { rating: number }) => r.rating).sort(), [4, 5]);
    assert.deepEqual(seen.body.breakdown, { stars: [1, 1, 0, 0, 0], aspects: [{ key: "cleanliness", rating: 4 }] });
    const text = JSON.stringify(seen.body);
    assert.ok(text.includes("Zeynep") && text.includes("Harika bir gündü"));
    for (const secret of ["Gizlisoyad", "gizli.", "Kaptan henüz", "Kaptanın notu"]) assert.ok(!text.includes(secret), secret);

    assert.equal((await hide(old.id, true)).statusCode, 401);
    assert.equal((await hide(old.id, true, "SUPPORT")).statusCode, 403);
    assert.equal((await hide(old.id, true, "SUPER_ADMIN")).statusCode, 200);
    assert.equal((await hide("yok", true, "SUPER_ADMIN")).statusCode, 404);
    const card = (await get("/public/boats?limit=100")).body.items.find((b: { id: string }) => b.id === hourlyBoat);
    assert.deepEqual([card.rating, card.reviewCount], [5, 1]);
    assert.equal((await hide(old.id, false, "SUPER_ADMIN")).statusCode, 200);
    assert.equal((await get(`/public/boats/${hourlyBoat}`)).body.reviewCount, 2);
  });

  test("the favourite badge comes with enough high ratings", async () => {
    for (let i = 0; i < 5; i++) {
      const b = await booking({ boatId: dailyBoat, rentalType: "DAILY", startTime: null, endTime: null, startDate: dayAt(-50 - i), endDate: dayAt(-50 - i), completedAt: dayAt(-49 - i) });
      await review(b.id, "GUEST", i ? 5 : 4);
    }
    const { body } = await get(`/public/boats/${dailyBoat}`);
    assert.deepEqual([body.rating, body.reviewCount, body.guestFavorite], [4.8, 5, true]);
  });
});

describe("a dated search", () => {
  test("hours: only the taken hours, with the closest free ones", async () => {
    const day = iso(20);
    await booking({ startDate: dayAt(20), endDate: dayAt(20), startTime: "14:00", endTime: "18:00", status: "APPROVED", completedAt: null });
    assert.equal((await taken(`start=${day}&from=10:00&to=13:00`)).has(hourlyBoat), false);
    const busy = await taken(`start=${day}&from=14:00&to=16:00`);
    assert.deepEqual(busy.get(hourlyBoat), [{ start: day, end: day, from: "12:00", to: "14:00" }]);
    assert.equal(busy.has(dailyBoat), false);
  });

  test("days: a captain's block counts, an expired request does not", async () => {
    await prisma.calendarBlock.create({ data: { boatId: dailyBoat, startDate: dayAt(25), endDate: dayAt(26) } as never });
    await booking({ boatId: dailyBoat, rentalType: "DAILY", startTime: null, endTime: null, startDate: dayAt(28), endDate: dayAt(28), status: "PENDING", completedAt: null, respondBy: dayAt(-1) });
    assert.deepEqual((await taken(`start=${iso(26)}`)).get(dailyBoat), [{ start: iso(27), end: iso(27) }]);
    assert.equal((await taken(`start=${iso(28)}`)).has(dailyBoat), false);
  });

  test("bad dates are refused", async () => {
    for (const q of ["", "start=2027-02-31", `start=${iso(5)}&end=${iso(4)}`, `start=${iso(5)}&end=${iso(90)}`, `start=${iso(5)}&from=25:00&to=26:00`, "start=2999-01-01"]) {
      assert.equal((await get(`/public/boats/availability?${q}`)).status, 400, q);
    }
  });
});

describe("public experience page", () => {
  test("names who runs it by first name only; drafts stay hidden", async () => {
    const live = await prisma.experience.create({ data: { captainId, status: "ACTIVE", title: "Gün batımı" } });
    const draft = await prisma.experience.create({ data: { captainId, title: "Taslak" } });
    const { status, body } = await get(`/public/experiences/${live.id}`);
    assert.equal(status, 200, JSON.stringify(body));
    assert.equal(body.owner.name, "Kemal");
    assert.deepEqual(Object.keys(body.owner).sort(), ["avatarUrl", "badge", "joinedAt", "name"]);
    const text = JSON.stringify(body);
    assert.ok(!text.includes("Reis") && !text.includes("@example.com"), "no surname, no e-mail");
    assert.equal((await get(`/public/experiences/${draft.id}`)).status, 404);
  });
});

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { FastifyInstance } from "fastify";

/** The captain's text and answers: saved in the panel, read on the boat's page. Everyone here is made up. */
const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");

const run = randomUUID().slice(0, 8);
const captainId = randomUUID();
const otherId = randomUUID();
let app: FastifyInstance;
let boatId = "";
let n = 0;

const call = async (method: string, path: string, payload?: unknown, as: string | null = captainId) => {
  const headers = as ? { authorization: `Bearer ${jwt.sign({ sub: as, role: "OWNER", email: "x@example.com" }, process.env.JWT_SECRET!, { expiresIn: "10m" })}` } : {};
  const res = await app.inject({ method: method as "GET", url: `/api/v1${path}`, headers, payload: payload as object | undefined, remoteAddress: `10.71.0.${++n % 250}` });
  return { status: res.statusCode, body: res.json() };
};
const save = (patch: unknown, as: string | null = captainId) => call("PATCH", "/profile/me/story", patch, as);
const owner = async () => (await call("GET", `/public/boats/${boatId}`, undefined, null)).body.owner;

before(async () => {
  app = await buildApp();
  await app.ready();
  for (const [id, name] of [[captainId, "Deniz Denemeoğlu"], [otherId, "Başka Kaptan"]] as const) {
    await prisma.profile.create({ data: { id, email: `hikaye.${id.slice(0, 6)}.${run}@example.com`, fullName: name, phone: "+90 532 000 00 00", address: "Gizli Sokak 5" } });
  }
  boatId = (await prisma.boat.create({ data: { ownerId: captainId, status: "ACTIVE", title: "Deneme Teknesi" } })).id;
});

after(async () => {
  await app?.close();
  await prisma.$disconnect();
});

test("without answers the boat's page gets an empty story and counted numbers", async () => {
  const o = await owner();
  assert.deepEqual(o.story, { about: null, answers: {} });
  assert.deepEqual(o.stats, { boats: 1, rating: null, reviewCount: 0, replies: null });
});

test("each answer is saved on its own and shown to guests", async () => {
  assert.equal((await save({ about: "Denizde büyüdüm." })).status, 200);
  // One after another and at the same moment: none is lost.
  const both = await Promise.all([save({ answers: { home: "Datça", seaSince: 2009 } }), save({ answers: { languages: ["en", "tr"] } })]);
  assert.deepEqual(both.map((r) => r.status), [200, 200]);
  const expected = { about: "Denizde büyüdüm.", answers: { home: "Datça", seaSince: 2009, languages: ["tr", "en"] } };
  assert.deepEqual((await call("GET", "/profile/me")).body.profile.story, expected);
  const o = await owner();
  assert.deepEqual(o.story, expected);
  assert.equal(o.name, "Deniz");
  assert.doesNotMatch(JSON.stringify(o), /Denemeoğlu|532|Gizli Sokak|example\.com/);
  assert.equal((await save({ answers: { home: null } })).status, 200);
  assert.equal((await owner()).story.answers.home, undefined);
});

test("contact details, unknown fields and strangers are refused", async () => {
  assert.equal((await save({ about: "Beni ara: 0532 000 00 00" })).status, 400);
  assert.equal((await save({ answers: { uydurma: "a" } })).status, 400);
  assert.equal((await save({ badge: "Süper kaptan" })).status, 400);
  assert.equal((await save({ about: "x" }, null)).status, 401);
  assert.equal((await save({ about: "Benim metnim" }, otherId)).status, 200);
  assert.equal((await owner()).story.about, "Denizde büyüdüm.");
});

test("the response rate counts real conversations", async () => {
  const day = 86_400_000;
  for (let i = 0; i < 5; i++) {
    const at = new Date(Date.now() - (3 + i) * day);
    await prisma.guestConversation.create({
      data: {
        boatId, captainId, guestName: "Misafir", guestEmail: `m${i}.${run}@example.com`, createdAt: at,
        messages: { create: [
          { senderType: "GUEST", senderName: "Misafir", content: "Merhaba", createdAt: at },
          ...(i < 4 ? [{ senderType: "CAPTAIN" as const, senderName: "Deniz", content: "Merhaba", createdAt: new Date(at.getTime() + 20 * 60_000) }] : []),
        ] },
      },
    });
  }
  assert.deepEqual((await owner()).stats.replies, { rate: 80, speed: "hour" });
});

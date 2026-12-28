import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/**
 * Map and distance search on GET /api/v1/public/boats: parameter parsing and
 * validation, and how PostGIS matches combine with the usual filters, order and
 * paging. The PostGIS SQL itself is tested against a real PostGIS in
 * packages/database/test/boat-departure-point.test.ts; here it is stubbed.
 */

const db = await import("@ahoy/database");
const { forgetRanking } = await import("../src/modules/public/services/ranking.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

let app: FastifyInstance;
let geoCalls: Array<{ filter: unknown; limit: unknown }> = [];
let findManyArgs: Array<{ where: Record<string, unknown> }> = [];
let rankingFacts: () => unknown = () => ({ boats: [], decisions: [], replies: [] });
let matches: Array<{ id: string; latitude: number; longitude: number; distanceKm: number | null }> = [];

const row = (id: string, lat: number | null, lng: number | null, title = id) => ({
  id,
  ownerId: `captain-${id}`,
  createdAt: new Date("2026-11-01"),
  title,
  description: null,
  approvalType: "MANUAL",
  structuredRules: null,
  latitude: lat,
  longitude: lng,
  boatType: null,
  listingModels: [],
  pricing: [],
  photos: [],
  featureValues: [{ featureKey: "city", value: "Bodrum" }],
  amenities: [],
});

// Prisma returns rows in its own order (updatedAt desc); the distance order must win.
const prismaRows = [row("far", 37.002, 27.256), row("near", 37.0333, 27.4242), row("middle", 37.02, 27.35)];

before(async () => {
  stub(db.geoRepository).findActiveBoats = async (filter: unknown, limit: unknown) => {
    geoCalls.push({ filter, limit });
    return matches;
  };
  stub(db.prisma.boat).findMany = async (args: { where: Record<string, unknown> }) => {
    findManyArgs.push(args);
    const ids = (args.where.id as { in?: string[] } | undefined)?.in;
    return ids ? prismaRows.filter((r) => ids.includes(r.id)) : prismaRows;
  };
  stub(db.rankingRepository).facts = async () => rankingFacts();
  stub(db.bookingRepository).listPublicReviews = async () => [];
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
});

after(async () => {
  await app?.close();
});

beforeEach(() => {
  geoCalls = [];
  findManyArgs = [];
  matches = [];
  rankingFacts = () => ({ boats: [], decisions: [], replies: [] });
  forgetRanking();
});

const get = (query: string) => app.inject({ method: "GET", url: `/api/v1/public/boats${query}` });

test("without map parameters the list works as before, now with each boat's departure point", async () => {
  const res = await get("?limit=2");
  assert.equal(res.statusCode, 200);
  assert.equal(geoCalls.length, 0);
  const body = res.json() as { items: Array<{ id: string; location: unknown; distanceKm: unknown }>; total: number };
  assert.equal(body.total, 3);
  assert.deepEqual(body.items[0]!.location, { lat: 37.002, lng: 27.256 });
  assert.equal(body.items[0]!.distanceKm, null);
});

test("each boat carries the captain's pet policy from the rules step (null when not chosen)", async () => {
  const saved = [...prismaRows];
  const withRules = (id: string, rules: Record<string, unknown> | null) => ({ ...row(id, 37, 27), structuredRules: rules });
  prismaRows.splice(
    0,
    prismaRows.length,
    withRules("free", { welcome_at_no_additional_charge: true }),
    withRules("paid", { welcome_at_additional_charge: true }),
    withRules("no", { not_permitted: true, welcome_at_no_additional_charge: true }),
    withRules("unset", null),
  );
  try {
    const body = (await get("?limit=10")).json() as { items: Array<{ id: string; petPolicy: unknown }> };
    assert.deepEqual(
      Object.fromEntries(body.items.map((i) => [i.id, i.petPolicy])),
      { free: "free", paid: "paid", no: "no", unset: null },
    );
  } finally {
    prismaRows.splice(0, prismaRows.length, ...saved);
  }
});

test("a boat without a pin has no location (no fake coordinates)", async () => {
  const saved = prismaRows[0]!;
  prismaRows[0] = row("far", null, null);
  try {
    const body = (await get("?limit=1")).json() as { items: Array<{ location: unknown }> };
    assert.equal(body.items[0]!.location, null);
  } finally {
    prismaRows[0] = saved;
  }
});

test("bbox asks PostGIS for the map area and keeps the other filters", async () => {
  matches = [
    { id: "near", latitude: 37.0333, longitude: 27.4242, distanceKm: null },
    { id: "middle", latitude: 37.02, longitude: 27.35, distanceKm: null },
  ];
  const res = await get("?bbox=27.2,36.9,27.6,37.2&boatType=gulet");
  assert.equal(res.statusCode, 200);
  assert.deepEqual(geoCalls[0]!.filter, { kind: "box", box: { west: 27.2, south: 36.9, east: 27.6, north: 37.2 } });
  const where = findManyArgs[0]!.where;
  assert.deepEqual(where.id, { in: ["near", "middle"] });
  assert.equal(where.boatTypeKey, "gulet");
  assert.equal(where.status, "ACTIVE");
  const body = res.json() as { items: Array<{ id: string }>; total: number };
  assert.equal(body.total, 2);
});

test("near returns the closest boats first, with distances, and pages after sorting", async () => {
  matches = [
    { id: "near", latitude: 37.0333, longitude: 27.4242, distanceKm: 0.04 },
    { id: "middle", latitude: 37.02, longitude: 27.35, distanceKm: 6.73 },
    { id: "far", latitude: 37.002, longitude: 27.256, distanceKm: 15.26 },
  ];
  const first = (await get("?near=37.0333,27.4242&radiusKm=20&limit=2")).json() as {
    items: Array<{ id: string; distanceKm: number }>;
    total: number;
  };
  assert.deepEqual(geoCalls[0]!.filter, { kind: "near", lat: 37.0333, lng: 27.4242, radiusKm: 20 });
  assert.deepEqual(first.items.map((i) => i.id), ["near", "middle"]);
  assert.deepEqual(first.items.map((i) => i.distanceKm), [0, 6.7]);
  assert.equal(first.total, 3);

  const second = (await get("?near=37.0333,27.4242&radiusKm=20&limit=2&offset=2")).json() as { items: Array<{ id: string }> };
  assert.deepEqual(second.items.map((i) => i.id), ["far"]);
});

test("a list and a map search give up to 300 boats at once", async () => {
  matches = Array.from({ length: 3 }, (_, i) => ({ id: ["near", "middle", "far"][i]!, latitude: 37, longitude: 27, distanceKm: null }));
  const map = (await get("?bbox=26,36,30,42&limit=1000")).json() as { items: unknown[] };
  assert.equal(map.items.length, 3);

  const saved = [...prismaRows];
  prismaRows.splice(0, prismaRows.length, ...Array.from({ length: 320 }, (_, i) => row(`b${i}`, 37, 27)));
  try {
    const all = (await get("?limit=1000")).json() as { items: unknown[]; total: number };
    assert.deepEqual([all.items.length, all.total], [300, 320]);
  } finally {
    prismaRows.splice(0, prismaRows.length, ...saved);
  }
});

test("near without a radius uses 25 km", async () => {
  await get("?near=41.077,29.0435");
  assert.deepEqual(geoCalls[0]!.filter, { kind: "near", lat: 41.077, lng: 29.0435, radiusKm: 25 });
});

test("an empty map area answers at once, without the card query", async () => {
  const res = await get("?bbox=27.2,36.9,27.6,37.2");
  assert.deepEqual(res.json(), { items: [], total: 0 });
  assert.equal(findManyArgs.length, 0);
});

test("malformed or impossible map parameters are a 400, never a database call", async () => {
  for (const query of [
    "?bbox=27.2,36.9,27.6",
    "?bbox=27.2,36.9,27.6,abc",
    "?bbox=27.6,36.9,27.2,37.2",
    "?bbox=27.2,,27.6,37.2",
    "?near=91,27",
    "?near=37",
    "?near=37,27&radiusKm=0",
    "?near=37,27&radiusKm=5000",
    "?near=37,27&radiusKm=abc",
    "?bbox=27.2,36.9,27.6,37.2&near=37,27",
  ]) {
    const res = await get(query);
    assert.equal(res.statusCode, 400, query);
    assert.equal((res.json() as { code: string }).code, "INVALID_GEO_FILTER", query);
  }
  assert.equal(geoCalls.length, 0);
});

/* ------------------------- "Önerilen" order ------------------------- */

const fact = (id: string, over: Record<string, unknown> = {}) => ({
  id, captainId: `captain-${id}`, isSample: false, typeKey: "gulet", listedAt: new Date("2026-11-01"), descriptionLength: 100, photos: 5,
  amenities: 5, factsFilled: 0.5, capacity: "10", city: "Bodrum", region: "Muğla", address: null, prices: [], ...over,
});
const withRows = async (rows: ReturnType<typeof row>[], run: () => Promise<void>) => {
  const saved = [...prismaRows];
  prismaRows.splice(0, prismaRows.length, ...rows);
  try {
    await run();
  } finally {
    prismaRows.splice(0, prismaRows.length, ...saved);
  }
};
const order = async (query = "?limit=10") => ((await get(query)).json() as { items: Array<{ id: string }> }).items.map((i) => i.id);

test("the fuller listing comes first, samples last whatever their points, and pages follow the same order", async () => {
  const sample = { ...row("sample", 37, 27), structuredRules: { sample_listing: true } as never };
  await withRows([sample, row("thin", 37, 27), row("full", 37, 27)], async () => {
    rankingFacts = () => ({
      boats: [fact("sample", { isSample: true, photos: 30, descriptionLength: 900, amenities: 30, factsFilled: 1 }), fact("thin", { photos: 1, descriptionLength: 5 }), fact("full", { photos: 20, descriptionLength: 900 })],
      decisions: [], replies: [],
    });
    assert.deepEqual(await order(), ["full", "thin", "sample"]);
    assert.deepEqual(await order("?limit=1&offset=1"), ["thin"]);
  });
});

test("one captain's boats do not follow each other; the shared number says nothing about who", async () => {
  const of = (id: string, ownerId: string) => ({ ...row(id, 37, 27), ownerId });
  await withRows([of("a1", "secret-owner-a"), of("a2", "secret-owner-a"), of("b1", "secret-owner-b")], async () => {
    rankingFacts = () => ({
      boats: [fact("a1", { photos: 20 }), fact("a2", { photos: 19 }), fact("b1", { photos: 5 })], decisions: [], replies: [],
    });
    const res = await get("?limit=10");
    const items = (res.json() as { items: Array<{ id: string; captainGroup: number }> }).items;
    assert.deepEqual(items.map((i) => i.id), ["a1", "b1", "a2"]);
    assert.equal(items[0]!.captainGroup, items[2]!.captainGroup);
    assert.notEqual(items[0]!.captainGroup, items[1]!.captainGroup);
    assert.ok(!res.body.includes("secret-owner"), "owner ids never leave the API");
  });
});

test("in a small searched area the boat in the middle is ahead of an equal one at the edge; a province has no middle", async () => {
  matches = [
    { id: "far", latitude: 41.095, longitude: 29.065, distanceKm: null },
    { id: "near", latitude: 41.077, longitude: 29.043, distanceKm: null },
  ];
  rankingFacts = () => ({ boats: [fact("far", { photos: 6 }), fact("near", { photos: 5 })], decisions: [], replies: [] });
  assert.deepEqual(await order("?bbox=29.02,41.058,29.066,41.096"), ["near", "far"]);
  assert.deepEqual(await order("?bbox=28,40.5,30,41.6"), ["far", "near"]);
});

test("when the points cannot be worked out the list still answers, newest first", async () => {
  const error = console.error;
  console.error = () => {};
  try {
    rankingFacts = () => { throw new Error("relation does not exist"); };
    await withRows([row("old", 37, 27), { ...row("new", 37, 27), createdAt: new Date("2026-12-20") }], async () => {
      assert.deepEqual(await order(), ["new", "old"]);
    });
  } finally {
    console.error = error;
  }
});

test("a boat filed under a neighbourhood still says which province it is in", async () => {
  const boat = { ...row("ayvansaray", 41, 29), featureValues: [{ featureKey: "city", value: "Ayvansaray" }, { featureKey: "address", value: "Ayvansaray, Fatih/İstanbul, Türkiye" }] };
  await withRows([boat], async () => {
    const res = await get("?limit=10");
    assert.equal((res.json() as { items: Array<{ province: string }> }).items[0]!.province, "İstanbul");
    assert.ok(!res.body.includes("Fatih/"), "the address itself is not published in the list");
  });
});

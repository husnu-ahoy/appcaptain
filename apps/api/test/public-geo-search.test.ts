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

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

let app: FastifyInstance;
let geoCalls: Array<{ filter: unknown; limit: unknown }> = [];
let findManyArgs: Array<{ where: Record<string, unknown> }> = [];
let matches: Array<{ id: string; latitude: number; longitude: number; distanceKm: number | null }> = [];

const row = (id: string, lat: number | null, lng: number | null, title = id) => ({
  id,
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
  stub(db.prisma.boat).count = async () => prismaRows.length;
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
      body.items.map((i) => [i.id, i.petPolicy]),
      [["free", "free"], ["paid", "paid"], ["no", "no"], ["unset", null]],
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

test("a map search may list up to 300 boats at once; a plain list stays at 100", async () => {
  matches = Array.from({ length: 3 }, (_, i) => ({ id: ["near", "middle", "far"][i]!, latitude: 37, longitude: 27, distanceKm: null }));
  const map = (await get("?bbox=26,36,30,42&limit=1000")).json() as { items: unknown[] };
  assert.equal(map.items.length, 3);
  const all = await get("?limit=1000");
  assert.equal(all.statusCode, 200);
  // the plain list passes take=100 to Prisma
  assert.equal((findManyArgs.at(-1) as unknown as { take: number }).take, 100);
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

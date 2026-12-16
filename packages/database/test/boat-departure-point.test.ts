import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import {
  assertValidGeoFilter,
  buildActiveBoatGeoQuery,
  GeoFilterError,
  type GeoFilter,
} from "../src/repositories/geo.repository.ts";
import { createSupabaseLikeDb, sqlFile } from "./supabase-sandbox.ts";

const MIGRATION = "migrations/20261213120000_boat_departure_point/migration.sql";
const OWNER = "00000000-0000-0000-0000-0000000000aa";

// Approximate test coordinates (not production data).
const PLACES = {
  bebek: [41.077, 29.0435],
  arnavutkoyBesiktas: [41.0675, 29.043],
  bodrumMarina: [37.0333, 27.4242],
  turgutreis: [37.002, 27.256],
  gocek: [36.753, 28.94],
  cesme: [38.323, 26.303],
} as const;

let db: PGlite;

async function boat(id: string, status = "ACTIVE") {
  await db.query(
    `insert into public.boats (id, "ownerId", status, "updatedAt") values ($1, $2, $3::"BoatStatus", now())`,
    [id, OWNER, status]
  );
}

async function setFeature(boatId: string, key: string, value: string | null) {
  await db.query(
    `insert into public.boat_feature_values (id, "boatId", "featureKey", value)
     values ($1 || ':' || $2, $1, $2, $3)
     on conflict ("boatId", "featureKey") do update set value = excluded.value`,
    [boatId, key, value]
  );
}

async function place(boatId: string, [lat, lng]: readonly [number, number]) {
  await setFeature(boatId, "latitude", String(lat));
  await setFeature(boatId, "longitude", String(lng));
}

async function stored(boatId: string) {
  const { rows } = await db.query<{ latitude: number | null; longitude: number | null; point: string | null }>(
    `select latitude, longitude, extensions.st_astext("departurePoint") as point from public.boats where id = $1`,
    [boatId]
  );
  return rows[0];
}

async function search(filter: GeoFilter, limit?: number) {
  assertValidGeoFilter(filter);
  const sql = buildActiveBoatGeoQuery(filter, limit);
  const { rows } = await db.query<{ id: string; distance_km: number | null }>(sql.text, sql.values);
  return rows;
}

before(async () => {
  db = await createSupabaseLikeDb();
  await db.exec(`
    insert into public.profiles (id, email, "updatedAt") values ('${OWNER}', 'geo@example.com', now());
    insert into public.feature_groups (id, key, label) values ('grp_identity', 'boat_identity_and_specifications', 'Identity');
    insert into public.feature_definitions (id, key, label, "groupKey") values
      ('feat_latitude', 'latitude', 'Latitude', 'boat_identity_and_specifications'),
      ('feat_longitude', 'longitude', 'Longitude', 'boat_identity_and_specifications'),
      ('feat_city', 'city', 'City', 'boat_identity_and_specifications');
  `);
  // Saved before the migration exists, like the boats already in production.
  await boat("legacy_bodrum");
  await place("legacy_bodrum", PLACES.bodrumMarina);
  await setFeature("legacy_bodrum", "city", "Bodrum");
  await db.exec(sqlFile(MIGRATION));
});

test("the migration backfills boats saved before it, and can run again", async () => {
  const legacy = await stored("legacy_bodrum");
  assert.equal(legacy.latitude, PLACES.bodrumMarina[0]);
  assert.equal(legacy.longitude, PLACES.bodrumMarina[1]);
  assert.equal(legacy.point, `POINT(${PLACES.bodrumMarina[1]} ${PLACES.bodrumMarina[0]})`);

  await db.exec(sqlFile(MIGRATION)); // idempotent
  assert.deepEqual(await stored("legacy_bodrum"), legacy);
});

test("saving, moving and clearing the pin keeps the point in sync", async () => {
  await boat("pin");
  assert.equal((await stored("pin")).point, null);

  await place("pin", PLACES.gocek);
  assert.equal((await stored("pin")).point, `POINT(${PLACES.gocek[1]} ${PLACES.gocek[0]})`);

  await setFeature("pin", "latitude", String(PLACES.cesme[0]));
  await setFeature("pin", "longitude", String(PLACES.cesme[1]));
  assert.equal((await stored("pin")).point, `POINT(${PLACES.cesme[1]} ${PLACES.cesme[0]})`);

  await db.query(`delete from public.boat_feature_values where "boatId" = 'pin' and "featureKey" = 'longitude'`);
  const cleared = await stored("pin");
  assert.equal(cleared.longitude, null);
  assert.equal(cleared.point, null, "half a coordinate is no point");
});

test("nonsense coordinates never become a point", async () => {
  await boat("bad");
  for (const [lat, lng] of [["95", "27"], ["abc", "27"], ["37", "181"], ["", ""], ["37.0; drop table boats", "27"]]) {
    await setFeature("bad", "latitude", lat);
    await setFeature("bad", "longitude", lng);
    assert.equal((await stored("bad")).point, null, `${lat}, ${lng}`);
  }
  await setFeature("bad", "latitude", " 37.5 ");
  await setFeature("bad", "longitude", "+27.25");
  assert.equal((await stored("bad")).point, "POINT(27.25 37.5)", "spaces and a plus sign are fine");
});

test("other feature values do not touch the coordinates", async () => {
  await boat("other");
  await place("other", PLACES.gocek);
  await setFeature("other", "city", "Göcek");
  await db.query(`delete from public.boat_feature_values where "boatId" = 'other' and "featureKey" = 'city'`);
  assert.equal((await stored("other")).point, `POINT(${PLACES.gocek[1]} ${PLACES.gocek[0]})`);
});

test("map-area search finds ACTIVE boats in the box only", async () => {
  await boat("bebek");
  await place("bebek", PLACES.bebek);
  await boat("arnavutkoy");
  await place("arnavutkoy", PLACES.arnavutkoyBesiktas);
  await boat("bebek_draft", "DRAFT");
  await place("bebek_draft", PLACES.bebek);
  await boat("no_pin");

  const bosphorus = await search({ kind: "box", box: { west: 28.98, south: 41.03, east: 29.1, north: 41.12 } });
  assert.deepEqual(bosphorus.map((r) => r.id).sort(), ["arnavutkoy", "bebek"]);
  assert.ok(bosphorus.every((r) => r.distance_km === null));

  const aegean = await search({ kind: "box", box: { west: 26, south: 36.5, east: 29.5, north: 38.5 } });
  assert.ok(aegean.some((r) => r.id === "legacy_bodrum"));
  assert.ok(!aegean.some((r) => r.id === "bebek"));
});

test("distance search is nearest first and respects the radius", async () => {
  await boat("turgutreis");
  await place("turgutreis", PLACES.turgutreis);

  const fromBodrum = await search({ kind: "near", lat: PLACES.bodrumMarina[0], lng: PLACES.bodrumMarina[1], radiusKm: 25 });
  assert.deepEqual(fromBodrum.map((r) => r.id), ["legacy_bodrum", "turgutreis"]);
  assert.ok(fromBodrum[0]!.distance_km! < 0.1);
  assert.ok(fromBodrum[1]!.distance_km! > 14 && fromBodrum[1]!.distance_km! < 18, `Turgutreis is ~15 km away, got ${fromBodrum[1]!.distance_km}`);

  const tight = await search({ kind: "near", lat: PLACES.bodrumMarina[0], lng: PLACES.bodrumMarina[1], radiusKm: 5 });
  assert.deepEqual(tight.map((r) => r.id), ["legacy_bodrum"]);

  const limited = await search({ kind: "near", lat: PLACES.bodrumMarina[0], lng: PLACES.bodrumMarina[1], radiusKm: 25 }, 1);
  assert.equal(limited.length, 1);
});

test("invalid map areas and radii are refused before any SQL runs", () => {
  const bad: GeoFilter[] = [
    { kind: "box", box: { west: 29, south: 41, east: 28, north: 42 } },
    { kind: "box", box: { west: 28, south: 42, east: 29, north: 41 } },
    { kind: "box", box: { west: -200, south: 41, east: 29, north: 42 } },
    { kind: "box", box: { west: Number.NaN, south: 41, east: 29, north: 42 } },
    { kind: "near", lat: 91, lng: 27, radiusKm: 10 },
    { kind: "near", lat: 37, lng: 27, radiusKm: 0 },
    { kind: "near", lat: 37, lng: 27, radiusKm: 5000 },
  ];
  for (const filter of bad) assert.throws(() => assertValidGeoFilter(filter), GeoFilterError, JSON.stringify(filter));
});

test("google_place_id is a known feature, so the location step can save it", async () => {
  const { rows } = await db.query<{ key: string }>(`select key from public.feature_definitions where key = 'google_place_id'`);
  assert.equal(rows.length, 1);
});

test("with realistic volume both searches use the partial GiST indexes", async () => {
  // A few thousand boats along the coast and fresh statistics, inside a transaction
  // that is rolled back, so the planner chooses as it would in production.
  await db.exec(`begin;
    insert into public.boats (id, "ownerId", status, "updatedAt", latitude, longitude)
      select 'bulk_' || g, '${OWNER}', 'ACTIVE', now(), 36 + (g % 600) / 100.0, 26 + (g % 1000) / 100.0
        from generate_series(1, 3000) g;
    analyze public.boats;`);
  try {
    const plan = async (filter: GeoFilter) => {
      const sql = buildActiveBoatGeoQuery(filter);
      const { rows } = await db.query<{ "QUERY PLAN": string }>(`explain ${sql.text}`, sql.values);
      return rows.map((r) => r["QUERY PLAN"]).join("\n");
    };
    const box = await plan({ kind: "box", box: { west: 28.9, south: 41, east: 29.1, north: 41.1 } });
    assert.match(box, /(Index Scan using|Bitmap Index Scan on) boats_departure_point_gix[\s\S]*Index Cond: .*"departurePoint" &&/, box);
    const near = await plan({ kind: "near", lat: 37.03, lng: 27.42, radiusKm: 20 });
    assert.match(near, /(Index Scan using|Bitmap Index Scan on) boats_departure_point_geog_gix[\s\S]*Index Cond:/, near);
  } finally {
    await db.exec(`rollback;`);
  }
});

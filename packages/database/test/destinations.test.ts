import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { buildActiveBoatGeoQuery } from "../src/repositories/geo.repository.ts";
import {
  buildAreaPreviewQuery,
  buildBoatCountsQuery,
  buildBoatDestinationsQuery,
  buildDestinationShapeQuery,
} from "../src/repositories/destination.repository.ts";
import { asRole, createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

const DEPARTURE = "migrations/20261213120000_boat_departure_point/migration.sql";
const DESTINATIONS = "migrations/20261214090000_destinations/migration.sql";
const OWNER = "00000000-0000-0000-0000-0000000000bb";

// Approximate test coordinates (not production data).
const BOATS: Record<string, [number, number, string?]> = {
  b_bebek: [41.077, 29.0435],
  b_arnavutkoy: [41.0675, 29.043],
  b_bebek_draft: [41.0771, 29.0436, "DRAFT"],
  b_bodrum: [37.0333, 27.4242],
  b_turgutreis: [37.002, 27.256],
  b_gocek: [36.753, 28.94],
};

let db: PGlite;

const run = async <T>(sql: { text: string; values: unknown[] }) => (await db.query<T>(sql.text, sql.values)).rows;
const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

before(async () => {
  db = await createSupabaseLikeDb();
  await db.exec(`
    insert into public.profiles (id, email, "updatedAt") values ('${OWNER}', 'dest@example.com', now());
    insert into public.feature_groups (id, key, label) values ('grp_identity', 'boat_identity_and_specifications', 'Identity');
    insert into public.feature_definitions (id, key, label, "groupKey") values
      ('feat_latitude', 'latitude', 'Latitude', 'boat_identity_and_specifications'),
      ('feat_longitude', 'longitude', 'Longitude', 'boat_identity_and_specifications');
  `);
  await db.exec(sqlFile(DEPARTURE));
  for (const [id, [lat, lng, status]] of Object.entries(BOATS)) {
    await db.query(`insert into public.boats (id, "ownerId", status, "updatedAt") values ($1, $2, $3::"BoatStatus", now())`, [
      id,
      OWNER,
      status ?? "ACTIVE",
    ]);
    await db.query(
      `insert into public.boat_feature_values (id, "boatId", "featureKey", value) values ($1 || ':lat', $1, 'latitude', $2), ($1 || ':lng', $1, 'longitude', $3)`,
      [id, String(lat), String(lng)]
    );
  }
  await db.exec(sqlFile(DESTINATIONS));
});

test("the migration adds the starter destinations as drafts, and can run again", async () => {
  const count = async () =>
    (await db.query<{ n: number; drafts: number }>(`select count(*)::int as n, count(*) filter (where status = 'DRAFT')::int as drafts from public.destinations`)).rows[0]!;
  const first = await count();
  assert.equal(first.n, 11);
  assert.equal(first.drafts, 11, "nothing is published until an admin reviews it");
  await db.exec(sqlFile(DESTINATIONS));
  assert.deepEqual(await count(), first);
  const { rows } = await db.query<{ slug: string; parent: string | null }>(
    `select d.slug, p.slug as parent from public.destinations d left join public.destinations p on p.id = d."parentId" where d.slug in ('bebek', 'arnavutkoy') order by 1`
  );
  assert.deepEqual(rows, [{ slug: "arnavutkoy", parent: "istanbul" }, { slug: "bebek", parent: "istanbul" }]);
});

test("boats match by area, overlapping destinations included; drafts and other places never", async () => {
  const of = async (destinationId: string) => ids(await run(buildActiveBoatGeoQuery({ kind: "destination", destinationId })));
  assert.deepEqual(await of("dest_bebek"), ["b_bebek"]);
  assert.deepEqual(await of("dest_arnavutkoy"), ["b_arnavutkoy"]);
  assert.deepEqual(await of("dest_istanbul"), ["b_arnavutkoy", "b_bebek"], "a boat can belong to a neighbourhood and its city");
  assert.deepEqual(await of("dest_bodrum"), ["b_bodrum", "b_turgutreis"]);
  assert.deepEqual(await of("dest_gocek"), ["b_gocek"]);
  assert.deepEqual(await of("dest_cesme"), []);
});

test("a drawn polygon becomes the area and wins over the radius", async () => {
  // A small box around Turgutreis only.
  const polygon = {
    type: "Polygon",
    coordinates: [[[27.23, 36.98], [27.28, 36.98], [27.28, 37.02], [27.23, 37.02], [27.23, 36.98]]],
  };
  await db.query(
    `insert into public.destinations (id, slug, "centerLat", "centerLng", "radiusKm", "areaGeojson", content, "updatedAt")
     values ('dest_tr', 'turgutreis', 37.0, 27.25, 50, $1::jsonb, '{"tr":{"name":"Turgutreis"}}', now())`,
    [JSON.stringify(polygon)]
  );
  const { rows } = await db.query<{ type: string }>(`select extensions.geometrytype("area") as type from public.destinations where id = 'dest_tr'`);
  assert.equal(rows[0]!.type, "MULTIPOLYGON");
  assert.deepEqual(ids(await run(buildActiveBoatGeoQuery({ kind: "destination", destinationId: "dest_tr" }))), ["b_turgutreis"]);
});

test("moving the centre or changing the radius recomputes the area", async () => {
  await db.exec(`update public.destinations set "radiusKm" = 1 where id = 'dest_bodrum'`);
  assert.deepEqual(ids(await run(buildActiveBoatGeoQuery({ kind: "destination", destinationId: "dest_bodrum" }))), []);
  await db.exec(`update public.destinations set "centerLat" = 37.0333, "centerLng" = 27.4242 where id = 'dest_bodrum'`);
  assert.deepEqual(ids(await run(buildActiveBoatGeoQuery({ kind: "destination", destinationId: "dest_bodrum" }))), ["b_bodrum"]);
  await db.exec(`update public.destinations set "centerLat" = 37.035, "centerLng" = 27.4, "radiusKm" = 20 where id = 'dest_bodrum'`);
});

test("invalid destinations are refused by the database", async () => {
  const insert = (slug: string, extra = `"radiusKm"`, value = "5") =>
    outcome(db, `insert into public.destinations (id, slug, "centerLat", "centerLng", ${extra}, "updatedAt")
                 values ('x_${Math.random().toString(36).slice(2)}', '${slug}', 37, 27, ${value}, now())`);
  assert.equal(await insert("no-area", `"googlePlaceId"`, "'p'"), "23514", "neither radius nor polygon");
  assert.equal(await insert("Bodrum Marina"), "23514", "slug format");
  assert.equal(await insert("bodrum--marina"), "23514", "double hyphen");
  assert.equal(await insert("too-wide", `"radiusKm"`, "301"), "23514");
  assert.equal(await insert("gocek"), "23505", "slugs are unique");
  assert.equal(await outcome(db, `update public.destinations set "parentId" = id where id = 'dest_kas'`), "23514");
});

test("the admin preview of an unsaved area matches what saving it would match", async () => {
  const preview = (await run<{ boat_count: number; boats: Array<{ id: string; status: string }>; west: number; north: number }>(
    buildAreaPreviewQuery({ centerLat: 41.045, centerLng: 29.02, radiusKm: 30 })
  ))[0]!;
  assert.equal(preview.boat_count, 2, "ACTIVE boats only in the count");
  assert.deepEqual(preview.boats.map((b) => b.id).sort(), ["b_arnavutkoy", "b_bebek", "b_bebek_draft"], "the sample also shows drafts, for the editor");
  assert.equal(preview.boats.find((b) => b.id === "b_bebek_draft")!.status, "DRAFT");
  const saved = await run<{ id: string; boats: number }>(buildBoatCountsQuery(["dest_istanbul"]));
  assert.equal(saved[0]!.boats, preview.boat_count);
  assert.ok(preview.west < 29.02 && preview.north > 41.045);

  const invalid = await run(buildAreaPreviewQuery({ centerLat: 41, centerLng: 29, radiusKm: null }));
  assert.equal(invalid.length, 0, "no radius and no polygon: no preview");
});

test("boat counts per destination, zero included", async () => {
  const rows = await run<{ id: string; boats: number }>(buildBoatCountsQuery(["dest_bebek", "dest_istanbul", "dest_cesme"]));
  const counts = Object.fromEntries(rows.map((r) => [r.id, r.boats]));
  assert.deepEqual(counts, { dest_bebek: 1, dest_istanbul: 2, dest_cesme: 0 });
});

test("a destination's outline and box, for its map", async () => {
  const shape = (await run<{ west: number; south: number; east: number; north: number; geojson: { type: string } }>(
    buildDestinationShapeQuery("dest_gocek")
  ))[0]!;
  assert.equal(shape.geojson.type, "MultiPolygon");
  assert.ok(shape.west < 28.94 && shape.east > 28.94 && shape.south < 36.7535 && shape.north > 36.7535);
});

test("a boat's published destinations, the most specific first; drafts and unplaced boats give none", async () => {
  const of = async (boatId: string) =>
    (await run<{ slug: string; kind: string; parent_slug: string | null }>(buildBoatDestinationsQuery(boatId))).map((r) => [r.slug, r.kind, r.parent_slug]);
  assert.deepEqual(await of("b_bebek"), [], "nothing is published yet");
  await db.exec(`update public.destinations set status = 'PUBLISHED' where slug in ('bebek', 'istanbul', 'bodrum')`);
  try {
    assert.deepEqual(await of("b_bebek"), [["bebek", "NEIGHBORHOOD", "istanbul"], ["istanbul", "PROVINCE", null]]);
    assert.deepEqual(await of("b_arnavutkoy"), [["istanbul", "PROVINCE", null]], "Arnavutköy itself is still a draft");
    assert.deepEqual(await of("b_bodrum"), [["bodrum", "DISTRICT", null]]);
    assert.deepEqual(await of("b_gocek"), [], "Göcek is a draft");
    assert.deepEqual(await of("no_such_boat"), []);
  } finally {
    await db.exec(`update public.destinations set status = 'DRAFT' where slug in ('bebek', 'istanbul', 'bodrum')`);
  }
});

test("the Data API cannot read or change destinations", async () => {
  assert.equal(await asRole(db, "anon", () => outcome(db, "select * from public.destinations")), "42501");
  assert.equal(await asRole(db, "authenticated", () => outcome(db, "update public.destinations set status = 'PUBLISHED'")), "42501");
});

test("with realistic volume a destination's boats come from the boats' GiST index", async () => {
  await db.exec(`begin;
    insert into public.boats (id, "ownerId", status, "updatedAt", latitude, longitude)
      select 'bulk_' || g, '${OWNER}', 'ACTIVE', now(), 36 + (g % 600) / 100.0, 26 + (g % 1000) / 100.0
        from generate_series(1, 3000) g;
    analyze public.boats; analyze public.destinations;`);
  try {
    const sql = buildActiveBoatGeoQuery({ kind: "destination", destinationId: "dest_gocek" });
    const { rows } = await db.query<{ "QUERY PLAN": string }>(`explain ${sql.text}`, sql.values);
    const plan = rows.map((r) => r["QUERY PLAN"]).join("\n");
    assert.match(plan, /(Index Scan using|Bitmap Index Scan on) boats_departure_point_gix/, plan);
  } finally {
    await db.exec(`rollback;`);
  }
});

test("sample listings are never counted as boats", async () => {
  await db.exec(`begin;
    insert into public.boats (id, "ownerId", status, "updatedAt", "structuredRules")
      values ('b_bebek_sample', '${OWNER}', 'ACTIVE', now(), '{"market":"istanbul","sample_listing":true}');
    insert into public.boat_feature_values (id, "boatId", "featureKey", value) values
      ('b_bebek_sample:lat', 'b_bebek_sample', 'latitude', '41.0772'), ('b_bebek_sample:lng', 'b_bebek_sample', 'longitude', '29.0437');`);
  try {
    const located = await run<{ located: boolean }>({ text: `select "departurePoint" is not null as located from public.boats where id = 'b_bebek_sample'`, values: [] });
    assert.equal(located[0]!.located, true, "the trigger placed the sample boat");
    const rows = await run<{ id: string; boats: number }>(buildBoatCountsQuery(["dest_bebek", "dest_istanbul"]));
    assert.deepEqual(Object.fromEntries(rows.map((r) => [r.id, r.boats])), { dest_bebek: 1, dest_istanbul: 2 });
    const preview = (await run<{ boat_count: number }>(buildAreaPreviewQuery({ centerLat: 41.045, centerLng: 29.02, radiusKm: 30 })))[0]!;
    assert.equal(preview.boat_count, 2);
  } finally {
    await db.exec(`rollback;`);
  }
});

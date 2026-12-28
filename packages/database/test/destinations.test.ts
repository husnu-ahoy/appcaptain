import { before, test } from "node:test";
import assert from "node:assert/strict";
import { ISTANBUL_HARBOURS } from "@ahoy/shared";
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

test("a pin just outside a harbour's area belongs to the nearest harbour, and only to that one", async () => {
  // The live site's Istanbul circles: centre and radius as the team drew them.
  const LIVE: Record<string, [number, number, number]> = {
    "anadolu-hisari": [41.08323, 29.06664, 0.16], arnavutkoy: [41.067, 29.043, 0.6], ayvansaray: [41.03818, 28.94257, 0.49], bebek: [41.077, 29.0435, 0.8],
    besiktas: [41.04108, 29.00736, 0.6], beykoz: [41.13465, 29.09037, 0.6], beylerbeyi: [41.04497, 29.04462, 0.6], buyukcekmece: [41.01712, 28.5635, 0.6],
    eminonu: [41.01713, 28.97627, 0.22], eyupsultan: [41.04725, 28.9378, 0.49], fenerbahce: [40.96782, 29.03449, 0.44], "goksu-deresi": [41.08269, 29.0707, 0.16],
    harem: [41.00986, 29.01175, 0.6], istinye: [41.11352, 29.06076, 0.6], kabatas: [41.03294, 28.99415, 0.6], kadikoy: [40.99291, 29.02287, 0.6],
    kalamis: [40.97637, 29.03726, 0.44], kandilli: [41.07462, 29.05843, 0.53], karakoy: [41.02143, 28.97673, 0.22], kartal: [40.88667, 29.18693, 0.6],
    kasimpasa: [41.03039, 28.96621, 0.43], kirecburnu: [41.1498, 29.04401, 0.6], kucukyali: [40.93962, 29.10894, 0.6], kuleli: [41.05858, 29.05342, 0.55],
    kurucesme: [41.06073, 29.03736, 0.41], ortakoy: [41.04728, 29.02562, 0.6], sariyer: [41.16716, 29.05768, 0.6], unkapani: [41.02258, 28.96161, 0.43], uskudar: [41.02814, 29.01529, 0.6],
  };
  await db.exec(`begin; delete from public.destinations where slug <> 'istanbul'; delete from public.boats; update public.destinations set status = 'PUBLISHED';`);
  try {
    for (const [slug, [lat, lng, km]] of Object.entries(LIVE)) {
      await db.query(
        `insert into public.destinations (id, slug, kind, status, "centerLat", "centerLng", "radiusKm", "updatedAt") values ($1, $1, 'NEIGHBORHOOD', 'PUBLISHED', $2, $3, $4, now())`,
        [slug, lat, lng, km]
      );
    }
    const place = (id: string, lat: number, lng: number) =>
      db.query(`insert into public.boats (id, "ownerId", status, "updatedAt", latitude, longitude) values ($1, $2, 'ACTIVE', now(), $3, $4)`, [id, OWNER, lat, lng]);
    for (const h of ISTANBUL_HARBOURS) await place(h.slug, h.latitude, h.longitude);
    await place("inland", 41.12, 28.95);

    const missing: string[] = [];
    for (const h of ISTANBUL_HARBOURS) {
      const pages = (await run<{ slug: string }>(buildBoatDestinationsQuery(h.slug))).map((r) => r.slug);
      if (!pages.includes(h.slug)) missing.push(`${h.slug}: ${pages.join(", ")}`);
      const boats = ids(await run(buildActiveBoatGeoQuery({ kind: "destination", destinationId: h.slug })));
      assert.ok(boats.includes(h.slug), `${h.slug} page lists ${boats.join(", ")}`);
    }
    assert.deepEqual(missing, [], "every harbour of the captain panel is on its own page");
    assert.deepEqual((await run<{ slug: string }>(buildBoatDestinationsQuery("fenerbahce"))).map((r) => r.slug), ["fenerbahce", "istanbul"]);
    assert.deepEqual((await run<{ slug: string }>(buildBoatDestinationsQuery("inland"))).map((r) => r.slug), ["istanbul"], "far from every harbour");
    const counts = await run<{ id: string; boats: number }>(buildBoatCountsQuery(["fenerbahce", "kirecburnu"]));
    assert.deepEqual(Object.fromEntries(counts.map((r) => [r.id, r.boats])), { fenerbahce: 1, kirecburnu: 1 });
  } finally {
    await db.exec(`rollback;`);
  }
});

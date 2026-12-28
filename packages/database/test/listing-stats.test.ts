import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { buildCountListingEvents } from "../src/repositories/listing-stats.repository.ts";
import { buildCaptainDecisionsQuery, buildCaptainRepliesQuery, buildRankingQuery, type RankingRow } from "../src/repositories/ranking.repository.ts";
import { asRole, createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

const MIGRATION = sqlFile("migrations/20270101090000_listing_stats/migration.sql");
const OWNER = "00000000-0000-0000-0000-0000000000cc";
let db: PGlite;
const run = async <T>(sql: { text: string; values: unknown[] }) => (await db.query<T>(sql.text, sql.values)).rows;

before(async () => {
  db = await createSupabaseLikeDb();
  await db.exec(`
    drop table public.listing_daily_stats;
    insert into public.profiles (id, email, "updatedAt") values ('${OWNER}', 'rank@example.com', now());
    insert into public.feature_groups (id, key, label) values ('g', 'g', 'G');
    insert into public.feature_definitions (id, key, label, "groupKey") select k, k, k, 'g' from unnest(array['capacity','city','region','address','model','length_ft_m']) k;
    insert into public.boats (id, "ownerId", status, "updatedAt", description, "structuredRules") values
      ('boat_real_1', '${OWNER}', 'ACTIVE', now(), '  Boğaz turu  ', null),
      ('boat_real_2', '${OWNER}', 'ACTIVE', now(), null, '{}'),
      ('boat_sample', '${OWNER}', 'ACTIVE', now(), null, '{"sample_listing":true}'),
      ('boat_draft_', '${OWNER}', 'DRAFT', now(), null, null);
    insert into public.boat_feature_values (id, "boatId", "featureKey", value) values
      ('1', 'boat_real_1', 'capacity', '12'), ('2', 'boat_real_1', 'model', ''), ('3', 'boat_real_1', 'city', 'İstanbul'), ('4', 'boat_real_1', 'region', 'Marmara');
  `);
  await db.exec(MIGRATION);
  await db.exec(MIGRATION); // safe to run again
});

test("events add up per listing, day, event and surface; drafts, samples and unknown ids never count", async () => {
  const send = () =>
    run(
      buildCountListingEvents([
        { id: "boat_real_1", event: "impression", surface: "list" },
        { id: "boat_real_1", event: "impression", surface: "list" },
        { id: "boat_real_1", event: "click", surface: "similar" },
        { id: "boat_real_2", event: "view", surface: "listing" },
        { id: "boat_sample", event: "view", surface: "listing" },
        { id: "boat_draft_", event: "view", surface: "listing" },
        { id: "made_up_id", event: "view", surface: "listing" },
      ])
    );
  await send();
  await send();
  const { rows } = await db.query<Record<string, unknown>>(`select "boatId", event, surface, count, day = (now() at time zone 'Europe/Istanbul')::date as today from public.listing_daily_stats order by 1, 2`);
  assert.deepEqual(rows, [
    { boatId: "boat_real_1", event: "click", surface: "similar", count: 2, today: true },
    { boatId: "boat_real_1", event: "impression", surface: "list", count: 4, today: true },
    { boatId: "boat_real_2", event: "view", surface: "listing", count: 2, today: true },
  ]);
});

test("the table has no column that could tell who looked, and the Data API cannot read it", async () => {
  const { rows } = await db.query<{ c: string }>(`select column_name as c from information_schema.columns where table_name = 'listing_daily_stats' order by 1`);
  assert.deepEqual(rows.map((r) => r.c), ["boatId", "count", "day", "event", "surface"]);
  assert.equal(await asRole(db, "anon", () => outcome(db, "select * from public.listing_daily_stats")), "42501");
});

test("the ranking facts of published boats", async () => {
  const rows = await run<RankingRow>(buildRankingQuery());
  assert.deepEqual(rows.map((r) => r.id).sort(), ["boat_real_1", "boat_real_2", "boat_sample"]);
  const one = rows.find((r) => r.id === "boat_real_1")!;
  assert.equal(one.captainId, OWNER);
  assert.equal(one.descriptionLength, 10);
  assert.equal(one.capacity, "12");
  assert.equal(one.region, "Marmara");
  assert.ok(Math.abs(one.factsFilled - 1 / 7) < 1e-9, "an empty value is not filled in");
  assert.deepEqual([one.photos, one.amenities, one.prices, one.isSample], [0, 0, [], false]);
  assert.equal(rows.find((r) => r.id === "boat_sample")!.isSample, true);
});

test("captains' decisions: refused, called off and unanswered requests count, the guest's do not", async () => {
  const add = (id: string, status: string, closedBy: string | null) =>
    db.query(
      `insert into public.bookings (id, "boatId", "captainId", "guestName", "guestEmail", "guestCount", "rentalType", "startDate", "endDate", status, "closedBy", "updatedAt")
       values ($1, 'boat_real_1', '${OWNER}', 'Test', 'g@example.com', 2, 'HOURLY', '2030-01-0${id}', '2030-01-0${id}', $2::"BookingStatus", $3, now())`,
      [id, status, closedBy]
    );
  await add("1", "COMPLETED", null);
  await add("2", "OFFERED", null);
  await add("3", "REJECTED", "CAPTAIN");
  await add("4", "EXPIRED", "CAPTAIN");
  await add("5", "EXPIRED", "GUEST");
  await add("6", "CANCELLED", "GUEST");
  await add("7", "PENDING", null);
  assert.deepEqual(await run(buildCaptainDecisionsQuery(new Date("2020-01-01"))), [{ captainId: OWNER, accepted: 2, declined: 2 }]);
  assert.deepEqual(await run(buildCaptainRepliesQuery(new Date("2020-01-01"))), []);
});

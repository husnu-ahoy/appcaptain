import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

/** Short listing numbers: every boat gets its own five digits and keeps them. */

const UP = sqlFile("migrations/20261231100000_boat_listing_no/migration.sql");
const CAPTAIN = "6f0c9b2e-2a7e-4a59-9a8e-1f6d3c2b1a01";

let db: PGlite;
const addBoats = (prefix: string, count: number) =>
  db.exec(`insert into public.boats (id, "ownerId", "updatedAt") select '${prefix}' || n, '${CAPTAIN}', now() from generate_series(1, ${count}) n`);
const numbers = async () =>
  (await db.query<{ id: string; listingNo: number | null }>(`select id, "listingNo" from public.boats order by id`)).rows;

before(async () => {
  db = await createSupabaseLikeDb();
  // Production has boats without the column.
  await db.exec(`alter table public.boats drop column "listingNo";
    insert into public.profiles (id, email, "updatedAt") values ('${CAPTAIN}', 'kaptan@example.com', now());`);
  await addBoats("old", 40);
  await db.exec(UP);
});

test("boats that were there and new ones get different five-digit numbers", async () => {
  await addBoats("new", 40);
  const rows = await numbers();
  assert.equal(rows.length, 80);
  for (const r of rows) assert.ok(r.listingNo! >= 10_000 && r.listingNo! <= 99_999, `${r.id}: ${r.listingNo}`);
  assert.equal(new Set(rows.map((r) => r.listingNo)).size, 80);
});

test("running it again, or editing a boat, changes no number", async () => {
  const first = await numbers();
  await db.exec(UP);
  await db.exec(`update public.boats set title = 'Yeni ad'`);
  assert.deepEqual(await numbers(), first);
});

test("two boats cannot share a number", async () => {
  const [a, b] = await numbers();
  assert.notEqual(await outcome(db, `update public.boats set "listingNo" = ${a!.listingNo} where id = '${b!.id}'`), "ok");
});

import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

/** Security remediation 2026-12-22: values the database itself refuses, whoever writes them. */
const DIR = "migrations/20261222180000_security_constraints_indexes";
const UP = sqlFile(`${DIR}/migration.sql`);
const DOWN = sqlFile(`${DIR}/down.sql`);
const CAPTAIN = "6f0c9b2e-2a7e-4a59-9a8e-1f6d3c2b1a01";
const CHECK = "23514";

const booking = (id: string, over: Partial<Record<"guests" | "start" | "end" | "price", string>> = {}) =>
  `insert into public.bookings (id, "boatId", "captainId", "guestName", "guestEmail", "guestCount", "rentalType", "startDate", "endDate", "totalPrice", "updatedAt")
   values ('${id}', 'boat', '${CAPTAIN}', 'Misafir', 'misafir@example.com', ${over.guests ?? "4"}, 'DAILY',
           '${over.start ?? "2030-06-01"}', '${over.end ?? "2030-06-02"}', ${over.price ?? "1000"}, now())`;
const payment = (id: string, bookingId: string, amount: number, commission: number, net: number) =>
  `insert into public.booking_payments (id, "bookingId", "captainId", "guestName", "guestEmail", "boatName", amount, commission, "netAmount", "updatedAt")
   values ('${id}', '${bookingId}', '${CAPTAIN}', 'Misafir', 'misafir@example.com', 'Tekne', ${amount}, ${commission}, ${net}, now())`;

async function seeded(): Promise<PGlite> {
  const db = await createSupabaseLikeDb();
  await db.exec(`
    insert into public.profiles (id, email, "updatedAt") values ('${CAPTAIN}', 'kaptan@example.com', now());
    insert into public.boats (id, "ownerId", "updatedAt") values ('boat', '${CAPTAIN}', now());`);
  return db;
}
const checks = async (db: PGlite) =>
  (await db.query<{ conname: string }>(`select conname from pg_constraint where contype = 'c' and conname like '%\\_check' and connamespace = 'public'::regnamespace order by 1`)).rows.map((r) => r.conname);

describe("value rules", () => {
  let db: PGlite;
  before(async () => {
    db = await seeded();
    await db.exec(UP);
  });

  test("a sound booking and payment are accepted", async () => {
    assert.equal(await outcome(db, booking("ok")), "ok");
    assert.equal(await outcome(db, booking("noprice", { price: "null" })), "ok");
    assert.equal(await outcome(db, payment("p-ok", "ok", 1000, 150, 850)), "ok");
  });

  test("impossible bookings are refused", async () => {
    assert.equal(await outcome(db, booking("b1", { guests: "0" })), CHECK);
    assert.equal(await outcome(db, booking("b2", { guests: "-3" })), CHECK);
    assert.equal(await outcome(db, booking("b3", { end: "2030-05-30" })), CHECK);
    assert.equal(await outcome(db, booking("b4", { price: "-1" })), CHECK);
    assert.equal(await outcome(db, booking("b5", { price: "'NaN'" })), CHECK);
    assert.equal(await outcome(db, booking("b6", { price: "'Infinity'" })), CHECK);
  });

  test("impossible payments are refused", async () => {
    assert.equal(await outcome(db, payment("p1", "noprice", -5, 0, 0)), CHECK);
    assert.equal(await outcome(db, payment("p2", "noprice", 100, 101, 0)), CHECK, "commission above the amount");
    assert.equal(await outcome(db, payment("p3", "noprice", 100, 15, 900)), CHECK, "payout above the amount");
    assert.equal(await outcome(db, `update public.booking_payments set "netAmount" = 5000 where id = 'p-ok'`), CHECK);
  });

  test("running it twice changes nothing, down.sql removes it", async () => {
    const first = await checks(db);
    assert.equal(first.length, 9);
    await db.exec(UP);
    assert.deepEqual(await checks(db), first);
    await db.exec(DOWN);
    assert.deepEqual(await checks(db), []);
  });
});

test("old rows that break a rule stop only that constraint, not the deployment", async () => {
  const db = await seeded();
  await db.exec(booking("old", { guests: "0" }));
  await db.exec(UP);
  const names = await checks(db);
  assert.equal(names.length, 8);
  assert.ok(!names.includes("bookings_guest_count_check"));
});

test("every foreign key column leads an index", async () => {
  const db = await createSupabaseLikeDb();
  const { rows } = await db.query<{ fk: string }>(`
    select c.conrelid::regclass || '.' || a.attname as fk
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])`);
  assert.deepEqual(rows, []);
});

test("no migration after the lockdown gives the public API roles anything", async () => {
  const { readdirSync } = await import("node:fs");
  const root = new URL("../prisma/migrations/", import.meta.url);
  const later = readdirSync(root).filter((d) => /^\d/.test(d) && d > "20261219120000_lock_down_data_api");
  assert.ok(later.length > 0);
  for (const dir of later) {
    const sql = sqlFile(`migrations/${dir}/migration.sql`).replace(/--.*$/gm, "").toLowerCase();
    assert.doesNotMatch(sql, /grant\s[^;]*\sto\s[^;]*\b(anon|authenticated|public)\b/, `${dir} grants to an API role`);
    assert.doesNotMatch(sql, /disable\s+row\s+level\s+security/, `${dir} turns RLS off`);
    for (const [, table] of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?public"?\.)?"?(\w+)"?/g)) {
      assert.match(sql, new RegExp(`alter\\s+table\\s+(?:"?public"?\\.)?"?${table}"?\\s+enable\\s+row\\s+level\\s+security`), `${dir}: ${table} has no RLS`);
    }
  }
});

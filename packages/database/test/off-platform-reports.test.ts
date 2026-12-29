import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

/** The off_platform_reports migration: the system may open a chat report; all else stays as strict as before. */

const CAPTAIN_APP = sqlFile("migrations/20261230090000_captain_app/migration.sql");
const UP = sqlFile("migrations/20270101090000_off_platform_reports/migration.sql");
const CAPTAIN = "6f0c9b2e-2a7e-4a59-9a8e-1f6d3c2b1a01";

let db: PGlite;

const report = (id: string, by: string, reason: string) =>
  outcome(
    db,
    `insert into public.conversation_reports ("id", "conversationId", "captainId", "guestEmail", "guestName", "reportedBy", "reason", "messages")
     values ('${id}', 'chat', '${CAPTAIN}', 'ayse@example.com', 'Ayşe', '${by}', '${reason}', '[]')`
  );

before(async () => {
  db = await createSupabaseLikeDb();
  // As in production: the table with the checks the captain_app migration wrote.
  await db.exec(`drop table public.conversation_reports;`);
  await db.exec(CAPTAIN_APP);
  await db.exec(`
    insert into public.profiles (id, email, "updatedAt") values ('${CAPTAIN}', 'kaptan@example.com', now());
    insert into public.guest_conversations (id, "captainId", "guestName", "guestEmail") values ('chat', '${CAPTAIN}', 'Ayşe', 'ayse@example.com');`);
});

test("before the migration a report opened by the system is refused; afterwards it is kept", async () => {
  assert.equal(await report("old", "GUEST", "SPAM"), "ok");
  assert.equal(await report("early", "SYSTEM", "OFF_PLATFORM_GUEST"), "23514");
  await db.exec(UP);
  await db.exec(UP);
  assert.equal(await report("s1", "SYSTEM", "OFF_PLATFORM_GUEST"), "ok");
  assert.equal(await report("s2", "SYSTEM", "OFF_PLATFORM_CAPTAIN"), "ok");
  const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.conversation_reports where id = 'old'`);
  assert.equal(rows[0]!.n, 1);
});

test("unknown reporters and reasons are still refused", async () => {
  assert.equal(await report("c1", "CAPTAIN", "HARASSMENT"), "ok");
  assert.equal(await report("x1", "ADMIN", "SPAM"), "23514");
  assert.equal(await report("x2", "GUEST", "BORING"), "23514");
});

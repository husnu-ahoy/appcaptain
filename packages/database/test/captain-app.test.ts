import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asRole, createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

/**
 * The captain_app migration (account deletion, phone notifications, blocking
 * and reporting in the chat) against a Supabase-like Postgres: it makes what
 * schema.prisma describes, can run again, and keeps the Data API out.
 */

const UP = sqlFile("migrations/20261230090000_captain_app/migration.sql");
const TABLES = [
  "account_deletions",
  "captain_identities",
  "push_devices",
  "push_settings",
  "conversation_blocks",
  "conversation_reports",
] as const;
const CAPTAIN = "6f0c9b2e-2a7e-4a59-9a8e-1f6d3c2b1a01";
const OTHER = "6f0c9b2e-2a7e-4a59-9a8e-1f6d3c2b1a02";

let db: PGlite;
let fromSchema: Awaited<ReturnType<typeof shape>>;

/** Columns, indexes and foreign keys of the six tables, plus the new profile column. */
async function shape() {
  const list = TABLES.map((t) => `'${t}'`).join(", ");
  const columns = await db.query(`
    select table_name, column_name, udt_name, is_nullable, column_default from information_schema.columns
    where table_schema = 'public' and (table_name in (${list}) or (table_name = 'profiles' and column_name = 'deletedAt'))
    order by table_name, ordinal_position`);
  const indexes = await db.query(`select indexname, indexdef from pg_indexes where schemaname = 'public' and tablename in (${list}) order by 1`);
  const keys = await db.query(`
    select conname, pg_get_constraintdef(oid) as def from pg_constraint
    where contype in ('f', 'p') and conrelid in (${TABLES.map((t) => `'public.${t}'::regclass`).join(", ")}) order by 1`);
  return { columns: columns.rows, indexes: indexes.rows, keys: keys.rows };
}

before(async () => {
  db = await createSupabaseLikeDb();
  fromSchema = await shape();
  // Production has none of this yet: take it away, so the migration makes it.
  await db.exec(`drop table ${TABLES.map((t) => `public.${t}`).join(", ")}; alter table public.profiles drop column "deletedAt";`);
  await db.exec(`
    insert into public.profiles (id, email, "updatedAt") values
      ('${CAPTAIN}', 'kaptan@example.com', now()), ('${OTHER}', 'baska@example.com', now());
    insert into public.guest_conversations (id, "captainId", "guestName", "guestEmail")
      values ('chat', '${CAPTAIN}', 'Ayşe', 'ayse@example.com');`);
  await db.exec(UP);
});

test("the migration makes exactly what schema.prisma describes, however often it runs", async () => {
  assert.ok(fromSchema.columns.length > 35, `expected the models' columns, got ${fromSchema.columns.length}`);
  assert.deepEqual(await shape(), fromSchema);
  await db.exec(UP);
  await db.exec(UP);
  assert.deepEqual(await shape(), fromSchema);
  const { rows } = await db.query<{ deletedAt: Date | null }>(`select "deletedAt" from public.profiles where id = '${CAPTAIN}'`);
  assert.equal(rows[0]!.deletedAt, null, "nobody's account is closed by the migration");
});

test("the Data API roles get nothing: RLS on, no privileges", async () => {
  for (const table of TABLES) {
    const { rows } = await db.query<{ rls: boolean }>(`select relrowsecurity as rls from pg_class where oid = 'public.${table}'::regclass`);
    assert.equal(rows[0]!.rls, true, table);
    for (const role of ["anon", "authenticated"] as const) {
      assert.equal(await asRole(db, role, () => outcome(db, `select 1 from public.${table}`), CAPTAIN), "42501", `${role} ${table}`);
      assert.equal(await asRole(db, role, () => outcome(db, `delete from public.${table}`), CAPTAIN), "42501", `${role} ${table}`);
    }
  }
});

test("only known values are stored", async () => {
  const push = (token: string, platform: string) =>
    outcome(db, `insert into public.push_devices ("token", "captainId", "platform") values ('${token}', '${CAPTAIN}', '${platform}')`);
  assert.equal(await push("t1", "ios"), "ok");
  assert.equal(await push("t1", "ios"), "23505", "one phone, one captain");
  assert.equal(await push("t2", "windows"), "23514");

  const block = (email: string, by: string) =>
    outcome(db, `insert into public.conversation_blocks ("captainId", "guestEmail", "blockedBy") values ('${CAPTAIN}', '${email}', '${by}')`);
  assert.equal(await block("ayse@example.com", "CAPTAIN"), "ok");
  assert.equal(await block("ayse@example.com", "GUEST"), "ok", "both sides may block");
  assert.equal(await block("ayse@example.com", "CAPTAIN"), "23505");
  assert.equal(await block("Ayse@example.com", "CAPTAIN"), "23514", "addresses are kept in lower case");
  assert.equal(await block("veli@example.com", "ADMIN"), "23514");

  const report = (id: string, reason: string, status = "NEW") =>
    outcome(
      db,
      `insert into public.conversation_reports ("id", "conversationId", "captainId", "guestEmail", "guestName", "reportedBy", "reason", "messages", "status")
       values ('${id}', 'chat', '${CAPTAIN}', 'ayse@example.com', 'Ayşe', 'CAPTAIN', '${reason}', '[]', '${status}')`
    );
  assert.equal(await report("r1", "SPAM"), "ok");
  assert.equal(await report("r2", "BORING"), "23514");
  assert.equal(await report("r3", "SPAM", "LOST"), "23514");

  const identity = (provider: string) =>
    outcome(db, `insert into public.captain_identities ("profileId", "provider", "authUserId") values ('${CAPTAIN}', '${provider}', '${OTHER}')`);
  assert.equal(await identity("APPLE"), "ok");
  assert.equal(await identity("FACEBOOK"), "23514");
  assert.equal(
    await outcome(db, `insert into public.account_deletions ("profileId", "purgeAt", "appleStatus") values ('${CAPTAIN}', now(), 'MAYBE')`),
    "23514"
  );
});

test("a report outlives its conversation", async () => {
  await db.exec(`delete from public.guest_conversations where id = 'chat'`);
  const { rows } = await db.query<{ conversationId: string | null }>(`select "conversationId" from public.conversation_reports where id = 'r1'`);
  assert.deepEqual(rows, [{ conversationId: null }]);
});

// Builds the schema in an empty throwaway Postgres (with PostGIS) for the integration tests:
// Supabase's API roles, the tables of schema.prisma, then the hand-written security migrations.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost):\d+\//.test(url)) {
  console.error("Refusing to run: DATABASE_URL must point at a local throwaway database");
  process.exit(1);
}
const cwd = fileURLToPath(new URL("../../../packages/database", import.meta.url));
const prisma = (...args) =>
  execFileSync("node_modules/.bin/prisma", args, { cwd, encoding: "utf8", env: { ...process.env, DIRECT_URL: url } });
const execute = (file) => prisma("db", "execute", "--file", file, "--schema", "prisma/schema.prisma");
const dir = mkdtempSync(join(tmpdir(), "ahoy-integration-"));
const executeSql = (name, sql) => {
  writeFileSync(join(dir, name), sql);
  execute(join(dir, name));
};

executeSql(
  "roles.sql",
  `create extension if not exists postgis;
   do $$ begin
     if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
     if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
     if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
   end $$;
   alter default privileges in schema public grant all on tables to anon, authenticated;`
);
executeSql("schema.sql", prisma("migrate", "diff", "--from-empty", "--to-schema-datamodel", "prisma/schema.prisma", "--script"));
for (const migration of [
  "20261219120000_lock_down_data_api",
  "20261219120100_booking_overlap_guard",
  "20261222180000_security_constraints_indexes",
  "20261225090000_booking_flow",
  "20261227090000_review_visibility",
  "20261230090000_captain_app",
  "20270101090000_off_platform_reports",
]) {
  execute(`prisma/migrations/${migration}/migration.sql`);
}
console.log("integration database ready");

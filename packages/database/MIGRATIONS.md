# Schema changes: migrations only

Since 2026-12-19 the schema is changed with Prisma migrations, never with `prisma db push`
(the `db:push` scripts were removed: `db push` drops constraints it does not know about, such
as the booking overlap guard, and left 12 tables with no migration at all; security audit A-11).

## Day to day

```bash
# 1. edit prisma/schema.prisma
# 2. create the migration against a local database (never the hosted project)
pnpm --filter @ahoy/database db:migrate        # prisma migrate dev --name <what-changed>
# 3. commit prisma/migrations/<timestamp>_<name>/migration.sql with the schema change
```

Hand-written SQL (functions, triggers, RLS, PostGIS indexes) goes into the same migration
file. Write it idempotently (`if not exists`, `create or replace`, `drop ... if exists`), as the
2026-12 migrations do, so a half-applied environment can be repaired by re-running.

## Deploying

```bash
pnpm --filter @ahoy/database db:deploy         # prisma migrate deploy (DATABASE_URL of the target)
```

`migrate deploy` applies only the migrations missing from `_prisma_migrations`. No build or
Vercel step runs it; run it from a machine with the production `DATABASE_URL` before deploying
code that needs the change.

## One-time baseline of the hosted project (owner's step)

Production was built with `db push`, so `_prisma_migrations` is missing or incomplete there.
Before the first `migrate deploy`:

1. Check what Prisma already knows:
   ```sql
   select migration_name, finished_at from _prisma_migrations order by started_at;
   ```
   (no table = nothing recorded).
2. Mark every migration **up to and including `20261218090000_email_subscribers`** and the
   baseline `20261201000000_baseline_db_push_drift` as applied, without running them (their
   objects already exist):
   ```bash
   cd packages/database
   for m in $(ls prisma/migrations | grep -E '^2026(0[6-9]|1[0-2])' | grep -v '^20261219'); do
     DATABASE_URL="$PROD_DATABASE_URL" pnpm exec prisma migrate resolve --applied "$m"
   done
   ```
   `migrate resolve` only writes a row into `_prisma_migrations`; it changes no table.
3. Apply the three 2026-12-19 security migrations (Data API lock-down, booking overlap guard,
   storage bucket limits):
   ```bash
   DATABASE_URL="$PROD_DATABASE_URL" pnpm exec prisma migrate deploy
   ```
   Before this step read the headers of the three files under `prisma/migrations/20261219*`:
   the overlap guard only warns if APPROVED bookings already overlap, and the bucket limits
   assume the formats captains actually upload (HEIC photos, PDF scans).
4. Verify with the read-only query in `docs/security-audit-2026-12-19.md` §7 (every public table
   `rls_enabled = true`, no `anon_*` privileges; `storage.buckets` has `allowed_mime_types`).

Rollback of the lock-down: `prisma/security/001_lock_down_data_api.down.sql` (run by hand).

## Deploy order matters

Code that reads new columns must not reach production before the migration that adds them.
`20261219130000_suspension_sessions_ratelimit` adds `profiles.suspendedAt`,
`admin_users.sessionsRevokedAt` and `rate_limit_counters`; the API selects the first two on
every captain/admin request, so run `migrate deploy` **before** the commit that ships them is
deployed (rate limits alone would only degrade: on a missing table the limiter logs and lets
requests through).

## Known diff noise

`prisma migrate dev` / `migrate diff` will propose `DROP INDEX "destinations_area_gix"`: the GiST
index on the PostGIS `destinations.area` column cannot be declared in schema.prisma (`Unsupported`
type). Keep the index; never accept that drop. Everything else replays to zero drift
(verified 2026-12-19 by applying every migration in order to PGlite + PostGIS and diffing
against schema.prisma).

## Local databases

The tests use PGlite (`test/supabase-sandbox.ts`) and never need a server. For a local Postgres,
`prisma migrate dev` replays every migration; the data-only migration
`20260626160000_location_coordinates` expects the seed's feature groups, so seed first
(`pnpm --filter @ahoy/database db:seed`) when it fails on a fresh database.

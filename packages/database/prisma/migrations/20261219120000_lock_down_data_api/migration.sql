-- =====================================================================
-- Lock down the Supabase Data API (PostgREST) for schema public.
-- Formerly prisma/security/001_lock_down_data_api.sql (2026-11-11), now a
-- migration so every environment gets it (security audit 2026-12-19, A-02/A-11).
--
-- WHY
--   The apps never read tables through PostgREST: there is no supabase.from()
--   or .rpc() anywhere; every read and write goes through the Fastify API,
--   which connects with Prisma as the table owner. Supabase nevertheless gives
--   the anon and authenticated roles full privileges on new tables in public,
--   and the anon key ships in the web and captain bundles.
--
-- WHAT
--   1. Revoke every table, sequence and function privilege of anon/authenticated in public.
--   2. Stop future tables from inheriting those privileges.
--   3. Enable RLS on every table as a second, deny-all layer (no policies).
--   4. Drop the auth.uid()-based policies and the SECURITY DEFINER is_admin()
--      helper from the old supabase-policies.sql.
--
-- SAFE FOR THE APP
--   Prisma connects as postgres, the owner of these tables. Owners bypass RLS
--   unless it is FORCED, and this script does not force it.
--
-- Idempotent. Rollback: prisma/security/001_lock_down_data_api.down.sql.
-- On databases without the Supabase roles (local Postgres, PGlite) the
-- privilege steps are skipped; RLS is still enabled.
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all tables    in schema public from anon, authenticated;
    revoke all on all sequences in schema public from anon, authenticated;
    revoke all on all functions in schema public from anon, authenticated;
    execute format('alter default privileges for role %I in schema public revoke all on tables    from anon, authenticated', current_user);
    execute format('alter default privileges for role %I in schema public revoke all on sequences from anon, authenticated', current_user);
    execute format('alter default privileges for role %I in schema public revoke all on functions from anon, authenticated', current_user);
  else
    raise notice 'anon/authenticated roles not present: privilege revokes skipped';
  end if;
end $$;

do $$
declare t record;
begin
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
  loop
    execute format('alter table public.%I enable row level security', t.relname);
  end loop;
end $$;

-- Policies created by the old supabase-policies.sql (writes for any auth.uid(), public read of boats).
drop policy if exists profiles_self on public.profiles;
drop policy if exists boats_owner_all on public.boats;
drop policy if exists boats_public_read on public.boats;
do $$
declare t text;
begin
  foreach t in array array[
    'boat_listing_models', 'boat_feature_values', 'boat_amenities',
    'boat_photos', 'boat_pricing', 'boat_seasonal_prices', 'boat_extras', 'boat_documents'
  ]
  loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('drop policy if exists %I on public.%I', t || '_owner_all', t);
    end if;
  end loop;
end $$;
drop function if exists public.is_admin();

-- =====================================================================
-- Daily counters of each listing: seen in a list, opened, viewed, saved.
-- One row per listing, day, event and place on the site, with a total.
-- Nothing about the visitor (no account, address, device or cookie) is
-- stored, so the table holds no personal data.
-- Adds one table; nothing existing changes.
--
-- Like every table, it is closed to the Supabase Data API: RLS on, no
-- policies, no anon/authenticated privileges.
--
-- Idempotent: safe to re-run.
-- =====================================================================

create table if not exists public.listing_daily_stats (
  "boatId"  text not null,
  "day"     date not null,
  "event"   text not null,
  "surface" text not null,
  "count"   integer not null default 0,
  constraint "listing_daily_stats_pkey" primary key ("boatId", "day", "event", "surface")
);

create index if not exists "listing_daily_stats_day_idx" on public.listing_daily_stats ("day");

do $$ begin
  alter table public.listing_daily_stats add constraint "listing_daily_stats_boatId_fkey"
    foreign key ("boatId") references public.boats ("id") on delete cascade on update cascade;
exception when duplicate_object then null; end $$;

alter table public.listing_daily_stats enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.listing_daily_stats from anon, authenticated;
  end if;
end $$;

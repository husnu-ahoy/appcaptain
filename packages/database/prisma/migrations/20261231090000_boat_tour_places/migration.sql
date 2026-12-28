-- =====================================================================
-- "Places to see around the departure point" on the boat page: one short
-- sentence per boat, written once by Claude from our own list of places.
-- Adds one table; nothing existing changes. A boat without a row shows a
-- plain list of the nearest places instead.
--
-- Like every table, it is closed to the Supabase Data API: RLS on, no
-- policies, no anon/authenticated privileges.
--
-- Idempotent: safe to re-run.
-- =====================================================================

create table if not exists public.boat_tour_places (
  "boatId"       text not null,
  "source"       text not null,
  "tr"           text not null,
  "en"           text not null,
  "inputTokens"  integer not null default 0,
  "outputTokens" integer not null default 0,
  "createdAt"    timestamp(3) not null default current_timestamp,
  "updatedAt"    timestamp(3) not null,
  constraint "boat_tour_places_pkey" primary key ("boatId")
);

do $$ begin
  alter table public.boat_tour_places add constraint "boat_tour_places_boatId_fkey"
    foreign key ("boatId") references public.boats ("id") on delete cascade on update cascade;
exception when duplicate_object then null; end $$;

alter table public.boat_tour_places enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.boat_tour_places from anon, authenticated;
  end if;
end $$;

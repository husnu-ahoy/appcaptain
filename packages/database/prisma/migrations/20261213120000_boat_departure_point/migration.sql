-- =====================================================================
-- Boat departure points for map, distance and region search (PostGIS).
--
-- WHAT
--   1. PostGIS in the "extensions" schema (Supabase's default for extensions).
--   2. boats."departurePoint": geometry(Point, 4326), never written by the app.
--      - The location step saves latitude/longitude as feature values
--        (boat_feature_values, the single source of truth). A trigger
--        mirrors them into boats.latitude/longitude.
--      - A second trigger derives "departurePoint" from those columns.
--      - Every writer (captain wizard, admin wizard, draft autosave, a future
--        supplier import such as MMK) therefore keeps the point in sync.
--   3. Backfill of existing boats from their feature values.
--   4. GiST indexes on ACTIVE boats:
--      - on the point, for map-area (bounding box) and region (polygon) search;
--      - on its geography cast, for distance search in metres.
--   5. Feature definition "google_place_id": the Google Places id of the
--      departure marina when the captain picked one from Google.
--      - Google's terms allow storing place ids indefinitely.
--      - The coordinates we keep are the pin the captain confirmed on the map.
--      - It has no onboarding field definition, so it is never a required field.
--
-- HOW TO RUN
--   Once, in the Supabase SQL editor, BEFORE deploying the code that uses it.
--   Idempotent: safe to run again.
-- =====================================================================

create schema if not exists extensions;

do $$
declare
  installed_in text;
begin
  select n.nspname into installed_in
    from pg_extension e join pg_namespace n on n.oid = e.extnamespace
   where e.extname = 'postgis';
  if installed_in is not null and installed_in <> 'extensions' then
    raise exception 'PostGIS is installed in schema "%", this migration expects "extensions" (Supabase default)', installed_in;
  end if;
end $$;

create extension if not exists postgis with schema extensions;

alter table public.boats add column if not exists "departurePoint" extensions.geometry(Point, 4326);

-- boats.latitude/longitude -> boats."departurePoint"
create or replace function public.boats_set_departure_point() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.latitude is not null and new.longitude is not null
     and new.latitude between -90 and 90 and new.longitude between -180 and 180 then
    new."departurePoint" := extensions.st_setsrid(extensions.st_makepoint(new.longitude, new.latitude), 4326);
  else
    new."departurePoint" := null;
  end if;
  return new;
end;
$$;

drop trigger if exists boats_set_departure_point on public.boats;
create trigger boats_set_departure_point
  before insert or update of latitude, longitude on public.boats
  for each row execute function public.boats_set_departure_point();

-- A feature value as a coordinate: a plain decimal number within +/- limit, else null.
create or replace function public.parse_coordinate(raw text, max_abs double precision) returns double precision
language sql
immutable
set search_path = ''
as $$
  select case
    when raw ~ '^\s*[-+]?([0-9]+(\.[0-9]*)?|\.[0-9]+)\s*$'
         and abs(trim(raw)::double precision) <= max_abs
      then trim(raw)::double precision
  end;
$$;

-- boat_feature_values (latitude/longitude) -> boats.latitude/longitude
create or replace function public.boat_feature_values_sync_coordinates() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target text;
  lat double precision;
  lng double precision;
begin
  if tg_op = 'DELETE' then
    if old."featureKey" not in ('latitude', 'longitude') then
      return null;
    end if;
    target := old."boatId";
  else
    if new."featureKey" not in ('latitude', 'longitude')
       and (tg_op = 'INSERT' or old."featureKey" not in ('latitude', 'longitude')) then
      return null;
    end if;
    target := new."boatId";
  end if;

  select public.parse_coordinate(max(v.value) filter (where v."featureKey" = 'latitude'), 90),
         public.parse_coordinate(max(v.value) filter (where v."featureKey" = 'longitude'), 180)
    into lat, lng
    from public.boat_feature_values v
   where v."boatId" = target and v."featureKey" in ('latitude', 'longitude');

  update public.boats b
     set latitude = lat, longitude = lng
   where b.id = target
     and (b.latitude is distinct from lat or b.longitude is distinct from lng);
  return null;
end;
$$;

drop trigger if exists boat_feature_values_sync_coordinates on public.boat_feature_values;
create trigger boat_feature_values_sync_coordinates
  after insert or update or delete on public.boat_feature_values
  for each row execute function public.boat_feature_values_sync_coordinates();

-- Backfill: coordinates the captains already saved (feature values) -> columns -> point.
update public.boats b
   set latitude = c.lat, longitude = c.lng
  from (
    select v."boatId",
           public.parse_coordinate(max(v.value) filter (where v."featureKey" = 'latitude'), 90) as lat,
           public.parse_coordinate(max(v.value) filter (where v."featureKey" = 'longitude'), 180) as lng
      from public.boat_feature_values v
     where v."featureKey" in ('latitude', 'longitude')
     group by v."boatId"
  ) c
 where b.id = c."boatId"
   and (b.latitude is distinct from c.lat or b.longitude is distinct from c.lng);

-- Rows whose columns were already set without a feature-value change above.
update public.boats
   set latitude = latitude
 where "departurePoint" is null and latitude is not null and longitude is not null;

-- Partial: searches only ever look at listed (ACTIVE) boats, so one index answers
-- "active and in this area" and stays small.
create index if not exists boats_departure_point_gix
  on public.boats using gist ("departurePoint") where status = 'ACTIVE';
create index if not exists boats_departure_point_geog_gix
  on public.boats using gist ((("departurePoint")::extensions.geography)) where status = 'ACTIVE';

insert into public.feature_definitions ("id", "key", "label", "groupKey", "sortOrder")
values ('feat_google_place_id', 'google_place_id', 'Google place ID', 'boat_identity_and_specifications', 903)
on conflict ("key") do update set
  "label" = excluded."label",
  "groupKey" = excluded."groupKey",
  "sortOrder" = excluded."sortOrder";

-- Same lockdown as security/001: nothing here is callable through the Data API.
revoke all on function public.boats_set_departure_point() from public, anon, authenticated;
revoke all on function public.boat_feature_values_sync_coordinates() from public, anon, authenticated;
revoke all on function public.parse_coordinate(text, double precision) from public, anon, authenticated;

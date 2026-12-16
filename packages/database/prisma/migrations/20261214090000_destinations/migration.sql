-- =====================================================================
-- Destinations: places customers look for ("Bodrum", "Bebek"), managed in the
-- admin panel, each with its own page at /tekne-kiralama/{slug}.
--
-- WHAT
--   1. Table destinations.
--      - Content per language lives in "content" (jsonb: { tr: {...}, en: {...} }).
--      - A parent makes a hierarchy (İstanbul > Bebek).
--      - "area" is a PostGIS MultiPolygon. A trigger derives it from a polygon
--        an admin drew ("areaGeojson") or from a centre and radius.
--      - The same SQL function computes the admin panel's live preview, so the
--        preview and the saved area always agree.
--   2. Boats are never assigned by hand. A boat belongs to every destination
--      whose area contains its departure point (boats."departurePoint", from
--      migration 20261213120000), so one boat may belong to several
--      overlapping destinations.
--   3. Starter destinations from today's homepage lists, as DRAFT.
--      - Their centres and radii are approximate.
--      - An admin checks each area on the map, then publishes it.
--      - Until one is published, the homepage keeps its current list.
--      - One order ("sortOrder") serves the admin list and the homepage.
--   4. The same lockdown as security/001: RLS on and no Data API access. Only
--      the API (the table owner) reads or writes.
--
-- REQUIRES 20261213120000_boat_departure_point (PostGIS).
-- HOW TO RUN: once, in the Supabase SQL editor, before deploying the code that
-- uses it. Idempotent.
-- =====================================================================

do $$ begin
  create type public."DestinationKind" as enum ('REGION', 'PROVINCE', 'DISTRICT', 'NEIGHBORHOOD', 'MARINA');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public."DestinationStatus" as enum ('DRAFT', 'PUBLISHED');
exception when duplicate_object then null; end $$;

create table if not exists public.destinations (
  "id"             text not null primary key,
  "slug"           text not null,
  "parentId"       text references public.destinations ("id") on delete set null on update cascade,
  "kind"           public."DestinationKind" not null default 'DISTRICT',
  "status"         public."DestinationStatus" not null default 'DRAFT',
  "sortOrder"      integer not null default 0,
  "showOnHomepage" boolean not null default false,
  "googlePlaceId"  text,
  "centerLat"      double precision not null,
  "centerLng"      double precision not null,
  "radiusKm"       double precision,
  "areaGeojson"    jsonb,
  "area"           extensions.geometry(MultiPolygon, 4326),
  "coverImageUrl"  text,
  "coverImagePath" text,
  "content"        jsonb not null default '{}',
  "publishedAt"    timestamp(3),
  "createdAt"      timestamp(3) not null default current_timestamp,
  "updatedAt"      timestamp(3) not null,
  "updatedById"    text
);

create unique index if not exists "destinations_slug_key" on public.destinations ("slug");
create index if not exists "destinations_status_sortOrder_idx" on public.destinations ("status", "sortOrder");
create index if not exists "destinations_parentId_idx" on public.destinations ("parentId");
create index if not exists "destinations_area_gix" on public.destinations using gist ("area");

do $$ begin
  alter table public.destinations add constraint destinations_slug_format
    check ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length("slug") <= 80);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.destinations add constraint destinations_center_range
    check ("centerLat" between -90 and 90 and "centerLng" between -180 and 180);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.destinations add constraint destinations_radius_range
    check ("radiusKm" is null or ("radiusKm" > 0 and "radiusKm" <= 300));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.destinations add constraint destinations_not_own_parent
    check ("parentId" is null or "parentId" <> "id");
exception when duplicate_object then null; end $$;

-- The area of a destination: a drawn polygon if there is one, else a circle.
-- Used by the trigger below and by the admin panel's live preview.
create or replace function public.destination_area(
  area_geojson jsonb,
  center_lat double precision,
  center_lng double precision,
  radius_km double precision
) returns extensions.geometry
language plpgsql
immutable
set search_path = ''
as $$
declare
  shape extensions.geometry;
begin
  if area_geojson is not null then
    shape := extensions.st_collectionextract(
      extensions.st_makevalid(extensions.st_setsrid(extensions.st_geomfromgeojson(area_geojson::text), 4326)), 3);
  elsif radius_km is not null then
    shape := extensions.st_buffer(
      extensions.st_setsrid(extensions.st_makepoint(center_lng, center_lat), 4326)::extensions.geography,
      radius_km * 1000, 'quad_segs=16')::extensions.geometry;
  else
    return null;
  end if;
  if shape is null or extensions.st_isempty(shape) then
    return null;
  end if;
  return extensions.st_multi(shape);
end;
$$;

create or replace function public.destinations_set_area() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new."area" := public.destination_area(new."areaGeojson", new."centerLat", new."centerLng", new."radiusKm");
  if new."area" is null then
    raise exception 'A destination needs an area: a drawn polygon or a radius' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists destinations_set_area on public.destinations;
create trigger destinations_set_area
  before insert or update of "areaGeojson", "centerLat", "centerLng", "radiusKm" on public.destinations
  for each row execute function public.destinations_set_area();

alter table public.destinations enable row level security;
revoke all on public.destinations from anon, authenticated;
revoke all on function public.destination_area(jsonb, double precision, double precision, double precision) from public, anon, authenticated;
revoke all on function public.destinations_set_area() from public, anon, authenticated;

-- Starter destinations (DRAFT). Approximate centres; an admin reviews before publishing.
insert into public.destinations
  ("id", "slug", "parentId", "kind", "status", "sortOrder", "showOnHomepage",
   "centerLat", "centerLng", "radiusKm", "content", "updatedAt")
values
  ('dest_gocek',    'gocek',    null, 'DISTRICT', 'DRAFT', 10, true, 36.7535, 28.9400,  9, '{"tr":{"name":"Göcek","subtitle":"Muğla"}}', now()),
  ('dest_bodrum',   'bodrum',   null, 'DISTRICT', 'DRAFT', 20, true, 37.0350, 27.4000, 20, '{"tr":{"name":"Bodrum","subtitle":"Muğla"}}', now()),
  ('dest_marmaris', 'marmaris', null, 'DISTRICT', 'DRAFT', 30, true, 36.8530, 28.2700, 12, '{"tr":{"name":"Marmaris","subtitle":"Muğla"}}', now()),
  ('dest_fethiye',  'fethiye',  null, 'DISTRICT', 'DRAFT', 40, true, 36.6230, 29.1100, 12, '{"tr":{"name":"Fethiye","subtitle":"Muğla"}}', now()),
  ('dest_kas',      'kas',      null, 'DISTRICT', 'DRAFT', 50, true, 36.2010, 29.6390, 10, '{"tr":{"name":"Kaş","subtitle":"Antalya"}}', now()),
  ('dest_kemer',    'kemer',    null, 'DISTRICT', 'DRAFT', 60, true, 36.5990, 30.5600, 10, '{"tr":{"name":"Kemer","subtitle":"Antalya"}}', now()),
  ('dest_cesme',    'cesme',    null, 'DISTRICT', 'DRAFT', 70, true, 38.3240, 26.3030, 12, '{"tr":{"name":"Çeşme","subtitle":"İzmir"}}', now()),
  ('dest_datca',    'datca',    null, 'DISTRICT', 'DRAFT', 80, true, 36.7290, 27.6880, 12, '{"tr":{"name":"Datça","subtitle":"Muğla"}}', now()),
  ('dest_istanbul', 'istanbul', null, 'PROVINCE', 'DRAFT', 90, false, 41.0450, 29.0200, 30, '{"tr":{"name":"İstanbul","subtitle":"Boğaz ve Adalar"}}', now())
on conflict ("slug") do nothing;

insert into public.destinations
  ("id", "slug", "parentId", "kind", "status", "sortOrder", "showOnHomepage",
   "centerLat", "centerLng", "radiusKm", "content", "updatedAt")
values
  ('dest_bebek',      'bebek',      'dest_istanbul', 'NEIGHBORHOOD', 'DRAFT', 100, false, 41.0770, 29.0435, 0.8,
   '{"tr":{"name":"Bebek","subtitle":"Beşiktaş, İstanbul"}}', now()),
  ('dest_arnavutkoy', 'arnavutkoy', 'dest_istanbul', 'NEIGHBORHOOD', 'DRAFT', 110, false, 41.0670, 29.0430, 0.6,
   '{"tr":{"name":"Arnavutköy","subtitle":"Beşiktaş, İstanbul (Boğaz)"}}', now())
on conflict ("slug") do nothing;

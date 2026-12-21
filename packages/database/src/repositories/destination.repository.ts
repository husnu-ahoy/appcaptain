import { Prisma } from "../../generated/client/index.js";
import { prisma } from "../client.js";
import type { GeoBox } from "./geo.repository.js";

/**
 * PostGIS reads for destinations (migration 20261214090000_destinations).
 * Plain CRUD goes through Prisma; these need the geometry column, which Prisma
 * cannot read. Built as pure SQL so tests run them against PGlite + PostGIS.
 */

/** A destination's area before it is saved: a drawn polygon, or a centre and radius. */
export interface DestinationAreaInput {
  centerLat: number;
  centerLng: number;
  radiusKm?: number | null;
  /** GeoJSON Polygon or MultiPolygon in WGS84 (longitude, latitude). */
  areaGeojson?: unknown;
}

export interface AreaShape {
  bbox: GeoBox;
  /** Simplified outline for drawing on a map (GeoJSON MultiPolygon). */
  geojson: unknown;
}

export interface AreaPreview extends AreaShape {
  boatCount: number;
  /** Up to `sample` boats, for markers in the admin editor. */
  boats: Array<{ id: string; title: string | null; lat: number; lng: number; status: string }>;
}

/** Same SQL function as the save trigger, so the preview and the saved area always agree. */
function areaExpr(input: DestinationAreaInput): Prisma.Sql {
  const geojson = input.areaGeojson == null ? null : JSON.stringify(input.areaGeojson);
  return Prisma.sql`public.destination_area(${geojson}::jsonb, ${input.centerLat}::double precision,
    ${input.centerLng}::double precision, ${input.radiusKm ?? null}::double precision)`;
}

const shapeColumns = (g: Prisma.Sql) => Prisma.sql`
  extensions.st_xmin(${g}) as west, extensions.st_ymin(${g}) as south,
  extensions.st_xmax(${g}) as east, extensions.st_ymax(${g}) as north,
  extensions.st_asgeojson(extensions.st_multi(extensions.st_simplifypreservetopology(${g}, 0.0002)), 6)::json as geojson`;

/** Count and sample of ACTIVE boats in an unsaved area, with its outline. Null when the area is invalid. */
export function buildAreaPreviewQuery(input: DestinationAreaInput, sample = 50): Prisma.Sql {
  return Prisma.sql`
    with a as (select ${areaExpr(input)} as g)
    select ${shapeColumns(Prisma.sql`a.g`)},
      (select count(*)::int from public.boats b
        where b.status = 'ACTIVE' and b."departurePoint" is not null
          and coalesce(b."structuredRules"->>'sample_listing', '') <> 'true'
          and extensions.st_intersects(a.g, b."departurePoint")) as boat_count,
      (select coalesce(json_agg(s), '[]'::json) from (
         select b.id, b.title, b.latitude as lat, b.longitude as lng, b.status::text as status
           from public.boats b
          where b."departurePoint" is not null and extensions.st_intersects(a.g, b."departurePoint")
          order by (b.status = 'ACTIVE') desc, b."updatedAt" desc
          limit ${Math.max(0, Math.min(sample, 200))}::integer) s) as boats
    from a
    where a.g is not null`;
}

/**
 * ACTIVE boats per destination (left join: destinations without boats count 0). Sample
 * listings (structuredRules.sample_listing) are not real boats and are never counted.
 */
export function buildBoatCountsQuery(destinationIds: string[]): Prisma.Sql {
  return Prisma.sql`
    select d.id, count(b.id)::int as boats
      from public.destinations d
      left join public.boats b
        on b.status = 'ACTIVE' and b."departurePoint" is not null
       and coalesce(b."structuredRules"->>'sample_listing', '') <> 'true'
       and extensions.st_intersects(d."area", b."departurePoint")
     where d.id in (${Prisma.join(destinationIds)})
     group by d.id`;
}

/**
 * The published destinations whose area contains a boat's departure point, the most
 * specific first (marina, neighbourhood, district, province, region): the listing page
 * links to them ("Bebek", then "İstanbul"). Boats without a confirmed point match nothing.
 */
export function buildBoatDestinationsQuery(boatId: string): Prisma.Sql {
  return Prisma.sql`
    select d.id, d.slug, d.kind::text as kind, d.content, p.slug as parent_slug, p.content as parent_content
      from public.boats b
      join public.destinations d
        on d.status = 'PUBLISHED' and d."area" is not null and extensions.st_intersects(d."area", b."departurePoint")
      left join public.destinations p on p.id = d."parentId" and p.status = 'PUBLISHED'
     where b.id = ${boatId} and b."departurePoint" is not null
     order by case d.kind::text when 'MARINA' then 0 when 'NEIGHBORHOOD' then 1 when 'DISTRICT' then 2 when 'PROVINCE' then 3 else 4 end,
              d."sortOrder" asc, d.slug asc`;
}

export interface BoatDestinationRow {
  id: string;
  slug: string;
  kind: string;
  content: unknown;
  parent_slug: string | null;
  parent_content: unknown;
}

/** Bounding box and simplified outline of a saved destination. */
export function buildDestinationShapeQuery(destinationId: string): Prisma.Sql {
  return Prisma.sql`
    select ${shapeColumns(Prisma.sql`d."area"`)}
      from public.destinations d
     where d.id = ${destinationId} and d."area" is not null`;
}

type ShapeRow = { west: number; south: number; east: number; north: number; geojson: unknown };

const toShape = (r: ShapeRow): AreaShape => ({
  bbox: { west: Number(r.west), south: Number(r.south), east: Number(r.east), north: Number(r.north) },
  geojson: r.geojson,
});

export const destinationGeoRepository = {
  async previewArea(input: DestinationAreaInput, sample?: number): Promise<AreaPreview | null> {
    const rows = await prisma.$queryRaw<Array<ShapeRow & { boat_count: number; boats: AreaPreview["boats"] }>>(
      buildAreaPreviewQuery(input, sample)
    );
    const r = rows[0];
    if (!r) return null;
    return { ...toShape(r), boatCount: Number(r.boat_count), boats: r.boats ?? [] };
  },

  async boatCounts(destinationIds: string[]): Promise<Map<string, number>> {
    if (destinationIds.length === 0) return new Map();
    const rows = await prisma.$queryRaw<Array<{ id: string; boats: number }>>(buildBoatCountsQuery(destinationIds));
    return new Map(rows.map((r) => [r.id, Number(r.boats)]));
  },

  async forBoat(boatId: string): Promise<BoatDestinationRow[]> {
    return prisma.$queryRaw<BoatDestinationRow[]>(buildBoatDestinationsQuery(boatId));
  },

  async shape(destinationId: string): Promise<AreaShape | null> {
    const rows = await prisma.$queryRaw<ShapeRow[]>(buildDestinationShapeQuery(destinationId));
    return rows[0] ? toShape(rows[0]) : null;
  },
};

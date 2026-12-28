import { Prisma } from "../../generated/client/index.js";
import { prisma } from "../client.js";

/**
 * Geographic boat search on boats."departurePoint" (PostGIS, kept in sync by
 * triggers from the location step's feature values; see migration
 * 20261213120000_boat_departure_point). Every source of boats (direct listings
 * today, supplier inventory such as MMK later) lives in the same boats table, so
 * one query serves them all.
 *
 * The SQL is built by pure functions so tests can run exactly these statements
 * against PGlite + PostGIS. Function names are schema-qualified ("extensions",
 * where Supabase installs PostGIS), so the queries do not depend on search_path.
 */

/** A rectangle on the map in degrees: west/east are longitudes, south/north latitudes. */
export interface GeoBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export type GeoFilter =
  /** Boats inside the visible map area ("Bu alanda ara"). */
  | { kind: "box"; box: GeoBox }
  /** Boats within `radiusKm` of a point, nearest first. */
  | { kind: "near"; lat: number; lng: number; radiusKm: number }
  /** Boats that belong to a destination (admin-defined area; see boatInDestination). */
  | { kind: "destination"; destinationId: string };

export interface GeoBoatMatch {
  id: string;
  latitude: number;
  longitude: number;
  /** Only for "near": straight-line distance from the searched point. */
  distanceKm: number | null;
}

export const GEO_LIMITS = {
  /** Upper bound on rows returned by one geographic query. */
  maxResults: 1000,
  defaultResults: 500,
  maxRadiusKm: 300,
} as const;

export class GeoFilterError extends Error {}

const finite = (n: number) => typeof n === "number" && Number.isFinite(n);
const isLat = (n: number) => finite(n) && n >= -90 && n <= 90;
const isLng = (n: number) => finite(n) && n >= -180 && n <= 180;

/** Rejects input the SQL should never see (NaN, out-of-range, inverted or antimeridian boxes). */
export function assertValidGeoFilter(filter: GeoFilter): void {
  if (filter.kind === "destination") {
    if (typeof filter.destinationId !== "string" || !filter.destinationId) throw new GeoFilterError("Destination id is required");
    return;
  }
  if (filter.kind === "box") {
    const { west, south, east, north } = filter.box;
    if (![west, east].every(isLng) || ![south, north].every(isLat)) {
      throw new GeoFilterError("Map area is outside valid coordinates");
    }
    if (south >= north || west >= east) {
      throw new GeoFilterError("Map area must have south < north and west < east");
    }
    return;
  }
  if (!isLat(filter.lat) || !isLng(filter.lng)) {
    throw new GeoFilterError("Point is outside valid coordinates");
  }
  if (!finite(filter.radiusKm) || filter.radiusKm <= 0 || filter.radiusKm > GEO_LIMITS.maxRadiusKm) {
    throw new GeoFilterError(`Radius must be between 0 and ${GEO_LIMITS.maxRadiusKm} km`);
  }
}

/** A pin this far outside a harbour's or a neighbourhood's area may still belong to it. */
const NEAR_AREA_METRES = 500;

/**
 * Whether boat `b` belongs to destination `d` (aliases of the surrounding query). In its
 * area; or, for a harbour or a neighbourhood, just outside it and closer to it than to any
 * other one (drafts too: their boats are not lent to a neighbour). Those areas are small
 * circles, while the pin is where the captain put it: without the second rule a boat a few
 * steps outside would belong to no page.
 */
export function boatInDestination(): Prisma.Sql {
  const small = (alias: Prisma.Sql) => Prisma.sql`${alias}.kind in ('MARINA', 'NEIGHBORHOOD')`;
  const metres = (alias: Prisma.Sql) =>
    Prisma.sql`extensions.st_distance(${alias}."area"::extensions.geography, b."departurePoint"::extensions.geography)`;
  const d = Prisma.sql`d`;
  const o = Prisma.sql`o`;
  // The box a little around the area (0.01° is over 800 m here) lets the boats' GiST index do the first pick.
  return Prisma.sql`(
    b."departurePoint" operator(extensions.&&) extensions.st_expand(d."area", 0.01)
    and (extensions.st_intersects(d."area", b."departurePoint")
    or (${small(d)} and ${metres(d)} <= ${NEAR_AREA_METRES}::double precision
        and not exists (
          select 1 from public.destinations o
           where o.id <> d.id and ${small(o)} and o."area" is not null
             and ${metres(o)} < ${metres(d)})))
  )`;
}

const clampLimit = (limit: number | undefined) =>
  Math.max(1, Math.min(Math.trunc(limit ?? GEO_LIMITS.defaultResults), GEO_LIMITS.maxResults));

/** ACTIVE boats whose departure point matches `filter` (validate first with assertValidGeoFilter). */
export function buildActiveBoatGeoQuery(filter: GeoFilter, limit?: number): Prisma.Sql {
  const point = Prisma.sql`b."departurePoint"`;
  let where: Prisma.Sql;
  let distanceKm: Prisma.Sql = Prisma.sql`null::double precision`;
  let order: Prisma.Sql = Prisma.sql`b."createdAt" desc, b.id`;
  let from: Prisma.Sql = Prisma.sql`public.boats b`;

  if (filter.kind === "destination") {
    from = Prisma.sql`public.destinations d join public.boats b on ${boatInDestination()}`;
    where = Prisma.sql`d.id = ${filter.destinationId}`;
  } else if (filter.kind === "box") {
    const { west, south, east, north } = filter.box;
    where = Prisma.sql`extensions.st_intersects(${point}, extensions.st_makeenvelope(
      ${west}::double precision, ${south}::double precision,
      ${east}::double precision, ${north}::double precision, 4326))`;
  } else {
    const origin = Prisma.sql`extensions.st_setsrid(extensions.st_makepoint(
      ${filter.lng}::double precision, ${filter.lat}::double precision), 4326)::extensions.geography`;
    where = Prisma.sql`extensions.st_dwithin((${point})::extensions.geography, ${origin}, ${filter.radiusKm * 1000}::double precision)`;
    distanceKm = Prisma.sql`extensions.st_distance((${point})::extensions.geography, ${origin}) / 1000.0`;
    order = Prisma.sql`distance_km asc, b.id`;
  }

  return Prisma.sql`
    select b.id, b.latitude, b.longitude, ${distanceKm} as distance_km
      from ${from}
     where b.status = 'ACTIVE'
       and b."departurePoint" is not null
       and ${where}
     order by ${order}
     limit ${clampLimit(limit)}::integer`;
}

type GeoRow = { id: string; latitude: number; longitude: number; distance_km: number | null };

export const geoRepository = {
  /** ACTIVE boats in a map area or around a point. Throws GeoFilterError on invalid input. */
  async findActiveBoats(filter: GeoFilter, limit?: number): Promise<GeoBoatMatch[]> {
    assertValidGeoFilter(filter);
    const rows = await prisma.$queryRaw<GeoRow[]>(buildActiveBoatGeoQuery(filter, limit));
    return rows.map((r) => ({
      id: r.id,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      distanceKm: r.distance_km == null ? null : Number(r.distance_km),
    }));
  },
};

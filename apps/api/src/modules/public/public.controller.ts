import type { FastifyInstance } from "fastify";
import { assertValidGeoFilter, GeoFilterError, type GeoFilter } from "@ahoy/database";
import { HttpError } from "../../lib/errors.js";
import * as service from "./services/public.service.js";
import * as destinationService from "../destinations/destination.service.js";

const DEFAULT_RADIUS_KM = 25;

const invalidGeo = (message: string) => new HttpError(400, message, "INVALID_GEO_FILTER");

/**
 * Map search parameters:
 * - bbox=west,south,east,north: the visible map area ("Bu alanda ara");
 * - near=lat,lng with optional radiusKm (default 25): around a searched place, nearest first.
 */
export function parseGeoQuery(q: { bbox?: string; near?: string; radiusKm?: string }): GeoFilter | undefined {
  if (q.bbox !== undefined && q.near !== undefined) throw invalidGeo("Use either bbox or near, not both");
  const numbers = (raw: string, count: number, what: string) => {
    const parts = raw.split(",").map((p) => p.trim());
    if (parts.length !== count || parts.some((p) => p === "")) throw invalidGeo(`${what} needs ${count} comma-separated numbers`);
    return parts.map(Number);
  };
  let filter: GeoFilter | undefined;
  if (q.bbox !== undefined) {
    const [west, south, east, north] = numbers(q.bbox, 4, "bbox") as [number, number, number, number];
    filter = { kind: "box", box: { west, south, east, north } };
  } else if (q.near !== undefined) {
    const [lat, lng] = numbers(q.near, 2, "near") as [number, number];
    const radiusKm = q.radiusKm === undefined || q.radiusKm === "" ? DEFAULT_RADIUS_KM : Number(q.radiusKm);
    filter = { kind: "near", lat, lng, radiusKm };
  }
  if (!filter) return undefined;
  try {
    assertValidGeoFilter(filter);
  } catch (err) {
    if (err instanceof GeoFilterError) throw invalidGeo(err.message);
    throw err;
  }
  return filter;
}

/**
 * Public (unauthenticated) marketplace endpoints — consumed by apps/web.
 * No auth hooks here on purpose: this plugin must be reachable without any
 * Authorization header or cookie. Only ACTIVE boats/experiences are exposed.
 */
export async function publicRoutes(app: FastifyInstance) {
  app.get("/boats", async (req) => {
    const q = req.query as {
      city?: string;
      boatType?: string;
      listingModel?: string;
      limit?: string;
      offset?: string;
      bbox?: string;
      near?: string;
      radiusKm?: string;
      /** A destination's boats (by its area); `preview` lets a draft's preview link list them too. */
      destination?: string;
      preview?: string;
    };
    let geo = parseGeoQuery(q);
    if (q.destination !== undefined) {
      if (geo) throw invalidGeo("Use either destination, bbox or near");
      geo = { kind: "destination", destinationId: await destinationService.resolveForBoats(q.destination, q.preview) };
    }
    return service.listPublicBoats({
      city: q.city,
      boatType: q.boatType,
      listingModel: q.listingModel,
      limit: q.limit !== undefined ? Number(q.limit) : undefined,
      offset: q.offset !== undefined ? Number(q.offset) : undefined,
      geo,
    });
  });

  /** Published destinations in the admin's order; `?homepage=1` for the homepage lists. */
  app.get("/destinations", async (req) => {
    const q = req.query as { homepage?: string };
    return destinationService.listPublished({ homepage: q.homepage === "1" });
  });

  app.get("/destinations/:slug", async (req) => {
    const { slug } = req.params as { slug: string };
    const { preview } = req.query as { preview?: string };
    return destinationService.getPublic(slug, preview);
  });

  /** What the web's sitemap.xml lists from the database. */
  app.get("/sitemap", async () => destinationService.sitemapEntries());

  app.get("/locations", async () => {
    return service.listPublicLocations();
  });

  app.get("/location-suggestions", async () => {
    return service.listLocationSuggestions();
  });

  app.get("/boats/:id", async (req) => {
    const { id } = req.params as { id: string };
    const boat = await service.getPublicBoat(id);
    if (!boat) throw new HttpError(404, "Boat not found", "NOT_FOUND");
    return boat;
  });

  app.get("/experiences", async (req) => {
    const q = req.query as { category?: string; limit?: string; offset?: string };
    return service.listPublicExperiences({
      category: q.category,
      limit: q.limit !== undefined ? Number(q.limit) : undefined,
      offset: q.offset !== undefined ? Number(q.offset) : undefined,
    });
  });

  app.get("/experiences/:id", async (req) => {
    const { id } = req.params as { id: string };
    const experience = await service.getPublicExperience(id);
    if (!experience) throw new HttpError(404, "Experience not found", "NOT_FOUND");
    return experience;
  });
}

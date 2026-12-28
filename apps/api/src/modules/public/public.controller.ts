import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assertValidGeoFilter, GeoFilterError, type GeoFilter } from "@ahoy/database";
import { BLOG_CATEGORY_SLUGS, BLOG_LIMITS, isClock, isTranslationLocale } from "@ahoy/shared";
import { HttpError } from "../../lib/errors.js";
import { parseTyped } from "../../lib/validate.js";
import * as service from "./services/public.service.js";
import { listTakenBoats } from "./services/availability.service.js";
import * as destinationService from "../destinations/destination.service.js";
import * as blogService from "../blog/blog.service.js";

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

/** `?locale=en`: listings in that language where a translation is ready; anything else means Turkish. */
const localeOf = (query: unknown) => {
  const { locale } = query as { locale?: unknown };
  return isTranslationLocale(locale) ? locale : undefined;
};

/** GET /public/blog: an unknown category or a bad number is a 400, never an empty list. */
const blogListQuery = z.object({
  category: z
    .enum(BLOG_CATEGORY_SLUGS as unknown as [string, ...string[]], { errorMap: () => ({ message: "Bilinmeyen kategori" }) })
    .optional(),
  q: z.string().optional(),
  featured: z
    .enum(["true", "false", "1", "0"])
    .optional()
    .transform((v) => v === "true" || v === "1"),
  exclude: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(BLOG_LIMITS.pageSize).default(12),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tarih 2027-01-16 biçiminde olmalı")
  .refine((v) => new Date(`${v}T00:00:00.000Z`).toJSON()?.slice(0, 10) === v, "Böyle bir gün yok");
const clock = z.string().refine(isClock, "Saat 14:30 biçiminde olmalı").optional();
const MAX_SEARCH_DAYS = 60;

/** GET /public/boats/availability: the dates of a search, with hours for a single day. */
const availabilityQuery = z
  .object({ start: day, end: day.optional(), from: clock, to: clock })
  .transform((q) => ({ ...q, end: q.end ?? q.start }))
  .refine((q) => q.end >= q.start, "Bitiş başlangıçtan önce olamaz")
  .refine((q) => Date.parse(q.end) - Date.parse(q.start) <= MAX_SEARCH_DAYS * 86_400_000, `En fazla ${MAX_SEARCH_DAYS} gün aranabilir`)
  .refine((q) => Math.abs(Date.parse(q.start) - Date.now()) <= 800 * 86_400_000, "Bu tarih aranamaz")
  .transform((q) => (q.start === q.end && q.from && q.to ? q : { start: q.start, end: q.end }));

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
      locale: localeOf(req.query),
    });
  });

  /** Boats that are taken on the searched dates, each with the closest time it is free. */
  app.get("/boats/availability", async (req) => ({ taken: await listTakenBoats(parseTyped(availabilityQuery, req.query)) }));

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

  /** Published blog posts, newest first: lists, category pages, search, related posts. */
  app.get("/blog", async (req) => blogService.listPublished(parseTyped(blogListQuery, req.query)));

  /** One post; a draft only with its admin preview link (`preview`). */
  app.get("/blog/:slug", async (req) => {
    const { slug } = req.params as { slug: string };
    const { preview } = req.query as { preview?: string };
    return blogService.getPublic(slug, typeof preview === "string" ? preview : undefined);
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
    const boat = await service.getPublicBoat(id, localeOf(req.query));
    if (!boat) throw new HttpError(404, "Boat not found", "NOT_FOUND");
    return boat;
  });

  /** The listing behind its number, or behind the 8-character reference that ends the website's listing address. */
  app.get("/boats/ref/:ref", async (req) => {
    const { ref } = req.params as { ref: string };
    if (!service.isListingRef(ref)) throw new HttpError(400, "Listing reference must be a listing number or 8 letters and digits", "INVALID_REF");
    const boat = await service.getPublicBoatByRef(ref, localeOf(req.query));
    if (!boat) throw new HttpError(404, "Boat not found", "NOT_FOUND");
    return boat;
  });

  app.get("/experiences", async (req) => {
    const q = req.query as { category?: string; limit?: string; offset?: string };
    return service.listPublicExperiences({
      category: q.category,
      limit: q.limit !== undefined ? Number(q.limit) : undefined,
      offset: q.offset !== undefined ? Number(q.offset) : undefined,
      locale: localeOf(req.query),
    });
  });

  app.get("/experiences/:id", async (req) => {
    const { id } = req.params as { id: string };
    const experience = await service.getPublicExperience(id, localeOf(req.query));
    if (!experience) throw new HttpError(404, "Experience not found", "NOT_FOUND");
    return experience;
  });
}

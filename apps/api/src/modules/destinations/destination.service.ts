import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { destinationGeoRepository, Prisma, prisma } from "@ahoy/database";
import {
  destinationTexts,
  type DestinationAreaValues,
  type DestinationInput,
  isSampleListing,
} from "@ahoy/shared";
import { env } from "../../config/env.js";
import { badRequest, HttpError, notFound } from "../../lib/errors.js";
import { webUrl } from "../../lib/mail/links.js";
import type { MailLogger } from "../../lib/mail/send.js";
import { storageFileName } from "../../lib/sanitize.js";
import { getSupabaseAdmin, PHOTOS_BUCKET, publicUrl } from "../../lib/supabase.js";
import { readTranslatedTitles } from "../translations/translation.service.js";
import { refreshWebsite } from "../../lib/website-refresh.js";
import { assertOwnedStoragePath } from "../boat-onboarding/storage-paths.js";

/**
 * Destinations (admin-managed places with their own page at /tekne-kiralama/{slug}).
 * Boats are matched by area in PostGIS, never assigned; see the migration
 * 20261214090000_destinations and @ahoy/database's destination repository.
 */

const coverFolder = (id: string) => `destinations/${id}/`;
const PREVIEW_TTL_MS = 60 * 60 * 1000;
const NEARBY_LIMIT = 6;

const slugTaken = () => new HttpError(409, "Bu adres başka bir destinasyonda kullanılıyor.", "SLUG_TAKEN");
const invalidArea = () =>
  new HttpError(400, "Alan geçersiz: haritada yeniden çiz ya da bir yarıçap seç.", "INVALID_AREA");

const SUMMARY_SELECT = {
  id: true,
  slug: true,
  kind: true,
  status: true,
  sortOrder: true,
  showOnHomepage: true,
  parentId: true,
  content: true,
  coverImageUrl: true,
  publishedAt: true,
  updatedAt: true,
} satisfies Prisma.DestinationSelect;

type SummaryRow = Prisma.DestinationGetPayload<{ select: typeof SUMMARY_SELECT }>;

function summary(row: SummaryRow, boatCount: number) {
  const texts = destinationTexts(row.content);
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    status: row.status,
    sortOrder: row.sortOrder,
    showOnHomepage: row.showOnHomepage,
    parentId: row.parentId,
    name: texts.name,
    subtitle: texts.subtitle,
    coverImageUrl: row.coverImageUrl,
    publishedAt: row.publishedAt,
    updatedAt: row.updatedAt,
    boatCount,
  };
}

/* ------------------------------ admin ------------------------------ */

export async function listForAdmin() {
  const rows = await prisma.destination.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: SUMMARY_SELECT,
  });
  const counts = await destinationGeoRepository.boatCounts(rows.map((r) => r.id));
  return { items: rows.map((r) => summary(r, counts.get(r.id) ?? 0)) };
}

export async function getForAdmin(id: string) {
  const row = await prisma.destination.findUnique({ where: { id } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  const [area, counts] = await Promise.all([destinationGeoRepository.shape(id), destinationGeoRepository.boatCounts([id])]);
  return {
    destination: {
      id: row.id,
      slug: row.slug,
      parentId: row.parentId,
      kind: row.kind,
      status: row.status,
      sortOrder: row.sortOrder,
      showOnHomepage: row.showOnHomepage,
      googlePlaceId: row.googlePlaceId,
      centerLat: row.centerLat,
      centerLng: row.centerLng,
      radiusKm: row.radiusKm,
      areaGeojson: row.areaGeojson,
      coverImageUrl: row.coverImageUrl,
      content: row.content,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
      boatCount: counts.get(id) ?? 0,
      area,
    },
  };
}

async function assertSlugFree(slug: string, exceptId?: string) {
  const other = await prisma.destination.findUnique({ where: { slug }, select: { id: true } });
  if (other && other.id !== exceptId) throw slugTaken();
}

/** The parent must exist and must not be the destination itself or one of its descendants. */
async function assertParentOk(id: string | null, parentId: string) {
  let cursor: string | null = parentId;
  for (let depth = 0; cursor; depth++) {
    if (cursor === id) throw badRequest("Bir destinasyon kendi alt destinasyonunun altına konamaz.");
    if (depth > 8) throw badRequest("Destinasyon hiyerarşisi çok derin.");
    const parent: { parentId: string | null } | null = await prisma.destination.findUnique({
      where: { id: cursor },
      select: { parentId: true },
    });
    if (!parent) throw badRequest("Üst destinasyon bulunamadı.");
    cursor = parent.parentId;
  }
}

function toData(input: DestinationInput) {
  const drawn = input.areaGeojson ?? null;
  return {
    slug: input.slug,
    parentId: input.parentId ?? null,
    kind: input.kind,
    googlePlaceId: input.googlePlaceId ?? null,
    showOnHomepage: input.showOnHomepage,
    centerLat: input.centerLat,
    centerLng: input.centerLng,
    // A drawn area wins; the radius is then meaningless, so it is not kept.
    radiusKm: drawn ? null : (input.radiusKm ?? null),
    areaGeojson: drawn ? (drawn as Prisma.InputJsonValue) : Prisma.DbNull,
    content: input.content as Prisma.InputJsonValue,
  };
}

/** Database refusals the input checks did not catch: a taken slug, an area PostGIS cannot use. */
function mapWriteError(err: unknown): unknown {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return slugTaken();
  const message = err instanceof Error ? err.message : "";
  if (/needs an area|23514|check constraint|geometry|GeoJSON/i.test(message)) return invalidArea();
  return err;
}

export async function create(input: DestinationInput, adminId: string) {
  await assertSlugFree(input.slug);
  if (input.parentId) await assertParentOk(null, input.parentId);
  const last = await prisma.destination.aggregate({ _max: { sortOrder: true } });
  try {
    return await prisma.destination.create({
      data: { ...toData(input), sortOrder: (last._max.sortOrder ?? 0) + 10, updatedById: adminId },
      select: { id: true, slug: true },
    });
  } catch (err) {
    throw mapWriteError(err);
  }
}

export async function update(id: string, input: DestinationInput, adminId: string) {
  const existing = await prisma.destination.findUnique({ where: { id }, select: { slug: true } });
  if (!existing) throw notFound("Destinasyon bulunamadı");
  if (input.slug !== existing.slug) await assertSlugFree(input.slug, id);
  if (input.parentId) await assertParentOk(id, input.parentId);
  try {
    return await prisma.destination.update({
      where: { id },
      data: { ...toData(input), updatedById: adminId },
      select: { id: true, slug: true, status: true },
    });
  } catch (err) {
    throw mapWriteError(err);
  }
}

export async function setStatus(id: string, status: "DRAFT" | "PUBLISHED", adminId: string) {
  const row = await prisma.destination.findUnique({ where: { id }, select: { publishedAt: true } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  return prisma.destination.update({
    where: { id },
    data: {
      status,
      updatedById: adminId,
      ...(status === "PUBLISHED" && !row.publishedAt ? { publishedAt: new Date() } : {}),
    },
    select: { id: true, slug: true, status: true, publishedAt: true },
  });
}

/** The given order becomes the order everywhere (admin list, homepage). */
export async function reorder(ids: string[]) {
  const unique = new Set(ids);
  if (unique.size !== ids.length) throw badRequest("Sıralamada aynı destinasyon iki kez var.");
  const found = await prisma.destination.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw badRequest("Sıralamadaki destinasyonlardan biri bulunamadı.");
  await prisma.$transaction(
    ids.map((id, i) => prisma.destination.update({ where: { id }, data: { sortOrder: (i + 1) * 10 } }))
  );
}

export async function remove(id: string) {
  const row = await prisma.destination.findUnique({ where: { id }, select: { slug: true, coverImagePath: true } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  await prisma.destination.delete({ where: { id } }); // children keep their place, without a parent
  if (row.coverImagePath) await removeStorageObject(row.coverImagePath);
  return { deleted: id, slug: row.slug };
}

export async function previewArea(input: DestinationAreaValues) {
  const preview = await destinationGeoRepository.previewArea({
    centerLat: input.centerLat,
    centerLng: input.centerLng,
    radiusKm: input.areaGeojson ? null : (input.radiusKm ?? null),
    areaGeojson: input.areaGeojson ?? null,
  });
  if (!preview) throw invalidArea();
  return preview;
}

/* ------------------------------ cover ------------------------------ */

async function removeStorageObject(path: string) {
  try {
    await getSupabaseAdmin().storage.from(PHOTOS_BUCKET).remove([path]);
  } catch {
    // An orphaned image costs a few kilobytes; never fail the admin action for it.
  }
}

export async function createCoverUploadUrl(id: string, fileName: string) {
  const exists = await prisma.destination.count({ where: { id } });
  if (!exists) throw notFound("Destinasyon bulunamadı");
  const path = `${coverFolder(id)}${randomUUID()}-${storageFileName(fileName, "photo")}`;
  const { data, error } = await getSupabaseAdmin().storage.from(PHOTOS_BUCKET).createSignedUploadUrl(path);
  if (error) throw badRequest(error.message);
  return { bucket: PHOTOS_BUCKET, path, token: data.token, signedUrl: data.signedUrl };
}

export async function registerCover(id: string, storagePath: string) {
  assertOwnedStoragePath(storagePath, coverFolder(id));
  const row = await prisma.destination.findUnique({ where: { id }, select: { coverImagePath: true } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  const url = publicUrl(PHOTOS_BUCKET, storagePath);
  await prisma.destination.update({ where: { id }, data: { coverImageUrl: url, coverImagePath: storagePath } });
  if (row.coverImagePath && row.coverImagePath !== storagePath) await removeStorageObject(row.coverImagePath);
  return { coverImageUrl: url };
}

export async function removeCover(id: string) {
  const row = await prisma.destination.findUnique({ where: { id }, select: { coverImagePath: true } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  await prisma.destination.update({ where: { id }, data: { coverImageUrl: null, coverImagePath: null } });
  if (row.coverImagePath) await removeStorageObject(row.coverImagePath);
  return { coverImageUrl: null };
}

/* -------------------------- draft previews -------------------------- */

const previewKey = () => createHmac("sha256", env.ADMIN_JWT_SECRET).update("ahoy-destination-preview/v1").digest();

/** A link that shows a draft destination page for an hour, without signing in on the website. */
export function issuePreviewToken(destinationId: string, now = Date.now()): { token: string; expiresAt: string } {
  const exp = now + PREVIEW_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ d: destinationId, exp })).toString("base64url");
  const sig = createHmac("sha256", previewKey()).update(payload).digest("base64url");
  return { token: `${payload}.${sig}`, expiresAt: new Date(exp).toISOString() };
}

/** The destination id a preview token was issued for, or null when it is forged or expired. */
export function readPreviewToken(token: string | undefined, now = Date.now()): string | null {
  if (!token || token.length > 500) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", previewKey()).update(payload).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { d?: unknown; exp?: unknown };
    if (typeof data.d !== "string" || typeof data.exp !== "number" || data.exp < now) return null;
    return data.d;
  } catch {
    return null;
  }
}

export async function previewLink(id: string) {
  const row = await prisma.destination.findUnique({ where: { id }, select: { slug: true } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  const { token, expiresAt } = issuePreviewToken(id);
  return { url: webUrl(`/tekne-kiralama/${row.slug}?onizleme=${encodeURIComponent(token)}`), expiresAt };
}

/* ------------------------------ public ------------------------------ */

const PUBLIC_SELECT = {
  id: true,
  slug: true,
  kind: true,
  content: true,
  coverImageUrl: true,
  centerLat: true,
  centerLng: true,
  updatedAt: true,
  parent: { select: { slug: true, status: true, content: true } },
} satisfies Prisma.DestinationSelect;

type PublicRow = Prisma.DestinationGetPayload<{ select: typeof PUBLIC_SELECT }>;

function card(row: PublicRow, boatCount: number) {
  const texts = destinationTexts(row.content);
  return {
    slug: row.slug,
    kind: row.kind,
    name: texts.name,
    subtitle: texts.subtitle,
    coverImageUrl: row.coverImageUrl,
    /** For "nearest destinations" links on listing pages. */
    center: { lat: row.centerLat, lng: row.centerLng },
    boatCount,
    parent:
      row.parent && row.parent.status === "PUBLISHED"
        ? { slug: row.parent.slug, name: destinationTexts(row.parent.content).name }
        : null,
  };
}

/** Published destinations in the admin's order; only the homepage ones with `homepage`. */
export async function listPublished(opts: { homepage?: boolean } = {}) {
  const rows = await prisma.destination.findMany({
    where: { status: "PUBLISHED", ...(opts.homepage ? { showOnHomepage: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: PUBLIC_SELECT,
  });
  const counts = await destinationGeoRepository.boatCounts(rows.map((r) => r.id));
  return { items: rows.map((r) => card(r, counts.get(r.id) ?? 0)) };
}

/**
 * The published destination an address names: "Yalıkavak Marina, Bodrum/Muğla" → Bodrum. The
 * address is read piece by piece from the start; provinces and whole coasts are too wide.
 */
export async function findByAddress(address: string) {
  const rows = await prisma.destination.findMany({
    where: { status: "PUBLISHED", kind: { notIn: ["PROVINCE", "REGION"] } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { content: true, kind: true, centerLat: true, centerLng: true },
  });
  const fold = (text: string) => text.trim().toLocaleLowerCase("tr");
  const named = rows.map((row) => ({ row, texts: destinationTexts(row.content) }));
  for (const part of address.split(/[,/]/).map(fold)) {
    const hit = named.find(({ texts }) => fold(texts.name) === part);
    if (hit) return { ...hit.row, name: hit.texts.name, subtitle: hit.texts.subtitle };
  }
  return null;
}

const km = (aLat: number, aLng: number, bLat: number, bLng: number) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(toRad(bLat - aLat) / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(toRad(bLng - aLng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

/**
 * One destination page: texts, area, parent, published children and the nearest
 * published destinations (internal links). A draft is shown only with a valid
 * preview token, and never as indexable.
 */
export async function getPublic(slug: string, previewToken?: string) {
  const row = await prisma.destination.findUnique({ where: { slug }, select: { ...PUBLIC_SELECT, status: true } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  const preview = !!previewToken && readPreviewToken(previewToken) === row.id;
  if (row.status !== "PUBLISHED" && !preview) throw notFound("Destinasyon bulunamadı");

  const others = await prisma.destination.findMany({
    where: { status: "PUBLISHED", id: { not: row.id } },
    select: { ...PUBLIC_SELECT, parentId: true },
    orderBy: [{ sortOrder: "asc" }],
  });
  const children = others.filter((o) => o.parentId === row.id);
  const childIds = new Set(children.map((c) => c.id));
  const nearby = others
    .filter((o) => !childIds.has(o.id) && o.slug !== row.parent?.slug)
    .map((o) => ({ o, d: km(row.centerLat, row.centerLng, o.centerLat, o.centerLng) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, NEARBY_LIMIT)
    .map((x) => x.o);

  const [area, counts] = await Promise.all([
    destinationGeoRepository.shape(row.id),
    destinationGeoRepository.boatCounts([row.id, ...children.map((c) => c.id), ...nearby.map((n) => n.id)]),
  ]);
  const boatCount = counts.get(row.id) ?? 0;
  return {
    slug: row.slug,
    kind: row.kind,
    status: row.status,
    preview,
    texts: destinationTexts(row.content, "tr"),
    content: row.content,
    coverImageUrl: row.coverImageUrl,
    center: { lat: row.centerLat, lng: row.centerLng },
    area,
    boatCount,
    parent: card(row, boatCount).parent,
    children: children.map((c) => card(c, counts.get(c.id) ?? 0)),
    nearby: nearby.map((n) => card(n, counts.get(n.id) ?? 0)),
    updatedAt: row.updatedAt,
    // A page with no boats has nothing to offer a searcher yet; drafts never.
    indexable: row.status === "PUBLISHED" && !preview && boatCount > 0,
  };
}

/** For GET /public/boats?destination=slug: the id of a destination the visitor may see. */
export async function resolveForBoats(slug: string, previewToken?: string): Promise<string> {
  const row = await prisma.destination.findUnique({ where: { slug }, select: { id: true, status: true } });
  if (!row) throw notFound("Destinasyon bulunamadı");
  if (row.status !== "PUBLISHED" && readPreviewToken(previewToken) !== row.id) throw notFound("Destinasyon bulunamadı");
  return row.id;
}

/** Everything the web's sitemap.xml lists from the database. */
export async function sitemapEntries() {
  const [destinations, boats] = await Promise.all([
    prisma.destination.findMany({ where: { status: "PUBLISHED" }, select: { id: true, slug: true, updatedAt: true } }),
    prisma.boat.findMany({
      where: { status: "ACTIVE" },
      // Title, city and type build the listing's address (web lib/listingUrl.ts).
      select: {
        id: true,
        updatedAt: true,
        structuredRules: true,
        title: true,
        boatTypeKey: true,
        featureValues: { where: { featureKey: "city" }, select: { value: true } },
      },
      take: 10000,
    }),
  ]);
  const [counts, titles] = await Promise.all([
    destinationGeoRepository.boatCounts(destinations.map((d) => d.id)),
    readTranslatedTitles("BOAT", boats.map((b) => b.id)),
  ]);
  return {
    destinations: destinations.map((d) => ({ slug: d.slug, updatedAt: d.updatedAt, boatCount: counts.get(d.id) ?? 0 })),
    // Örnek ilanlar arama motorlarına gösterilmez.
    boats: boats
      .filter((b) => !isSampleListing(b.structuredRules))
      .map((b) => ({
        id: b.id,
        updatedAt: b.updatedAt,
        title: b.title,
        city: b.featureValues[0]?.value ?? null,
        boatTypeKey: b.boatTypeKey,
        translations: titles.get(b.id) ?? {},
      })),
  };
}

/* ---------------------------- website cache ---------------------------- */

/** Asks the website to refresh destination pages now (best effort, never awaited by the admin action). */
export function notifyWebsite(log?: MailLogger) {
  refreshWebsite(["destinations"], log);
}

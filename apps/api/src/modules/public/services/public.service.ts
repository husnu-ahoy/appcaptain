import { getCaptainStats, getCaptainStory } from "./captain-card.js";
import {
  prisma,
  boatRepository,
  bookingRepository,
  destinationGeoRepository,
  experienceRepository,
  geoRepository,
  GEO_LIMITS,
  toExperienceListItem,
  type GeoFilter,
  type Prisma,
} from "@ahoy/database";
import { cancellationTerms, destinationTexts, isSampleListing, provinceOf, ratingBreakdown, reviewerName, summarizeRatings, type PublicReviewDTO, type RatingBreakdown, type RatingSummary, type SerializedBoatDTO, type TranslatedListing, type TranslationLocale } from "@ahoy/shared";
import { applyToBoat, applyToCard, applyToExperience, metaOf } from "../../translations/translation.source.js";
import { readTranslatedTitles, readTranslations } from "../../translations/translation.service.js";
import { readBoatTourPlaces } from "../../tour-places/tour-places.service.js";
import { recommendedOrder, type Rankable } from "./ranking.service.js";
import { toPublicBoat, toPublicExperience, toPublicExperienceListItem } from "../public-projection.js";

/**
 * Public (unauthenticated) read models. These intentionally re-shape data for
 * anonymous consumption — never return raw internal DTOs (documents,
 * rejectionReason, owner info, etc.) from the list endpoints.
 */

const BOAT_LIST_FEATURE_KEYS = [
  "city",
  "region",
  "address",
  "country",
  "marina",
  "capacity",
  "length_ft_m",
  "year_of_manufacture",
  "number_of_cabins_for_customer_without_crew",
  "manufacturer_brand",
  "model",
  "total_engine_power_hp",
  "maximum_sleeps_berths",
  "number_of_crew_members",
] as const;

/** Liste kartında gösterilecek en fazla fotoğraf sayısı (kart içi kaydırma). */
const BOAT_LIST_PHOTO_LIMIT = 5;

const CANCELLATION_POLICIES = new Set(["flexible", "moderate", "strict"]);

/** structuredRules içinden yalnızca iptal politikası anahtarı okunur; diğer kurallar listede dönmez. */
function cancellationPolicy(rules: unknown): string | null {
  if (!rules || typeof rules !== "object") return null;
  const raw = (rules as Record<string, unknown>).cancellation_policy;
  return typeof raw === "string" && CANCELLATION_POLICIES.has(raw) ? raw : null;
}

/**
 * Pet policy from the rules step (one radio choice, PET_POLICY_FIELD_KEYS): "free" welcome at no extra
 * charge, "paid" welcome for a fee, "no" not permitted, null when the captain has not chosen.
 * Same precedence as the chat assistant (chat.tools.ts).
 */
function petPolicy(rules: unknown): "free" | "paid" | "no" | null {
  if (!rules || typeof rules !== "object") return null;
  const r = rules as Record<string, unknown>;
  if (r.not_permitted === true) return "no";
  if (r.welcome_at_no_additional_charge === true) return "free";
  if (r.welcome_at_additional_charge) return "paid";
  return null;
}

type FeatureValueRow = { featureKey: string; value: string | null };

function textFeature(features: FeatureValueRow[], key: string): string | null {
  return features.find((f) => f.featureKey === key)?.value ?? null;
}

function numericFeature(features: FeatureValueRow[], key: string): number | null {
  const raw = textFeature(features, key);
  if (raw == null || raw === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export interface PublicBoatListQuery {
  city?: string;
  boatType?: string;
  listingModel?: string;
  limit?: number;
  offset?: number;
  /** Map area or point + radius (validated by the caller with assertValidGeoFilter). */
  geo?: GeoFilter;
  locale?: TranslationLocale;
}

const BOAT_LIST_SELECT = {
  id: true,
  listingNo: true,
  title: true,
  description: true,
  approvalType: true,
  structuredRules: true,
  latitude: true,
  longitude: true,
  boatType: { select: { key: true, label: true } },
  listingModels: { select: { listingModel: { select: { key: true, label: true } } } },
  pricing: { select: { listingModelKey: true, price: true, currency: true } },
  photos: {
    where: { publicUrl: { not: null } },
    orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }],
    take: BOAT_LIST_PHOTO_LIMIT,
    select: { publicUrl: true },
  },
  featureValues: {
    where: { featureKey: { in: [...BOAT_LIST_FEATURE_KEYS] } },
    select: { featureKey: true, value: true },
  },
  amenities: {
    where: { isIncluded: true },
    select: { amenity: { select: { key: true, label: true } } },
  },
} satisfies Prisma.BoatSelect;

type BoatListRow = Prisma.BoatGetPayload<{ select: typeof BOAT_LIST_SELECT }>;

function toBoatListItem(boat: BoatListRow, distanceKm: number | null = null) {
  return {
    id: boat.id,
    listingNo: boat.listingNo,
    title: boat.title,
    description: boat.description,
    coverPhotoUrl: boat.photos[0]?.publicUrl ?? null,
    photoUrls: boat.photos.map((p) => p.publicUrl).filter((u): u is string => !!u),
    instantBooking: boat.approvalType === "INSTANT",
    brand: textFeature(boat.featureValues, "manufacturer_brand"),
    model: textFeature(boat.featureValues, "model"),
    enginePowerHp: numericFeature(boat.featureValues, "total_engine_power_hp"),
    berths: numericFeature(boat.featureValues, "maximum_sleeps_berths"),
    crewCount: numericFeature(boat.featureValues, "number_of_crew_members"),
    cancellationPolicy: cancellationPolicy(boat.structuredRules),
    /** What that policy means for the guest: free until this many days before. */
    freeCancellationDays: cancellationTerms(boat.structuredRules as Record<string, unknown> | null)?.freeDays ?? null,
    petPolicy: petPolicy(boat.structuredRules),
    /** Ahoy Boat'ın eklediği örnek ilan: sitede etiketli, rezervasyon almaz. */
    isSample: isSampleListing(boat.structuredRules),
    city: textFeature(boat.featureValues, "city"),
    country: textFeature(boat.featureValues, "country"),
    marina: textFeature(boat.featureValues, "marina"),
    /** Worked out from city, region and address, so a search for "İstanbul" finds a boat filed under "Ayvansaray". */
    province: provinceOf({
      city: textFeature(boat.featureValues, "city"),
      region: textFeature(boat.featureValues, "region"),
      address: textFeature(boat.featureValues, "address"),
    }),
    /** Departure point the captain confirmed on the map (for map markers). */
    location:
      boat.latitude != null && boat.longitude != null ? { lat: boat.latitude, lng: boat.longitude } : null,
    /** Straight-line distance from the searched point (distance search only). */
    distanceKm: distanceKm == null ? null : Math.round(distanceKm * 10) / 10,
    boatType: boat.boatType ? { key: boat.boatType.key, label: boat.boatType.label } : null,
    listingModels: boat.listingModels.map((l) => ({ key: l.listingModel.key, label: l.listingModel.label })),
    pricing: boat.pricing.map((p) => ({
      listingModelKey: p.listingModelKey,
      price: Number(p.price),
      currency: p.currency,
    })),
    capacity: numericFeature(boat.featureValues, "capacity"),
    length: numericFeature(boat.featureValues, "length_ft_m"),
    cabinCount: numericFeature(boat.featureValues, "number_of_cabins_for_customer_without_crew"),
    productionYear: numericFeature(boat.featureValues, "year_of_manufacture"),
    amenities: boat.amenities.map((a) => ({ key: a.amenity.key, label: a.amenity.label })),
    ...summarizeRatings([]),
  };
}

/** Guests' ratings on the cards. The list is worth more than its stars: without them it still comes. */
async function withRatings<T extends { id: string }>(items: T[]): Promise<Array<T & RatingSummary>> {
  const ratings = new Map<string, number[]>();
  try {
    for (const r of await bookingRepository.listPublicReviews(items.map((i) => i.id), new Date())) {
      ratings.set(r.boatId, [...(ratings.get(r.boatId) ?? []), r.rating]);
    }
  } catch (err) {
    console.error("boat ratings:", err);
  }
  return items.map((item) => ({ ...item, ...summarizeRatings(ratings.get(item.id) ?? []) }));
}

/** The newest reviews on the boat's page; the average counts them all. */
const REVIEW_LIMIT = 200;

async function getBoatReviews(boatId: string): Promise<RatingSummary & { breakdown: RatingBreakdown; reviews: PublicReviewDTO[] }> {
  const rows = await bookingRepository.listPublicReviews([boatId], new Date()).catch((err) => {
    console.error("boat reviews:", err);
    return [];
  });
  return {
    ...summarizeRatings(rows.map((r) => r.rating)),
    breakdown: ratingBreakdown(rows),
    reviews: rows.slice(0, REVIEW_LIMIT).map((r) => ({
      id: r.id,
      name: reviewerName(r.guestName),
      rating: r.rating,
      comment: r.comment?.trim() || null,
      createdAt: r.createdAt.toISOString(),
      rentalType: r.rentalType,
      guestCount: r.guestCount,
    })),
  };
}

/** The website filters the whole list in the browser and a map shows every boat in it. */
const LIST_LIMIT = 300;
/** In a searched area no wider than this the middle is what the guest meant; a whole province has no middle. */
const PLACE_MAX_KM = 40;

const kmBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot((a.lat - b.lat) * 111.2, (a.lng - b.lng) * 111.2 * Math.cos((a.lat * Math.PI) / 180));

/** How close each point is to the middle of a searched map area: 1 there, 0 in its corner. */
function closenessIn(geo: GeoFilter): (at: { latitude: number; longitude: number }) => number {
  if (geo.kind !== "box") return () => 0;
  const { west, south, east, north } = geo.box;
  const middle = { lat: (south + north) / 2, lng: (west + east) / 2 };
  const reach = kmBetween(middle, { lat: north, lng: east });
  if (reach * 2 > PLACE_MAX_KM) return () => 0;
  return (at) => Math.max(0, 1 - kmBetween(middle, { lat: at.latitude, lng: at.longitude }) / reach);
}

/** Title and description of the cards in the asked language; a card without a translation stays Turkish. */
async function translateCards<T extends { id: string; title: string | null }, K extends "description" | "shortDescription">(
  kind: "BOAT" | "EXPERIENCE",
  items: Array<T & Record<K, string | null>>,
  textKey: K,
  locale: TranslationLocale | undefined
): Promise<Array<T & Record<K, string | null> & TranslatedListing>> {
  if (!locale) return items;
  const translations = await readTranslations(kind, items.map((i) => i.id), locale);
  return items.map((item) => {
    const stored = translations.get(item.id);
    if (!stored) return item;
    return { ...item, title: applyToCard(stored, "title", item.title), [textKey]: applyToCard(stored, textKey, item[textKey]), language: locale };
  });
}

export async function listPublicBoats(query: PublicBoatListQuery) {
  const limit = Math.min(LIST_LIMIT, Math.max(1, query.limit ?? 20));
  const offset = Math.max(0, query.offset ?? 0);

  const where: Prisma.BoatWhereInput = { status: "ACTIVE" };
  if (query.boatType) where.boatTypeKey = query.boatType;
  if (query.listingModel) {
    where.listingModels = { some: { listingModelKey: query.listingModel } };
  }
  if (query.city) {
    where.featureValues = {
      some: { featureKey: "city", value: { contains: query.city, mode: "insensitive" } },
    };
  }

  // PostGIS picks the boats of a place; the other filters and the card data come from the usual query.
  const matches = query.geo ? await geoRepository.findActiveBoats(query.geo, GEO_LIMITS.maxResults) : null;
  if (matches?.length === 0) return { items: [], total: 0 };
  if (matches) where.id = { in: matches.map((m) => m.id) };
  const placed = new Map(matches?.map((m, i) => [m.id, { ...m, i }]));

  // First every boat that fits, in order; then the cards of the asked page only.
  const fitting = await prisma.boat.findMany({ where, select: { id: true, ownerId: true, createdAt: true, structuredRules: true } });
  const closeness = query.geo ? closenessIn(query.geo) : null;
  const candidates = fitting.map((b): Rankable => {
    const at = placed.get(b.id);
    return { id: b.id, ownerId: b.ownerId, createdAt: b.createdAt, isSample: isSampleListing(b.structuredRules), closeness: at && closeness ? closeness(at) : 0 };
  });
  const ordered =
    query.geo?.kind === "near" ? candidates.sort((a, b) => placed.get(a.id)!.i - placed.get(b.id)!.i) : await recommendedOrder(candidates);
  const page = ordered.slice(offset, offset + limit);
  if (page.length === 0) return { items: [], total: ordered.length };

  const rows = new Map(
    (await prisma.boat.findMany({ where: { id: { in: page.map((b) => b.id) }, status: "ACTIVE" }, select: BOAT_LIST_SELECT })).map((row) => [row.id, row])
  );
  // Boats of one captain share a number, so the website can keep them apart after filtering. It says nothing about who.
  const captains = [...new Set(ordered.map((b) => b.ownerId))];
  const cards = page.flatMap((b) => {
    const row = rows.get(b.id);
    return row ? [{ ...toBoatListItem(row, placed.get(b.id)?.distanceKm ?? null), captainGroup: captains.indexOf(b.ownerId) }] : [];
  });
  return { items: await translateCards("BOAT", await withRatings(cards), "description", query.locale), total: ordered.length };
}

/** The listing in the asked language when its translation is ready; `language` says so. */
export async function getPublicBoat(id: string, locale?: TranslationLocale) {
  const original = (await boatRepository.getState(id)) as SerializedBoatDTO | null;
  if (!original || original.status !== "ACTIVE") return null;
  const [stored, titles] = await Promise.all([
    locale ? readTranslations("BOAT", [id], locale).then((m) => m.get(id)) : undefined,
    readTranslatedTitles("BOAT", [id]),
  ]);
  const boat = stored ? applyToBoat(original, stored) : original;
  const [owner, destinations, ratings, tourPlaces] = await Promise.all([
    getPublicCaptain(boat.ownerId),
    getBoatDestinations(boat.id),
    getBoatReviews(boat.id),
    readBoatTourPlaces(original, locale),
  ]);
  return {
    ...toPublicBoat(boat),
    ...ratings,
    isSample: isSampleListing(boat.structuredRules),
    owner,
    destinations,
    /** Places near the departure point; null when we know none there. */
    tourPlaces,
    /** The Turkish title and the ready translations: the page's address in each language. */
    originalTitle: original.title,
    translations: titles.get(id) ?? {},
    ...(stored ? { language: locale, ...metaOf(stored) } : {}),
  };
}

/** The last 8 characters of the id, as in the website's listing addresses. */
const ID_REF_RE = /^[a-z0-9]{8}$/i;
/** The listing number guests read on the page: "48213". */
const LISTING_NO_RE = /^\d{5,6}$/;
export const isListingRef = (ref: string) => ID_REF_RE.test(ref) || LISTING_NO_RE.test(ref);
export const whereListingRef = (ref: string): Prisma.BoatWhereInput =>
  LISTING_NO_RE.test(ref) ? { listingNo: Number(ref) } : { id: { endsWith: ref.toLowerCase() } };

/** The listing behind its number or the short reference of its address; null when no ACTIVE boat has it. */
export async function getPublicBoatByRef(ref: string, locale?: TranslationLocale) {
  if (!isListingRef(ref)) return null;
  const row = await prisma.boat.findFirst({
    where: { status: "ACTIVE", ...whereListingRef(ref) },
    select: { id: true },
  });
  return row ? getPublicBoat(row.id, locale) : null;
}

/**
 * Published destination pages the boat belongs to (its departure point lies in their
 * area), most specific first. The listing page links to them and to their boat-type pages.
 * Never fails the listing: without PostGIS data it is simply empty.
 */
async function getBoatDestinations(boatId: string) {
  try {
    const rows = await destinationGeoRepository.forBoat(boatId);
    return rows.map((r) => ({
      slug: r.slug,
      kind: r.kind,
      name: destinationTexts(r.content).name,
      parent: r.parent_slug ? { slug: r.parent_slug, name: destinationTexts(r.parent_content).name } : null,
    }));
  } catch (err) {
    console.error("boat destinations:", err);
    return [];
  }
}

/** Tekne sayfası: ilan sahibi, kendini tanıttığı metin/cevaplar ve gerçek kayıtlardan sayılan rakamlar. */
async function getPublicCaptain(ownerId: string) {
  const [owner, story, stats] = await Promise.all([getPublicOwner(ownerId), getCaptainStory(ownerId), getCaptainStats(ownerId)]);
  return owner && { ...owner, story, stats };
}

/** İlan sahibinin herkese açık bilgisi — yalnızca ilk ad (soyad paylaşılmaz). */
async function getPublicOwner(ownerId: string) {
  const owner = await prisma.profile.findUnique({
    where: { id: ownerId },
    select: { fullName: true, companyName: true, avatarUrl: true, createdAt: true, badge: true },
  });
  if (!owner) return null;
  const first = owner.fullName?.trim().split(/\s+/)[0] ?? "";
  const name = first
    ? first.charAt(0).toLocaleUpperCase("tr") + first.slice(1)
    : owner.companyName?.trim() || null;
  return {
    name,
    avatarUrl: owner.avatarUrl ?? null,
    joinedAt: owner.createdAt.toISOString(),
    badge: owner.badge ?? null,
  };
}

export interface PublicLocation {
  city: string;
  boatCount: number;
}

/** Cities with at least one ACTIVE boat, most-listed first — drives the marketplace's location tabs/nav. */
export async function listPublicLocations(): Promise<PublicLocation[]> {
  const rows = await prisma.boatFeatureValue.groupBy({
    by: ["value"],
    where: {
      featureKey: "city",
      value: { not: null },
      boat: { status: "ACTIVE" },
    },
    _count: { value: true },
    orderBy: { _count: { value: "desc" } },
  });

  return rows
    .filter((r) => r.value)
    .map((r) => ({ city: r.value as string, boatCount: r._count.value }));
}

/**
 * Distinct marina/city names of published boats (the endpoint is public, so
 * what a captain typed into a draft stays private). Powers the onboarding location search's suggestion
 * list so captains reuse an existing spelling instead of typing a new
 * free-text variant (which would fragment the public locations grouping).
 */
export async function listLocationSuggestions(): Promise<string[]> {
  const rows = await prisma.boatFeatureValue.findMany({
    where: { featureKey: { in: ["city", "marina"] }, value: { not: null }, boat: { status: "ACTIVE" } },
    select: { value: true },
    distinct: ["value"],
  });

  const values = rows.map((r) => r.value).filter((v): v is string => !!v && v.trim() !== "");
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, "tr"));
}

export interface PublicExperienceListQuery {
  category?: string;
  limit?: number;
  offset?: number;
  locale?: TranslationLocale;
}

export async function listPublicExperiences(query: PublicExperienceListQuery) {
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const offset = Math.max(0, query.offset ?? 0);

  const where: Prisma.ExperienceWhereInput = { status: "ACTIVE" };
  if (query.category) where.category = query.category as Prisma.EnumExperienceCategoryNullableFilter["equals"];

  const [rows, total] = await Promise.all([
    prisma.experience.findMany({ where, skip: offset, take: limit, orderBy: { updatedAt: "desc" } }),
    prisma.experience.count({ where }),
  ]);

  const items = rows.map((row) => toPublicExperienceListItem(toExperienceListItem(row), row));
  return { items: await translateCards("EXPERIENCE", items, "shortDescription", query.locale), total };
}

export async function getPublicExperience(id: string, locale?: TranslationLocale) {
  const experience = await experienceRepository.getById(id);
  if (!experience || experience.status !== "ACTIVE") return null;
  const [stored, titles, owner] = await Promise.all([
    locale ? readTranslations("EXPERIENCE", [id], locale).then((m) => m.get(id)) : undefined,
    readTranslatedTitles("EXPERIENCE", [id]),
    getPublicOwner(experience.captainId),
  ]);
  return {
    ...toPublicExperience(stored ? applyToExperience(experience, stored) : experience),
    // Deneyimi düzenleyen: teknelerdeki ile aynı herkese açık bilgi (yalnız ilk ad, fotoğraf, katılma tarihi).
    owner,
    translations: titles.get(id) ?? {},
    ...(stored ? { language: locale, ...metaOf(stored) } : {}),
  };
}

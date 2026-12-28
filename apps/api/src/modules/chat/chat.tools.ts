import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import {
  CANCELLATION_POLICY_LABELS,
  EXPERIENCE_CATEGORY_LABELS,
  EXPERIENCE_DIFFICULTY_LEVEL_LABELS,
  ExperienceCategory,
  INCLUDED_FEE_FIELD_GROUPS,
  readIncludedFeePair,
  type ExperienceDTO,
  type SerializedBoatDTO,
  isSampleListing,
  cancellationSentence,
  cancellationTerms,
  currentMenuNames,
  istanbulHourPriceList,
  istanbulDocumentLabel,
  istanbulServiceFee,
  istanbulServiceFeeText,
  brandModelText,
  ageRangeText,
} from "@ahoy/shared";
import * as publicService from "../public/services/public.service.js";
import { getAvailability } from "../bookings/services/booking.service.js";
import { istanbulDate } from "./chat.prompt.js";

/**
 * The assistant's tools. All of them are read-only and go through the same
 * public read models as GET /api/v1/public/* (public.service.ts), so the model
 * can never see more than an anonymous visitor of the site.
 *
 * Each tool returns `content` for the model (compact JSON) and optional
 * `cards` that the web renders under the answer.
 */

export type ChatCard =
  | {
      kind: "boat";
      id: string;
      url: string;
      title: string;
      subtitle: string | null;
      price: string | null;
      image: string | null;
      badges: string[];
    }
  | {
      kind: "experience";
      id: string;
      url: string;
      title: string;
      subtitle: string | null;
      price: string | null;
      image: string | null;
      badges: string[];
    };

export interface ToolOutcome {
  content: string;
  isError?: boolean;
  cards?: ChatCard[];
}

export type ToolName =
  | "check_boat_availability"
  | "get_boat_details"
  | "get_experience_details"
  | "list_boat_locations"
  | "search_boats"
  | "search_experiences";

/** Short status lines the web shows while a tool runs. */
export const TOOL_STATUS: Record<ToolName, string> = {
  check_boat_availability: "Takvime bakılıyor…",
  get_boat_details: "İlan inceleniyor…",
  get_experience_details: "Deneyim inceleniyor…",
  list_boat_locations: "Bölgelere bakılıyor…",
  search_boats: "Tekneler aranıyor…",
  search_experiences: "Deneyimler aranıyor…",
};

const BOAT_TYPES = ["sailboat", "motoryacht", "gulet", "catamaran", "motorboat", "speedboat", "rib", "other"] as const;
const RENTAL_TYPES = ["hourly", "daily", "overnight", "weekly_charter"] as const;
const CURRENCIES = ["EUR", "TRY", "USD", "GBP"] as const;
const EXPERIENCE_CATEGORIES = Object.values(ExperienceCategory) as [string, ...string[]];

/** Board keys stored on boats, grouped the way visitors ask for them. */
const BOAT_TYPE_KEYS: Record<(typeof BOAT_TYPES)[number], string[]> = {
  sailboat: ["sailboat", "sailing_yacht"],
  motoryacht: ["motoryacht", "motor_yacht", "luxury_yacht", "trawler"],
  gulet: ["gulet"],
  catamaran: ["catamaran"],
  motorboat: ["motorboat", "fishing_boat"],
  speedboat: ["speedboat", "speed_boat"],
  rib: ["rib"],
  other: [],
};
const KNOWN_TYPE_KEYS = new Set(Object.values(BOAT_TYPE_KEYS).flat());

const BOAT_TYPE_TR: Record<string, string> = {
  sailboat: "Yelkenli",
  sailing_yacht: "Yelkenli",
  tour_boat: "Gezi teknesi",
  motoryacht: "Motoryat",
  motor_yacht: "Motoryat",
  motorboat: "Motorbot",
  catamaran: "Katamaran",
  gulet: "Gulet",
  speedboat: "Sürat teknesi",
  speed_boat: "Sürat teknesi",
  rib: "Şişme bot",
  luxury_yacht: "Lüks yat",
  fishing_boat: "Balıkçı teknesi",
  trawler: "Trawler",
};

const RENTAL_TR: Record<string, string> = {
  hourly: "saatlik",
  daily: "günlük",
  overnight: "konaklamalı",
  weekly_charter: "haftalık",
};
const PRICE_UNIT: Record<string, string> = { hourly: "saat", daily: "gün", overnight: "gece", weekly_charter: "hafta" };
const DEPOSIT_TR: Record<string, string> = {
  percent_20: "onaydan sonra %20 ön ödeme, kalanı sonra",
  percent_50: "onaydan sonra %50 ön ödeme, kalanı sonra",
  full: "onaydan sonra tamamı",
};

const BOAT_SEARCH_POOL = 100;
const EXPERIENCE_SEARCH_POOL = 100;

export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "check_boat_availability",
    description:
      "Check whether a boat is already booked on the requested dates, using the same calendar the listing page shows. Call it when the user asks if a specific boat is free on certain dates (resolve relative dates such as 'next weekend' with today's date from the system note). The result is a pre-check: the captain still has to approve the request.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        boat_id: { type: "string", description: "The boat id from search_boats, get_boat_details or the listing page in the system note." },
        start_date: { type: "string", format: "date", description: "First day, YYYY-MM-DD." },
        end_date: { type: "string", format: "date", description: "Last day, YYYY-MM-DD. Same as start_date for a single day." },
      },
      required: ["boat_id", "start_date", "end_date"],
      additionalProperties: false,
    },
  },
  {
    name: "get_boat_details",
    description:
      "Get the full public listing of one boat: specs, rental types and prices, what is included or extra, deposit terms, cancellation policy, check-in/out times, house rules, amenities and extras. Call it when the user asks about a specific boat, or says 'this boat' while the system note shows they are on a listing page. The boat is also shown to the user as a card.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        boat_id: { type: "string", description: "The boat id from search_boats or from the listing page in the system note, or the listing number (İlan no) the visitor gives, e.g. 48213." },
      },
      required: ["boat_id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_experience_details",
    description:
      "Get the full public page of one experience (tour or activity): description, what is included, meeting point and time, duration, languages, group size, age limit, pickup, price and cancellation terms. Call it when the user asks about a specific experience, or says 'this tour' while the system note shows they are on an experience page.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        experience_id: { type: "string", description: "The experience id from search_experiences or from the experience page in the system note." },
      },
      required: ["experience_id"],
      additionalProperties: false,
    },
  },
  {
    name: "list_boat_locations",
    description:
      "List the places (city or town) where Ahoy currently has published boats, with the number of boats in each. Call it when the user asks where boats are available, or before suggesting a region.",
    eager_input_streaming: true,
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "search_boats",
    description:
      "Search the boats currently published on Ahoy. Call it whenever the user wants boat suggestions or asks which boats exist in a place, of a type, for a group size, for a rental type or within a budget. All filters are optional; leave out the ones the user did not mention. Returns the total number of matches and at most `limit` boats, which are also shown to the user as cards. Prices are per rental unit as the captain entered them.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        location: { type: "string", description: "City, town or marina as the user wrote it, e.g. 'Bodrum', 'Göcek', 'Çeşme'." },
        boat_type: {
          type: "string",
          enum: [...BOAT_TYPES],
          description: "sailboat = yelkenli, motoryacht = motoryat, gulet, catamaran = katamaran, motorboat = motorbot, speedboat = sürat teknesi, rib = şişme bot.",
        },
        rental_type: {
          type: "string",
          enum: [...RENTAL_TYPES],
          description: "hourly = saatlik, daily = günlük, overnight = konaklamalı (gecelik), weekly_charter = haftalık.",
        },
        guests: { type: "integer", description: "Number of people. Only boats whose capacity is at least this are returned." },
        max_price: { type: "number", description: "Highest acceptable price per rental unit, in `currency`." },
        currency: { type: "string", enum: [...CURRENCIES], description: "Currency of max_price. Ahoy prices are in Turkish lira, so the default is TRY." },
        instant_booking_only: { type: "boolean", description: "Only boats that confirm instantly without waiting for the captain." },
        flexible_cancellation_only: { type: "boolean", description: "Only boats with free cancellation until 1 day before." },
        limit: { type: "integer", description: "How many boats to return, 1 to 6. Default 4." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "search_experiences",
    description:
      "Search the experiences (tours and activities such as sunset cruises, diving, fishing, water sports) currently published on Ahoy. Call it whenever the user asks about tours, activities or experiences. Returns the total number of matches and at most `limit` experiences, which are also shown to the user as cards. When it finds nothing, there are no bookable experiences that match right now.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to look for in the title, description and meeting point, e.g. 'gün batımı', 'Bodrum', 'dalış'." },
        category: {
          type: "string",
          enum: EXPERIENCE_CATEGORIES,
          description:
            "BOAT_TOUR = tekne turu, SUNSET_CRUISE = gün batımı, DIVING_SNORKELING = dalış ve şnorkel, WATER_SPORTS = su sporları, FISHING = balık turu, PRIVATE_CHARTER_EXPERIENCE = özel tekne deneyimi, WORKSHOP_CLASS = ders ve atölye, OTHER = diğer.",
        },
        max_price: { type: "number", description: "Highest acceptable price, in the experience's own currency." },
        limit: { type: "integer", description: "How many experiences to return, 1 to 6. Default 4." },
      },
      additionalProperties: false,
    },
  },
];

const ID = z.string().trim().regex(/^(\d{5,6}|[A-Za-z0-9_-]{8,64})$/, "unknown id format");
const DATE = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "not a real date");
/** A number, also when the model wrote it as a string ("8"). */
const NUM = z.coerce.number();
const LIMIT = NUM.pipe(z.number().int().min(1)).transform((n) => Math.min(n, 6)).optional();

const INPUTS = {
  check_boat_availability: z.object({ boat_id: ID, start_date: DATE, end_date: DATE }).strict(),
  get_boat_details: z.object({ boat_id: ID }).strict(),
  get_experience_details: z.object({ experience_id: ID }).strict(),
  list_boat_locations: z.object({}).strict(),
  search_boats: z
    .object({
      location: z.string().trim().max(80).optional(),
      boat_type: z.enum(BOAT_TYPES).optional(),
      rental_type: z.enum(RENTAL_TYPES).optional(),
      guests: NUM.pipe(z.number().int().min(1).max(500)).optional(),
      max_price: NUM.pipe(z.number().positive().max(100_000_000)).optional(),
      currency: z.enum(CURRENCIES).optional(),
      instant_booking_only: z.boolean().optional(),
      flexible_cancellation_only: z.boolean().optional(),
      limit: LIMIT,
    })
    .strict(),
  search_experiences: z
    .object({
      query: z.string().trim().max(80).optional(),
      category: z.enum(EXPERIENCE_CATEGORIES).optional(),
      max_price: NUM.pipe(z.number().positive().max(100_000_000)).optional(),
      limit: LIMIT,
    })
    .strict(),
} satisfies Record<ToolName, z.ZodTypeAny>;

export function isToolName(name: string): name is ToolName {
  return Object.prototype.hasOwnProperty.call(INPUTS, name);
}

/** Models sometimes send null or "" for a filter that was not mentioned: treat it as left out. */
function withoutEmpty(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input ?? {};
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null && value !== ""));
}

/**
 * Validates the model's input and runs the tool. Never throws: a failure
 * becomes an error result the model can read and recover from.
 */
export async function runTool(name: string, input: unknown, now = new Date()): Promise<ToolOutcome> {
  if (!isToolName(name)) return error(`Unknown tool "${name}".`);
  const parsed = INPUTS[name].safeParse(withoutEmpty(input));
  if (!parsed.success) {
    // The raw input goes back so the model can see what it sent (eager input
    // streaming means the API did not validate it).
    return error(JSON.stringify({ INVALID_INPUT: input ?? null, issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }));
  }
  const args = parsed.data as never;
  switch (name) {
    case "check_boat_availability":
      return checkBoatAvailability(args, now);
    case "get_boat_details":
      return getBoatDetails(args);
    case "get_experience_details":
      return getExperienceDetails(args);
    case "list_boat_locations":
      return listBoatLocations();
    case "search_boats":
      return searchBoats(args);
    case "search_experiences":
      return searchExperiences(args);
  }
}

// ---------------------------------------------------------------------------
// formatting helpers

const NUMBER_TR = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

export function money(amount: number, currency: string): string {
  return `${NUMBER_TR.format(amount)} ${currency === "TRY" ? "TL" : currency}`;
}

function clip(text: string | null | undefined, max: number): string | null {
  if (!text) return null;
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** Lower-case, Turkish-aware and without accents, so "cesme" finds "Çeşme". */
export function fold(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function json(value: unknown): string {
  return JSON.stringify(value);
}

function error(message: string): ToolOutcome {
  return { content: message, isError: true };
}

function boatTypeLabel(type: { key: string; label: string } | null | undefined): string | null {
  if (!type) return null;
  return BOAT_TYPE_TR[type.key] ?? type.label;
}

function priceLines(pricing: { listingModelKey: string; price: number; currency: string }[]): string[] {
  return pricing.map((p) => `${money(p.price, p.currency)} / ${PRICE_UNIT[p.listingModelKey] ?? p.listingModelKey}`);
}

// ---------------------------------------------------------------------------
// boats

export type BoatSummary = Awaited<ReturnType<typeof publicService.listPublicBoats>>["items"][number];

function boatCard(boat: {
  id: string;
  title: string | null;
  boatType: { key: string; label: string } | null;
  city: string | null;
  marina: string | null;
  capacity: number | null;
  pricing: { listingModelKey: string; price: number; currency: string }[];
  coverPhotoUrl: string | null;
  instantBooking: boolean;
  freeCancellationDays?: number | null;
  isSample?: boolean;
}): ChatCard {
  const cheapest = [...boat.pricing].sort((a, b) => a.price - b.price)[0];
  const subtitle = [boatTypeLabel(boat.boatType), boat.city ?? boat.marina, boat.capacity ? `${boat.capacity} kişi` : null]
    .filter(Boolean)
    .join(" · ");
  const badges: string[] = boat.isSample ? ["Örnek ilan"] : [];
  if (boat.instantBooking) badges.push("Anında rezervasyon");
  if (boat.freeCancellationDays === 1) badges.push("1 gün öncesine kadar ücretsiz iptal");
  return {
    kind: "boat",
    id: boat.id,
    url: `/listing/${boat.id}`,
    title: boat.title?.trim() || "Tekne ilanı",
    subtitle: subtitle || null,
    price: cheapest ? `${money(cheapest.price, cheapest.currency)} / ${PRICE_UNIT[cheapest.listingModelKey] ?? cheapest.listingModelKey}` : null,
    image: boat.coverPhotoUrl,
    badges,
  };
}

function matchesType(boat: Pick<BoatSummary, "boatType">, type: (typeof BOAT_TYPES)[number]): boolean {
  const key = boat.boatType?.key;
  if (type === "other") return !key || !KNOWN_TYPE_KEYS.has(key);
  return !!key && BOAT_TYPE_KEYS[type].includes(key);
}

export type BoatSearchArgs = z.infer<typeof INPUTS.search_boats>;

/** Words in "Kadıköy, İstanbul'da" that say nothing about the place. */
const PLACE_NOISE = new Set(["turkiye", "turkey", "civari", "cevresi", "yakini", "yakinlari", "bolgesi", "marina", "tekne", "da", "de", "ta", "te"]);

/** The place as typed, or word by word ("Kadıköy, İstanbul", "Istanbul'da"). */
function placeWords(location: string): string[] {
  return fold(location)
    .replace(/['’`]\S*/g, "")
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !PLACE_NOISE.has(word));
}

/** The search_boats filters, applied to the public boat list. */
export function filterBoats<T extends BoatSummary>(items: T[], args: BoatSearchArgs): T[] {
  const currency = args.currency ?? "TRY";
  const where = args.location ? fold(args.location) : null;
  const words = args.location ? placeWords(args.location) : [];
  const kept = items.filter((boat) => {
    if (where) {
      const haystack = fold([boat.city, boat.marina, boat.country, boat.title].filter(Boolean).join(" "));
      if (!haystack.includes(where) && !(words.length > 0 && words.every((word) => haystack.includes(word)))) return false;
    }
    if (args.boat_type && !matchesType(boat, args.boat_type)) return false;
    if (args.rental_type && !boat.listingModels.some((m) => m.key === args.rental_type)) return false;
    if (args.guests && !(boat.capacity && boat.capacity >= args.guests)) return false;
    if (args.instant_booking_only && !boat.instantBooking) return false;
    if (args.flexible_cancellation_only && boat.cancellationPolicy !== "flexible") return false;
    if (args.max_price !== undefined) {
      const prices = boat.pricing.filter(
        (p) => p.currency === currency && (!args.rental_type || p.listingModelKey === args.rental_type)
      );
      if (!prices.some((p) => p.price <= args.max_price!)) return false;
    }
    return true;
  });
  // For a group, the closest fit first: 8 people see 8-person boats before 60-person ones.
  return args.guests ? kept.sort((a, b) => (a.capacity ?? 0) - (b.capacity ?? 0)) : kept;
}

async function searchBoats(args: BoatSearchArgs): Promise<ToolOutcome> {
  const { items } = await publicService.listPublicBoats({ limit: BOAT_SEARCH_POOL });
  const currency = args.currency ?? "TRY";
  // Örnek ilanlar gerçek tekne değildir: yalnızca gerçek sonuç yoksa, "Örnek ilan" etiketiyle gösterilir.
  const real = items.filter((b) => !b.isSample);
  const matches = filterBoats(real, args);
  const samples = matches.length === 0 ? filterBoats(items.filter((b) => b.isSample), args) : [];
  if (samples.length > 0) {
    const listUrl = args.location && samples[0]!.city ? `/tekne-kiralama?city=${encodeURIComponent(samples[0]!.city)}` : "/tekne-kiralama";
    const picked = samples.slice(0, args.limit ?? 4);
    return {
      content: json({
        total_matches: 0,
        sample_listings: picked.map((boat) => ({
          url: `/listing/${boat.id}`,
          title: boat.title,
          type: boatTypeLabel(boat.boatType),
          city: boat.city,
          marina: boat.marina,
          capacity: boat.capacity,
        })),
        list_page: listUrl,
        note: "No bookable boat matches this request right now. Only SAMPLE listings match; they are shown to the user as cards labelled 'Örnek ilan'. They are not real boats and cannot be booked: say that plainly, do not quote their prices as offers. This result is final for these criteria: answer now, do not search again with other filters.",
      }),
      cards: picked.map(boatCard),
    };
  }

  const shown = matches.slice(0, args.limit ?? 4);
  const boats = shown.map((boat) => ({
    id: boat.id,
    url: `/listing/${boat.id}`,
    title: boat.title,
    type: boatTypeLabel(boat.boatType),
    city: boat.city,
    marina: boat.marina,
    capacity: boat.capacity,
    cabins: boat.cabinCount,
    berths: boat.berths ?? null,
    length_m: boat.length,
    year: boat.productionYear,
    brand_model: [boat.brand, boat.model].filter(Boolean).join(" ") || null,
    crew: boat.crewCount ?? null,
    rental_types: boat.listingModels.map((m) => RENTAL_TR[m.key] ?? m.label),
    prices: priceLines(boat.pricing),
    instant_booking: boat.instantBooking,
    free_cancellation: boat.freeCancellationDays ? `turdan ${boat.freeCancellationDays} gün öncesine kadar` : null,
    amenities: boat.amenities.slice(0, 8).map((a) => a.label),
  }));

  const note =
    matches.length === 0
      ? real.length === 0
        ? "There are no bookable boats on Ahoy right now. Answer now; do not search again."
        : "No bookable boat matches these filters. Say so and suggest which filter to relax; do not repeat the search unless the user changes the request."
      : args.max_price !== undefined
        ? `Price filter compared ${currency} prices only; boats priced in other currencies were left out.`
        : undefined;

  return {
    content: json({ total_matches: matches.length, shown: boats.length, boats, note }),
    cards: shown.map(boatCard),
  };
}

function ruleText(rules: Record<string, unknown>, key: string): string | null {
  const value = rules[key];
  if (value === null || value === undefined || value === false) return null;
  const text = String(value).trim();
  return text || null;
}

function boatFeature(boat: SerializedBoatDTO, key: string): string | null {
  return boat.features.find((f) => f.key === key)?.value?.trim() || null;
}

/** A boat by its id, its listing number, or the 8-character reference in listing addresses. */
function loadBoat(id: string) {
  return publicService.isListingRef(id) ? publicService.getPublicBoatByRef(id) : publicService.getPublicBoat(id);
}

async function getBoatDetails(args: z.infer<typeof INPUTS.get_boat_details>): Promise<ToolOutcome> {
  const boat = (await loadBoat(args.boat_id)) as (SerializedBoatDTO & { owner?: { name: string | null } | null }) | null;
  if (!boat) return error("No published boat has this id. It may have been unpublished, or the id is wrong.");

  const rules = (boat.structuredRules ?? {}) as Record<string, string | boolean | number | null>;
  const included: string[] = [];
  const extraFees: string[] = [];
  for (const group of INCLUDED_FEE_FIELD_GROUPS) {
    const { mode, fee } = readIncludedFeePair(rules as Record<string, string | boolean>, group.includedKey, group.notIncludedKey);
    if (mode === "included") included.push(group.label);
    else if (mode === "not_included") extraFees.push(fee.trim() ? `${group.label}: ${fee.trim()}` : group.label);
  }

  const house: string[] = [];
  if (typeof rules.outside_food_drink_allowed === "boolean")
    house.push(`Dışarıdan yiyecek-içecek ${rules.outside_food_drink_allowed ? "serbest" : "yasak"}`);
  if (typeof rules.alcohol_allowed === "boolean") house.push(`Alkol ${rules.alcohol_allowed ? "serbest" : "yasak"}`);
  if (rules.smoking_outdoor_only === true) house.push("Sigara yalnızca açık alanda");
  if (rules.not_permitted === true) house.push("Evcil hayvan kabul edilmiyor");
  else if (rules.welcome_at_no_additional_charge === true) house.push("Evcil hayvan ücretsiz kabul ediliyor");
  else if (rules.welcome_at_additional_charge) house.push("Evcil hayvan ek ücretle kabul ediliyor");

  const cancellation = cancellationTerms(rules);
  const hourPrices = istanbulHourPriceList(rules);
  const serviceFee = istanbulServiceFee(rules);
  const deposit = ruleText(rules, "deposit_type_payment_before");
  const city = boatFeature(boat, "city");
  const marina = boatFeature(boat, "marina");
  const capacity = Number(boatFeature(boat, "capacity")) || null;
  const instantBooking = boat.approvalType === "INSTANT";

  const details = {
    id: boat.id,
    listing_number: boat.listingNo ?? null,
    url: `/listing/${boat.id}`,
    // Örnek ilan: asistan bunu gerçek, kiralanabilir bir tekne gibi anlatmamalı.
    ...(isSampleListing(boat.structuredRules)
      ? { sample_listing: "This is a SAMPLE listing added by Ahoy Boat to show how the site works. It is not a real boat: it cannot be booked or messaged. Say so plainly." }
      : {}),
    title: boat.title,
    type: boatTypeLabel(boat.boatType),
    location: { city, marina, country: boatFeature(boat, "country") },
    capacity,
    cabins: boatFeature(boat, "number_of_cabins_for_customer_without_crew"),
    berths: boatFeature(boat, "maximum_sleeps_berths"),
    crew: boatFeature(boat, "number_of_crew_members"),
    length_m: boatFeature(boat, "length_ft_m"),
    year: boatFeature(boat, "year_of_manufacture"),
    brand_model: brandModelText(boatFeature(boat, "manufacturer_brand"), boatFeature(boat, "model")),
    engine_hp: boatFeature(boat, "total_engine_power_hp"),
    description: clip(boat.description, 700),
    rental_types_and_prices: boat.pricing.map((p) => ({
      type: RENTAL_TR[p.listingModelKey] ?? p.listingModelLabel,
      price: `${money(p.price, p.currency)} / ${PRICE_UNIT[p.listingModelKey] ?? p.listingModelKey}`,
    })),
    instant_booking: instantBooking,
    ...(hourPrices.length > 0
      ? { total_price_by_duration: hourPrices.map((p) => `${p.hours} saat: ${money(p.price, "TRY")}`) }
      : {}),
    ...(serviceFee === null ? {} : { service_fee: serviceFee.charged ? `${istanbulServiceFeeText(serviceFee) ?? "var"}, misafir isterse rezervasyonda ekstralardan ekler` : "yok" }),
    cancellation_policy: cancellation && cancellationSentence(cancellation),
    payment: deposit ? DEPOSIT_TR[deposit] ?? deposit : "talep onaylandıktan sonra",
    check_in_out: {
      stay: [ruleText(rules, "check_in"), ruleText(rules, "check_out")],
      day_rental: [ruleText(rules, "check_in_time_day_rental"), ruleText(rules, "check_out_time_day_rental")],
      weekly_change_day: ruleText(rules, "weekly_check_in_out_day"),
    },
    minimum_rental: ruleText(rules, "min_rental_duration"),
    included_in_price: included,
    paid_separately: extraFees,
    house_rules: house,
    amenities: boat.amenities.filter((a) => a.isIncluded).map((a) => a.label).slice(0, 30),
    paid_amenities: boat.amenities
      .filter((a) => a.isExtra)
      .map((a) => (a.extraPrice ? `${a.label} (${money(a.extraPrice, a.currency ?? "").trim()})` : a.label))
      .slice(0, 15),
    extras: boat.extras.slice(0, 15).map((e) => `${e.name}: ${money(e.price, e.currency)}`),
    services: currentMenuNames(ruleText(rules, "services_dj_photoshoot_decoration_birthday_laser_show_etc") ?? "") || null,
    captain_rules_text: clip(boat.rulesText, 500),
    check_in_notes: clip(boat.checkInNotes, 300),
    check_out_notes: clip(boat.checkOutNotes, 300),
    captain_first_name: boat.owner?.name ?? null,
    documents_on_file: boat.documents.map((d) => istanbulDocumentLabel(rules, d.documentTypeKey) ?? d.documentTypeLabel),
  };

  return {
    content: json(details),
    cards: [
      boatCard({
        id: boat.id,
        title: boat.title,
        boatType: boat.boatType,
        city,
        marina,
        capacity,
        pricing: boat.pricing,
        coverPhotoUrl: boat.photos.find((p) => p.isCover)?.publicUrl ?? boat.photos[0]?.publicUrl ?? null,
        instantBooking,
        freeCancellationDays: cancellation?.freeDays,
      }),
    ],
  };
}

const DAY_MS = 86_400_000;

async function checkBoatAvailability(args: z.infer<typeof INPUTS.check_boat_availability>, now: Date): Promise<ToolOutcome> {
  const { start_date: start, end_date: end } = args;
  if (end < start) return error("end_date is before start_date.");
  const today = istanbulDate(now);
  if (start < today) return error(`start_date is in the past (today is ${today}).`);
  if (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`) > 2 * 365 * DAY_MS) {
    return error("Dates more than two years ahead cannot be requested.");
  }

  const boat = await prisma.boat.findFirst({
    where: { ...(publicService.isListingRef(args.boat_id) ? publicService.whereListingRef(args.boat_id) : { id: args.boat_id }), status: "ACTIVE" },
    select: { id: true, title: true },
  });
  if (!boat) return error("No published boat has this id.");

  const blocked = await getAvailability(boat.id);
  // Same rule as the listing calendar: whole days, both ends included.
  const conflicts = blocked
    .map((range) => ({ start: range.startDate.slice(0, 10), end: range.endDate.slice(0, 10) }))
    .filter((range) => range.start <= end && range.end >= start);

  return {
    content: json({
      boat: { id: boat.id, title: boat.title, url: `/listing/${boat.id}` },
      requested: { start, end },
      available: conflicts.length === 0,
      booked_ranges_overlapping: conflicts,
      note: "Pre-check against the listing calendar only. The booking is confirmed when the captain approves the request, unless the boat has instant booking.",
    }),
  };
}

async function listBoatLocations(): Promise<ToolOutcome> {
  const { items } = await publicService.listPublicBoats({ limit: BOAT_SEARCH_POOL });
  const real = new Map<string, number>();
  const sampleOnly = new Set<string>();
  for (const boat of items) {
    if (!boat.city) continue;
    if (boat.isSample) sampleOnly.add(boat.city);
    else real.set(boat.city, (real.get(boat.city) ?? 0) + 1);
  }
  const url = (city: string) => `/tekne-kiralama?city=${encodeURIComponent(city)}`;
  return {
    content: json({
      locations: [...real].sort((a, b) => b[1] - a[1]).map(([place, boats]) => ({ place, boats, url: url(place) })),
      total_boats: [...real.values()].reduce((sum, n) => sum + n, 0),
      places_with_sample_listings_only: [...sampleOnly].filter((city) => !real.has(city)).map((place) => ({ place, url: url(place) })),
      note: "Sample listings are not real boats and cannot be booked.",
    }),
  };
}

// ---------------------------------------------------------------------------
// experiences

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function minutesLabel(minutes: number): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} saat ${m} dakika`;
  return h ? `${h} saat` : `${m} dakika`;
}

function policyLabel(policy: string | null | undefined): string | null {
  if (!policy) return null;
  return (CANCELLATION_POLICY_LABELS as Record<string, string>)[policy] ?? policy;
}

function priceUnit(pricingType: string | null | undefined): string {
  return pricingType === "PER_GROUP" ? "grup başı" : "kişi başı";
}

async function searchExperiences(args: z.infer<typeof INPUTS.search_experiences>): Promise<ToolOutcome> {
  const { items } = await publicService.listPublicExperiences({ category: args.category, limit: EXPERIENCE_SEARCH_POOL });
  const words = args.query ? fold(args.query).split(/\s+/).filter((w) => w.length > 1) : [];

  const matches = items.filter((exp) => {
    if (args.max_price !== undefined && exp.basePrice > args.max_price) return false;
    if (words.length) {
      const haystack = fold([exp.title, exp.shortDescription, exp.meetingPoint].filter(Boolean).join(" "));
      if (!words.some((w) => haystack.includes(w))) return false;
    }
    return true;
  });

  const shown = matches.slice(0, args.limit ?? 4);
  const experiences = shown.map((exp) => ({
    id: exp.id,
    url: `/deneyimler/${exp.id}`,
    title: exp.title,
    category: exp.category ? EXPERIENCE_CATEGORY_LABELS[exp.category] : null,
    summary: clip(exp.shortDescription, 220),
    duration: minutesLabel(exp.durationMinutes),
    meeting_point: exp.meetingPoint || null,
    price: `${money(exp.basePrice, exp.currency)} ${priceUnit(exp.pricingType)}`,
    max_participants: exp.maxParticipants,
    languages: exp.languages ?? [],
    cancellation: policyLabel(exp.cancellationPolicy),
  }));

  const note =
    items.length === 0
      ? "No experiences are published on Ahoy right now. The 'Örnek deneyim' cards on /deneyimler are samples and cannot be booked."
      : matches.length === 0
        ? `None of the ${items.length} published experiences match.`
        : "Experience requests are sent through the WhatsApp support line from the experience page.";

  return {
    content: json({ total_matches: matches.length, shown: experiences.length, experiences, note }),
    cards: shown.map((exp) => ({
      kind: "experience" as const,
      id: exp.id,
      url: `/deneyimler/${exp.id}`,
      title: exp.title,
      subtitle: [exp.category ? EXPERIENCE_CATEGORY_LABELS[exp.category] : null, minutesLabel(exp.durationMinutes), exp.meetingPoint || null]
        .filter(Boolean)
        .join(" · ") || null,
      price: `${money(exp.basePrice, exp.currency)} ${priceUnit(exp.pricingType)}`,
      image: exp.coverPhotoUrl || null,
      badges: [],
    })),
  };
}

async function getExperienceDetails(args: z.infer<typeof INPUTS.get_experience_details>): Promise<ToolOutcome> {
  if (args.experience_id.startsWith("ornek-")) {
    return error("This is a sample experience ('Örnek deneyim'): it only shows what experiences will look like, is not real and cannot be booked.");
  }
  // Experience ids are UUIDs; anything else would make the database query fail.
  if (!UUID.test(args.experience_id)) return error("No published experience has this id.");
  const exp = (await publicService.getPublicExperience(args.experience_id)) as Partial<ExperienceDTO> | null;
  if (!exp || !exp.id) return error("No published experience has this id. It may have been unpublished.");

  const details = {
    id: exp.id,
    url: `/deneyimler/${exp.id}`,
    title: exp.title,
    category: exp.category ? EXPERIENCE_CATEGORY_LABELS[exp.category] : null,
    summary: clip(exp.shortDescription, 300),
    description: clip(exp.fullDescription, 900),
    highlights: (exp.highlights ?? []).slice(0, 8),
    included: (exp.included ?? []).slice(0, 12),
    not_included: (exp.notIncluded ?? []).slice(0, 12),
    to_bring: (exp.toBring ?? []).slice(0, 10),
    know_before_you_go: (exp.knowBeforeYouGo ?? []).slice(0, 10),
    not_allowed: (exp.notAllowed ?? []).slice(0, 10),
    difficulty: exp.difficultyLevel ? EXPERIENCE_DIFFICULTY_LEVEL_LABELS[exp.difficultyLevel] : null,
    duration: minutesLabel(exp.durationMinutes ?? 0),
    meeting_point: exp.meetingPoint || null,
    meeting_time: exp.meetingTime || null,
    end_point: exp.isSameEndPoint ? "Başlangıç noktası" : exp.endPoint || null,
    languages: exp.languages ?? [],
    group_size: { min: exp.minParticipants ?? null, max: exp.maxParticipants ?? null },
    min_age: exp.minAge ?? null,
    pickup: exp.pickupOffered
      ? {
          areas: exp.pickupAreas ?? null,
          radius: exp.pickupZone
            ? `${exp.pickupZone.label === null ? "Buluşma noktasının" : exp.pickupZone.label || "Seçilen merkezin"} ${exp.pickupZone.radiusKm} km çevresi`
            : null,
          fee: exp.pickupFee ? money(exp.pickupFee, exp.currency ?? "") : "ücretsiz",
        }
      : null,
    price: exp.basePrice !== undefined ? `${money(exp.basePrice, exp.currency ?? "")} ${priceUnit(exp.pricingType)}` : null,
    child_discount_percent: exp.childDiscountPercent ?? null,
    // Ages outside these ranges pay the per-person price above.
    prices_by_age:
      exp.pricingType === "PER_GROUP"
        ? []
        : (exp.ageGroups ?? []).map((g) => `${ageRangeText(g)} yaş: ${g.price ? money(g.price, exp.currency ?? "") : "ücretsiz"}`),
    seasonal_prices: (exp.seasonalPricingRules ?? []).length > 0,
    cancellation: policyLabel(exp.cancellationPolicy),
    cancellation_text: clip(exp.cancellationPolicyText, 400),
    refund_tiers: (exp.cancellationTiers ?? []).map((t) => `${t.daysBefore} gün öncesine kadar %${t.refundPercent} iade`),
    accessibility: clip(exp.accessibilityInfo, 300),
    how_to_request: "Talep, deneyim sayfasındaki 'WhatsApp ile talep gönder' düğmesiyle WhatsApp destek hattına gider; bu aşamada ödeme yapılmaz.",
  };

  return {
    content: json(details),
    cards: [
      {
        kind: "experience",
        id: exp.id,
        url: `/deneyimler/${exp.id}`,
        title: exp.title ?? "Deneyim",
        subtitle: [details.category, details.duration, details.meeting_point].filter(Boolean).join(" · ") || null,
        price: details.price,
        image: exp.coverPhotoUrl || null,
        badges: [],
      },
    ],
  };
}

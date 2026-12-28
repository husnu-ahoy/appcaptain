import { createHash } from "node:crypto";
import {
  FUEL_EXCLUDED_NOTE,
  FUEL_INCLUDED_NOTE,
  INCLUDED_FEE_FIELD_GROUPS,
  isIstanbulBoat,
  isReadyIstanbulOffer,
  SERVICE_FEE_OFFER_ID,
  istanbulBookableOffers,
  readIncludedFeePair,
  readIstanbulProfile,
  TRANSLATION_LIMITS,
  type ExperienceDTO,
  type SerializedBoatDTO,
} from "@ahoy/shared";

/**
 * What a listing says in Turkish, field by field, and how a translation is put back.
 *
 * Titles and descriptions have fixed keys: while a changed one waits for its new translation the
 * page keeps the previous one, so its address and search result do not jump back and forth. Every
 * other text (a rule, an extra's name, a list line) is keyed by the text itself: a changed rule can
 * never be shown with the old rule's translation.
 */

export interface StoredField {
  text: string;
  /** Hash of the Turkish text (or, for the search texts, of everything they summarise). */
  source: string;
  /** Written by the team: the automatic translation leaves it alone. */
  manual?: boolean;
}
export type StoredFields = Record<string, StoredField>;

export interface SourceField {
  key: string;
  /** For the admin panel. */
  label: string;
  text: string;
  hash: string;
  /** What the model is told the text is. */
  role: string;
}

export interface ListingSource {
  fields: SourceField[];
  /** The title and description the search texts are written from; `hash` covers both. */
  meta: { hash: string; facts: string[] };
  /** Keys that must be translated before the page is shown in the other language. */
  required: string[];
}

export const META_TITLE = "meta.title";
export const META_DESCRIPTION = "meta.description";
export const META_KEYS = [META_TITLE, META_DESCRIPTION] as const;

export const hashText = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

const clean = (value: unknown) => (typeof value === "string" ? value.trim() : "");
/** "1500", "₺2.000", "12:00": nothing to translate. */
const hasWords = (text: string) => /\p{L}{2,}/u.test(text.replace(/\b(TL|TRY|EUR|USD)\b/gi, ""));
const textKey = (text: string) => `t:${hashText(text)}`;

/** Values the captain picks from a list; the website has them in every language (lib/boatFormat.ts ruleValue). */
const LISTED_RULE_VALUES = new Set([FUEL_INCLUDED_NOTE, FUEL_EXCLUDED_NOTE, "Yok"]);

const SERVICES_KEY = "services_dj_photoshoot_decoration_birthday_laser_show_etc";
const PET_FEE_KEY = "welcome_at_additional_charge";

class Collector {
  readonly fields: SourceField[] = [];
  private readonly seen = new Set<string>();

  add(key: string | null, label: string, role: string, value: unknown) {
    const text = clean(value);
    if (!text || (key === null && !hasWords(text))) return;
    const k = key ?? textKey(text);
    if (this.seen.has(k)) return;
    this.seen.add(k);
    this.fields.push({ key: k, label, role, text, hash: hashText(text) });
  }
}

function finish(c: Collector, prose: string[], facts: string[]): ListingSource {
  const written = c.fields.filter((f) => prose.includes(f.key));
  return {
    fields: c.fields,
    meta: { hash: hashText([...written.map((f) => f.text), ...facts].join("\u0000")), facts },
    required: written.map((f) => f.key),
  };
}

/** Free-text answers inside structuredRules that the listing page shows. */
function boatRuleTexts(rules: Record<string, unknown>, istanbul: boolean): Array<{ key: string; label: string; text: string }> {
  const out: Array<{ key: string; label: string; text: string }> = [];
  const add = (key: string, label: string) => {
    const text = clean(rules[key]);
    if (text && !LISTED_RULE_VALUES.has(text)) out.push({ key, label, text });
  };
  add("boat_rules_and_policies", "Tekne kuralları");
  add("fuel_cost", "Yakıt notu");
  for (const g of INCLUDED_FEE_FIELD_GROUPS) {
    const { mode } = readIncludedFeePair(rules as Record<string, string | boolean>, g.includedKey, g.notIncludedKey);
    if (mode === "not_included") add(g.notIncludedKey, g.label);
  }
  add(PET_FEE_KEY, "Evcil hayvan ücreti");
  // Istanbul boats: this line only repeats the names of the offers, handled one by one below.
  if (!istanbul) add(SERVICES_KEY, "Ek hizmetler");
  return out;
}

const rulesOf = (boat: SerializedBoatDTO) => (boat.structuredRules ?? {}) as Record<string, unknown>;

/** Istanbul menus, packages and extras the captain named; the ready ones are in the website's own language files. */
function ownOfferTexts(boat: SerializedBoatDTO): string[] {
  if (!isIstanbulBoat(boat.structuredRules)) return [];
  return istanbulBookableOffers(readIstanbulProfile(boat.structuredRules))
    .filter((o) => o.id !== SERVICE_FEE_OFFER_ID && !isReadyIstanbulOffer(o.name))
    .flatMap((o) => [o.name, o.description]);
}

export function boatSource(boat: SerializedBoatDTO): ListingSource {
  const c = new Collector();
  c.add("title", "Başlık", "listing title", boat.title);
  c.add("description", "Açıklama", "listing description", boat.description);
  c.add(null, "Kurallar", "boat rules", boat.rulesText);
  c.add(null, "Biniş notları", "boarding notes", boat.checkInNotes);
  c.add(null, "İniş notları", "disembarking notes", boat.checkOutNotes);
  for (const r of boatRuleTexts(rulesOf(boat), isIstanbulBoat(boat.structuredRules))) c.add(null, r.label, "rule or fee note", r.text);
  for (const e of boat.extras) {
    c.add(null, "Ekstra", "name of a paid extra", e.name);
    c.add(null, "Ekstra açıklaması", "description of a paid extra", e.description);
  }
  for (const text of ownOfferTexts(boat)) c.add(null, "Menü, paket ve ekstra", "name or description of a menu, package or extra", text);

  const feature = (key: string) => clean(boat.features.find((f) => f.key === key)?.value);
  const facts = [
    boat.boatType ? `Boat type: ${boat.boatType.key.replace(/_/g, " ")}` : "",
    feature("city") ? `City: ${feature("city")}` : "",
    feature("capacity") ? `Guests: up to ${feature("capacity")}` : "",
  ].filter(Boolean);
  return finish(c, ["title", "description"], facts);
}

const EXPERIENCE_LISTS = [
  ["highlights", "Öne çıkanlar", "highlight of the experience"],
  ["included", "Fiyata dahil", "included in the price"],
  ["notIncluded", "Fiyata dahil değil", "not included in the price"],
  ["notAllowed", "İzin verilmeyenler", "not allowed"],
  ["toBring", "Yanında getir", "what to bring"],
  ["knowBeforeYouGo", "Bilmen gerekenler", "what to know before you go"],
  ["requiredEquipment", "Gerekli ekipman", "required equipment"],
] as const;

export function experienceSource(e: ExperienceDTO): ListingSource {
  const c = new Collector();
  c.add("title", "Başlık", "experience title", e.title);
  c.add("shortDescription", "Kısa açıklama", "one-sentence summary", e.shortDescription);
  c.add("fullDescription", "Açıklama", "experience description", e.fullDescription);
  for (const [key, label, role] of EXPERIENCE_LISTS) for (const line of e[key]) c.add(null, label, role, line);
  for (const s of e.planSteps ?? []) {
    c.add(null, "Adım", "step of what guests will do", s.title);
    c.add(null, "Adım açıklaması", "short description of a step", s.text);
  }
  c.add(null, "Erişilebilirlik", "accessibility note", e.accessibilityInfo);
  c.add(null, "İptal koşulu notu", "cancellation terms", e.cancellationPolicyText);
  c.add(null, "Transfer bölgeleri", "pickup areas", e.pickupAreas);
  for (const r of e.seasonalPricingRules) c.add(null, "Sezon adı", "name of a price season", r.label);
  // Meeting and end points stay in Turkish: they are addresses, looked up on a map or shown to a driver.
  const facts = [
    e.category ? `Category: ${e.category.toLowerCase().replace(/_/g, " ")}` : "",
    e.meetingPoint ? `Meeting point: ${e.meetingPoint}` : "",
  ].filter(Boolean);
  return finish(c, ["title", "shortDescription", "fullDescription"], facts);
}

/* ------------------------------- state ------------------------------- */

export interface PendingWork {
  fields: SourceField[];
  metaTitle: boolean;
  metaDescription: boolean;
}

/** What still has to be translated; a text the team wrote is never on the list. */
export function pendingWork(source: ListingSource, stored: StoredFields): PendingWork {
  const stale = (key: string, hash: string) => !stored[key] || (!stored[key].manual && stored[key].source !== hash);
  const hasTitle = source.fields.some((f) => f.key === "title");
  return {
    fields: source.fields.filter((f) => stale(f.key, f.hash)),
    metaTitle: hasTitle && stale(META_TITLE, source.meta.hash),
    metaDescription: hasTitle && stale(META_DESCRIPTION, source.meta.hash),
  };
}

export const isDone = (w: PendingWork) => w.fields.length === 0 && !w.metaTitle && !w.metaDescription;

/** The translated title once title and descriptions exist in the other language, otherwise null. */
export function usableTitle(source: ListingSource, stored: StoredFields): string | null {
  if (!source.required.includes("title") || source.required.some((key) => !stored[key]?.text)) return null;
  return stored.title!.text;
}

/** Drops translations of texts the listing no longer has. */
export function prune(source: ListingSource, stored: StoredFields): StoredFields {
  const keep = new Set<string>([...source.fields.map((f) => f.key), ...META_KEYS]);
  return Object.fromEntries(Object.entries(stored).filter(([key]) => keep.has(key)));
}

/** jsonb from the database; anything unexpected is ignored. */
export function readFields(raw: unknown): StoredFields {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: StoredFields = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const v = value as Partial<StoredField> | null;
    if (v && typeof v.text === "string" && v.text && typeof v.source === "string") {
      out[key] = { text: v.text, source: v.source, ...(v.manual === true ? { manual: true } : {}) };
    }
  }
  return out;
}

/* ------------------------------- apply ------------------------------- */

const prose = (stored: StoredFields, key: string, original: string) => (original.trim() ? (stored[key]?.text ?? original) : original);
const short = (stored: StoredFields, original: string) => stored[textKey(original.trim())]?.text ?? original;
const shortOrNull = (stored: StoredFields, original: string | null) => (original === null ? null : short(stored, original));

type BoatTexts = Pick<
  SerializedBoatDTO,
  "title" | "description" | "rulesText" | "checkInNotes" | "checkOutNotes" | "structuredRules" | "extras"
>;

/** The boat with its texts in the other language, plus `offerTexts` for the captain's own menus and packages. */
export function applyToBoat<T extends BoatTexts>(boat: T, stored: StoredFields) {
  const rules = rulesOf(boat as unknown as SerializedBoatDTO);
  const istanbul = isIstanbulBoat(boat.structuredRules);
  const translated = Object.fromEntries(boatRuleTexts(rules, istanbul).map((r) => [r.key, short(stored, r.text)]));
  // Offer names stay as they are: the booking and the ready menus' contents are found by them.
  const offerTexts: Record<string, string> = {};
  for (const text of ownOfferTexts(boat as unknown as SerializedBoatDTO)) {
    const original = text.trim();
    const other = stored[textKey(original)]?.text;
    if (original && other) offerTexts[original] = other;
  }
  return {
    ...boat,
    title: boat.title === null ? null : prose(stored, "title", boat.title),
    description: boat.description === null ? null : prose(stored, "description", boat.description),
    rulesText: shortOrNull(stored, boat.rulesText),
    checkInNotes: shortOrNull(stored, boat.checkInNotes),
    checkOutNotes: shortOrNull(stored, boat.checkOutNotes),
    structuredRules: boat.structuredRules ? { ...boat.structuredRules, ...translated } : boat.structuredRules,
    extras: boat.extras.map((e) => ({ ...e, name: short(stored, e.name), description: shortOrNull(stored, e.description) })),
    ...(Object.keys(offerTexts).length > 0 ? { offerTexts } : {}),
  };
}

type ExperienceTexts = Pick<
  ExperienceDTO,
  | "title"
  | "shortDescription"
  | "fullDescription"
  | "accessibilityInfo"
  | "cancellationPolicyText"
  | "pickupAreas"
  | "seasonalPricingRules"
  | "planSteps"
  | (typeof EXPERIENCE_LISTS)[number][0]
>;

export function applyToExperience<T extends ExperienceTexts>(e: T, stored: StoredFields): T {
  const lists = Object.fromEntries(EXPERIENCE_LISTS.map(([key]) => [key, e[key].map((line) => short(stored, line))]));
  return {
    ...e,
    ...lists,
    title: prose(stored, "title", e.title),
    shortDescription: prose(stored, "shortDescription", e.shortDescription),
    fullDescription: prose(stored, "fullDescription", e.fullDescription),
    accessibilityInfo: shortOrNull(stored, e.accessibilityInfo),
    cancellationPolicyText: shortOrNull(stored, e.cancellationPolicyText),
    pickupAreas: shortOrNull(stored, e.pickupAreas),
    seasonalPricingRules: e.seasonalPricingRules.map((r) => ({ ...r, label: short(stored, r.label) })),
    planSteps: (e.planSteps ?? []).map((s) => ({ ...s, title: short(stored, s.title), text: shortOrNull(stored, s.text) })),
  };
}

/** List cards show the title and the (short) description only. */
export const applyToCard = (stored: StoredFields, key: "title" | "description" | "shortDescription", original: string | null) =>
  original === null ? null : prose(stored, key, original);

/** The search texts, when they exist. */
export function metaOf(stored: StoredFields): { metaTitle?: string; metaDescription?: string } {
  const title = stored[META_TITLE]?.text;
  const description = stored[META_DESCRIPTION]?.text;
  return { ...(title ? { metaTitle: title } : {}), ...(description ? { metaDescription: description } : {}) };
}

export const fieldLimit = (key: string) =>
  key === META_TITLE
    ? TRANSLATION_LIMITS.metaTitle
    : key === META_DESCRIPTION
      ? TRANSLATION_LIMITS.metaDescription
      : key === "title"
        ? TRANSLATION_LIMITS.title
        : TRANSLATION_LIMITS.field;

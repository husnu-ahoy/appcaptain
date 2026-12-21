import { z } from "zod";

/**
 * Destinations: places customers look for ("Bodrum", "Bebek"), with a page at
 * /tekne-kiralama/{slug}. Shared by the API (validation), the admin panel (form)
 * and the web (page texts and their defaults).
 */

export const DESTINATION_LOCALES = ["tr", "en"] as const;
export type DestinationLocale = (typeof DESTINATION_LOCALES)[number];

export const DESTINATION_KINDS = ["REGION", "PROVINCE", "DISTRICT", "NEIGHBORHOOD", "MARINA"] as const;
export type DestinationKind = (typeof DESTINATION_KINDS)[number];

export const DESTINATION_KIND_LABELS: Record<DestinationKind, string> = {
  REGION: "Bölge",
  PROVINCE: "İl",
  DISTRICT: "İlçe / kasaba",
  NEIGHBORHOOD: "Semt / mahalle",
  MARINA: "Marina / liman",
};

export const DESTINATION_LIMITS = {
  name: 80,
  subtitle: 80,
  title: 90,
  intro: 600,
  body: 20000,
  /** Search engines show about this many characters. */
  seoTitle: 70,
  seoDescription: 170,
  radiusKm: 300,
  /** Vertices in a drawn area, all rings together. */
  vertices: 5000,
  /** Questions and answers on one page, and their lengths. */
  faqItems: 10,
  faqQuestion: 200,
  faqAnswer: 800,
  /** The name with a Turkish case ending: "Kandilli'de", "Eminönü'nden". */
  nameCase: 90,
} as const;

/** a-z, 0-9 and single hyphens, as in the database check. */
export const DESTINATION_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const TR_ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** "Çeşme Marina" → "cesme-marina" (Turkish letters first, then any other accents). */
export function slugifyDestination(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüâîû]/g, (ch) => TR_ASCII[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** One question and its answer, shown on the page and marked up as FAQPage. */
export const destinationFaqItemSchema = z.object({
  q: z.string().trim().min(5, "Soru en az 5 karakter olmalı").max(DESTINATION_LIMITS.faqQuestion),
  a: z.string().trim().min(5, "Cevap en az 5 karakter olmalı").max(DESTINATION_LIMITS.faqAnswer),
});
export type DestinationFaqItem = z.infer<typeof destinationFaqItemSchema>;

export const destinationLocaleSchema = z.object({
  /** "Göcek" */
  name: z.string().trim().min(2, "Ad en az 2 karakter olmalı").max(DESTINATION_LIMITS.name),
  /** Under the name on cards: "Muğla", "Beşiktaş, İstanbul". */
  subtitle: optionalText(DESTINATION_LIMITS.subtitle),
  /** Page heading; default "{name} tekne kiralama". */
  title: optionalText(DESTINATION_LIMITS.title),
  /** A short paragraph under the heading. */
  intro: optionalText(DESTINATION_LIMITS.intro),
  /**
   * The longer text further down. Blank lines separate paragraphs; a line may
   * start with "## " (heading), "### " (subheading) or "- " (list item). No HTML.
   */
  body: optionalText(DESTINATION_LIMITS.body),
  seoTitle: optionalText(DESTINATION_LIMITS.seoTitle),
  seoDescription: optionalText(DESTINATION_LIMITS.seoDescription),
  /**
   * Turkish only: the name in the locative ("Kandilli'de") and ablative
   * ("Kandilli'den") for headings. Empty means the regular rule; set them for
   * names the rule gets wrong, such as "Eminönü'nde" or "Anadolu Hisarı'ndan".
   */
  nameIn: optionalText(DESTINATION_LIMITS.nameCase),
  nameFrom: optionalText(DESTINATION_LIMITS.nameCase),
  /** Questions and answers under the text. */
  faq: z
    .array(destinationFaqItemSchema)
    .max(DESTINATION_LIMITS.faqItems, `En fazla ${DESTINATION_LIMITS.faqItems} soru`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});
export type DestinationLocaleContent = z.infer<typeof destinationLocaleSchema>;

export const destinationContentSchema = z.object({
  tr: destinationLocaleSchema,
  /** English, for the English site; optional until then. */
  en: destinationLocaleSchema.optional(),
});
export type DestinationContent = z.infer<typeof destinationContentSchema>;

const lat = z.number().finite().min(-90).max(90);
const lng = z.number().finite().min(-180).max(180);
const position = z.tuple([lng, lat]);
const ring = z
  .array(position)
  .min(4, "Bir alan en az 3 köşe ister")
  .refine((r) => r[0]![0] === r[r.length - 1]![0] && r[0]![1] === r[r.length - 1]![1], "Alanın ilk ve son köşesi aynı olmalı");
const polygon = z.array(ring).min(1).max(20);

export const destinationGeojsonSchema = z
  .union([
    z.object({ type: z.literal("Polygon"), coordinates: polygon }),
    z.object({ type: z.literal("MultiPolygon"), coordinates: z.array(polygon).min(1).max(20) }),
  ])
  .refine((g) => {
    const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
    return rings.reduce((n, r) => n + r.length, 0) <= DESTINATION_LIMITS.vertices;
  }, `Alan en fazla ${DESTINATION_LIMITS.vertices} köşe olabilir`);
export type DestinationGeojson = z.infer<typeof destinationGeojsonSchema>;

/** The area: a drawn polygon wins; otherwise a circle around the centre. */
export const destinationAreaSchema = z.object({
  centerLat: lat,
  centerLng: lng,
  radiusKm: z.number().finite().gt(0).max(DESTINATION_LIMITS.radiusKm).nullable().optional(),
  areaGeojson: destinationGeojsonSchema.nullable().optional(),
});
export type DestinationAreaValues = z.infer<typeof destinationAreaSchema>;

export const destinationInputSchema = destinationAreaSchema
  .extend({
    slug: z
      .string()
      .trim()
      .max(80)
      .regex(DESTINATION_SLUG_RE, "Adres yalnızca küçük harf, rakam ve tek tire içerebilir (örn. cesme-marina)"),
    parentId: z.string().min(1).nullable().optional(),
    kind: z.enum(DESTINATION_KINDS),
    googlePlaceId: z.string().trim().max(300).nullable().optional(),
    showOnHomepage: z.boolean().default(false),
    content: destinationContentSchema,
  })
  .superRefine((d, ctx) => {
    if (d.radiusKm == null && d.areaGeojson == null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["radiusKm"], message: "Bir yarıçap seç ya da haritada alan çiz" });
    }
  });
export type DestinationInput = z.infer<typeof destinationInputSchema>;

export interface DestinationTexts {
  name: string;
  subtitle: string | null;
  title: string;
  intro: string | null;
  body: string | null;
  seoTitle: string;
  seoDescription: string;
  /** "Kandilli'de" ("in Kandilli" in English). */
  nameIn: string;
  /** "Kandilli'den" ("from Kandilli" in English). */
  nameFrom: string;
  faq: DestinationFaqItem[];
}

/** Page texts with defaults for the fields an admin left empty. */
export function destinationTexts(content: unknown, locale: DestinationLocale = "tr"): DestinationTexts {
  const all = (content && typeof content === "object" ? content : {}) as Partial<Record<DestinationLocale, Partial<DestinationLocaleContent>>>;
  const l = all[locale] ?? all.tr ?? {};
  const name = l.name?.trim() || "Destinasyon";
  const intro = l.intro?.trim() || null;
  const turkish = locale === "tr" || !all[locale];
  const faq = (Array.isArray(l.faq) ? l.faq : []).filter(
    (f): f is DestinationFaqItem => !!f && typeof f.q === "string" && typeof f.a === "string" && !!f.q.trim() && !!f.a.trim(),
  );
  return {
    name,
    subtitle: l.subtitle?.trim() || null,
    title: l.title?.trim() || `${name} tekne kiralama`,
    intro,
    body: l.body?.trim() || null,
    seoTitle: l.seoTitle?.trim() || `${name} Tekne Kiralama | AhoyBoat`,
    seoDescription:
      l.seoDescription?.trim() ||
      (intro ? intro.slice(0, DESTINATION_LIMITS.seoDescription) : `${name} çevresinden kalkan tekneleri karşılaştır, doğrulanmış kaptanlarla güvenle kirala.`),
    nameIn: l.nameIn?.trim() || (turkish ? turkishCase(name, "locative") : `in ${name}`),
    nameFrom: l.nameFrom?.trim() || (turkish ? turkishCase(name, "ablative") : `from ${name}`),
    faq: faq.map((f) => ({ q: f.q.trim(), a: f.a.trim() })),
  };
}

/* ------------------------- Turkish case endings ------------------------- */

const lastVowelOf = (word: string) => word.match(/[aeıioöuü](?=[^aeıioöuü]*$)/)?.[0] ?? "e";

/**
 * A proper name with the locative ("Kandilli'de", "Bebek'te", "Kalamış'ta") or
 * ablative ("Kandilli'den", "Üsküdar'dan") ending, by vowel harmony and
 * consonant assimilation. Names that end in a possessive need a buffer "n"
 * ("Eminönü'nde", "Anadolu Hisarı'ndan"), which a rule cannot see; those are
 * set by hand in nameIn/nameFrom.
 */
export function turkishCase(name: string, kind: "locative" | "ablative"): string {
  const word = name.trim();
  const lower = word.toLocaleLowerCase("tr");
  const front = "eiöü".includes(lastVowelOf(lower));
  const hard = "çfhkpsşt".includes(lower.slice(-1));
  const ending = `${hard ? "t" : "d"}${front ? "e" : "a"}${kind === "ablative" ? "n" : ""}`;
  return `${word}'${ending}`;
}

const ONES_ABLATIVE = ["dan", "den", "den", "ten", "ten", "ten", "dan", "den", "den", "dan"];
const TENS_ABLATIVE = ["", "dan", "den", "dan", "tan", "den", "tan", "ten", "den", "dan"];

/**
 * The ablative ending after a number as it is read aloud: 950 → "den"
 * (dokuz yüz elli), 1.240 → "tan" (kırk), 3 → "ten" (üç), 15.000 → "den" (bin).
 */
export function ablativeSuffixForNumber(n: number): string {
  const i = Math.abs(Math.round(n));
  if (i === 0) return "dan";
  if (i % 10) return ONES_ABLATIVE[i % 10]!;
  if (i % 100) return TENS_ABLATIVE[(i % 100) / 10]!;
  if (i % 1000) return "den"; // yüz
  if (i % 1_000_000) return "den"; // bin
  return "dan"; // milyon, milyar
}

/* --------------------------- the long text --------------------------- */

export type DestinationBodyBlock =
  | { type: "h2" | "h3" | "p"; text: string }
  | { type: "ul"; items: string[] };

/**
 * The long text as blocks: "## " and "### " lines become headings, "- " lines
 * a list, everything else paragraphs separated by blank lines. Older texts
 * (plain paragraphs) come out exactly as before. Nothing is treated as HTML.
 */
export function parseDestinationBody(body: string | null | undefined): DestinationBodyBlock[] {
  const blocks: DestinationBodyBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join(" ") });
    paragraph = [];
  };
  const flushList = () => {
    if (list?.length) blocks.push({ type: "ul", items: list });
    list = null;
  };
  for (const raw of (body ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: heading[1]!.length === 2 ? "h2" : "h3", text: heading[2]!.replace(/\s+#+$/, "").trim() });
      continue;
    }
    const item = /^[-•]\s+(.+)$/.exec(line);
    if (item) {
      flushParagraph();
      (list ??= []).push(item[1]!.trim());
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return blocks;
}

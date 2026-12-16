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

export const destinationLocaleSchema = z.object({
  /** "Göcek" */
  name: z.string().trim().min(2, "Ad en az 2 karakter olmalı").max(DESTINATION_LIMITS.name),
  /** Under the name on cards: "Muğla", "Beşiktaş, İstanbul". */
  subtitle: optionalText(DESTINATION_LIMITS.subtitle),
  /** Page heading; default "{name} tekne kiralama". */
  title: optionalText(DESTINATION_LIMITS.title),
  /** A short paragraph under the heading. */
  intro: optionalText(DESTINATION_LIMITS.intro),
  /** The longer text further down; blank lines separate paragraphs. */
  body: optionalText(DESTINATION_LIMITS.body),
  seoTitle: optionalText(DESTINATION_LIMITS.seoTitle),
  seoDescription: optionalText(DESTINATION_LIMITS.seoDescription),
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
}

/** Page texts with defaults for the fields an admin left empty. */
export function destinationTexts(content: unknown, locale: DestinationLocale = "tr"): DestinationTexts {
  const all = (content && typeof content === "object" ? content : {}) as Partial<Record<DestinationLocale, Partial<DestinationLocaleContent>>>;
  const l = all[locale] ?? all.tr ?? {};
  const name = l.name?.trim() || "Destinasyon";
  const intro = l.intro?.trim() || null;
  return {
    name,
    subtitle: l.subtitle?.trim() || null,
    title: l.title?.trim() || `${name} tekne kiralama`,
    intro,
    body: l.body?.trim() || null,
    seoTitle: l.seoTitle?.trim() || `${name} Tekne Kiralama | Ahoy`,
    seoDescription:
      l.seoDescription?.trim() ||
      (intro ? intro.slice(0, DESTINATION_LIMITS.seoDescription) : `${name} çevresinden kalkan tekneleri karşılaştır, doğrulanmış kaptanlarla güvenle kirala.`),
  };
}

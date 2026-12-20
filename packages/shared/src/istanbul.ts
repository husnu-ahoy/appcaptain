import { z } from "zod";

/**
 * İstanbul tekneleri: saatlik, limandan limana çalışan tekneler için ilan bilgileri
 * (kalkış limanları, çalışma saatleri, yüzme turu, menüler, paketler …).
 *
 * Veritabanı değişikliği yok: teknenin `structuredRules` JSON'unda iki anahtar tutulur.
 *  - `market`: "istanbul" | "coastal" (yoksa: eski, bölge sorulmadan açılmış ilan)
 *  - `istanbul_profile`: aşağıdaki `IstanbulProfile` nesnesinin JSON metni
 * (structuredRules yalnız düz değer taşıdığı için nesne metin olarak saklanır.)
 */

export const BOAT_MARKET_KEY = "market";
export const BOAT_MARKETS = ["istanbul", "coastal"] as const;
export type BoatMarket = (typeof BOAT_MARKETS)[number];

export const ISTANBUL_PROFILE_KEY = "istanbul_profile";
/** İstanbul tekneleri tek kiralama modeliyle açılır. */
export const ISTANBUL_LISTING_MODEL_KEY = "hourly";

export const ISTANBUL_MIN_DURATION_RULE_KEY = "min_rental_duration";
export const ISTANBUL_SERVICES_RULE_KEY = "services_dj_photoshoot_decoration_birthday_laser_show_etc";
/**
 * Genel akışta "Fiyat" adımında sorulan, İstanbul akışında ise profilden yazılan kural
 * anahtarları: en kısa süre "Tur düzeni"nden, ek hizmetler metni menü / paket / ekstra
 * listesinden gelir. Fiyat adımı bunları İstanbul teknesinde ne sorar ne de yazar.
 */
export const ISTANBUL_PROFILE_OWNED_RULE_KEYS: readonly string[] = [
  ISTANBUL_MIN_DURATION_RULE_KEY,
  ISTANBUL_SERVICES_RULE_KEY,
];

/** Yeni tekne isteği: bölge sorusunun cevabı (eski panel sürümleri göndermez). */
export const createBoatSchema = z.object({ market: z.enum(BOAT_MARKETS).optional() });
export type CreateBoatInput = z.infer<typeof createBoatSchema>;

type RulesLike = Record<string, unknown> | null | undefined;

export function readBoatMarket(rules: RulesLike): BoatMarket | null {
  const value = rules?.[BOAT_MARKET_KEY];
  return value === "istanbul" || value === "coastal" ? value : null;
}

export const isIstanbulBoat = (rules: RulesLike) => readBoatMarket(rules) === "istanbul";

/* ------------------------------------------------------------------ */
/* Limanlar                                                            */
/* ------------------------------------------------------------------ */

export type IstanbulShore = "bosphorus_europe" | "bosphorus_asia" | "golden_horn" | "marmara";

export const ISTANBUL_SHORE_LABELS: Record<IstanbulShore, string> = {
  bosphorus_europe: "Boğaz · Avrupa yakası",
  bosphorus_asia: "Boğaz · Anadolu yakası",
  golden_horn: "Haliç",
  marmara: "Marmara kıyısı",
};

export interface IstanbulHarbour {
  /** Destinasyon sayfasıyla aynı: /tekne-kiralama/{slug}. */
  slug: string;
  name: string;
  district: string;
  shore: IstanbulShore;
  latitude: number;
  longitude: number;
}

/** Kıyıdaki biniş noktaları (iskele / yat limanı), kuzeyden güneye. */
export const ISTANBUL_HARBOURS: IstanbulHarbour[] = [
  { slug: "sariyer", name: "Sarıyer", district: "Sarıyer", shore: "bosphorus_europe", latitude: 41.1672, longitude: 29.0577 },
  { slug: "kirecburnu", name: "Kireçburnu", district: "Sarıyer", shore: "bosphorus_europe", latitude: 41.1452, longitude: 29.0489 },
  { slug: "istinye", name: "İstinye", district: "Sarıyer", shore: "bosphorus_europe", latitude: 41.1135, longitude: 29.0608 },
  { slug: "bebek", name: "Bebek", district: "Beşiktaş", shore: "bosphorus_europe", latitude: 41.0763, longitude: 29.0444 },
  { slug: "arnavutkoy", name: "Arnavutköy", district: "Beşiktaş", shore: "bosphorus_europe", latitude: 41.067, longitude: 29.0441 },
  { slug: "kurucesme", name: "Kuruçeşme", district: "Beşiktaş", shore: "bosphorus_europe", latitude: 41.0607, longitude: 29.0374 },
  { slug: "ortakoy", name: "Ortaköy", district: "Beşiktaş", shore: "bosphorus_europe", latitude: 41.0473, longitude: 29.0256 },
  { slug: "besiktas", name: "Beşiktaş", district: "Beşiktaş", shore: "bosphorus_europe", latitude: 41.0411, longitude: 29.0074 },
  { slug: "kabatas", name: "Kabataş", district: "Beyoğlu", shore: "bosphorus_europe", latitude: 41.0329, longitude: 28.9942 },
  { slug: "karakoy", name: "Karaköy", district: "Beyoğlu", shore: "bosphorus_europe", latitude: 41.0214, longitude: 28.9767 },
  { slug: "eminonu", name: "Eminönü", district: "Fatih", shore: "bosphorus_europe", latitude: 41.0171, longitude: 28.9763 },

  { slug: "beykoz", name: "Beykoz", district: "Beykoz", shore: "bosphorus_asia", latitude: 41.1346, longitude: 29.0904 },
  { slug: "anadolu-hisari", name: "Anadolu Hisarı", district: "Beykoz", shore: "bosphorus_asia", latitude: 41.0832, longitude: 29.0666 },
  { slug: "goksu-deresi", name: "Göksu Deresi", district: "Beykoz", shore: "bosphorus_asia", latitude: 41.0795, longitude: 29.0683 },
  { slug: "kandilli", name: "Kandilli", district: "Üsküdar", shore: "bosphorus_asia", latitude: 41.0746, longitude: 29.0584 },
  { slug: "kuleli", name: "Kuleli", district: "Üsküdar", shore: "bosphorus_asia", latitude: 41.0586, longitude: 29.0534 },
  { slug: "beylerbeyi", name: "Beylerbeyi", district: "Üsküdar", shore: "bosphorus_asia", latitude: 41.045, longitude: 29.0446 },
  { slug: "uskudar", name: "Üsküdar", district: "Üsküdar", shore: "bosphorus_asia", latitude: 41.0281, longitude: 29.0153 },
  { slug: "harem", name: "Harem", district: "Üsküdar", shore: "bosphorus_asia", latitude: 41.0108, longitude: 29.0096 },

  { slug: "kasimpasa", name: "Kasımpaşa", district: "Beyoğlu", shore: "golden_horn", latitude: 41.0321, longitude: 28.9659 },
  { slug: "unkapani", name: "Unkapanı", district: "Fatih", shore: "golden_horn", latitude: 41.0228, longitude: 28.9621 },
  { slug: "ayvansaray", name: "Ayvansaray", district: "Fatih", shore: "golden_horn", latitude: 41.0389, longitude: 28.9447 },
  { slug: "eyupsultan", name: "Eyüpsultan", district: "Eyüpsultan", shore: "golden_horn", latitude: 41.0473, longitude: 28.9378 },

  { slug: "kadikoy", name: "Kadıköy", district: "Kadıköy", shore: "marmara", latitude: 40.9929, longitude: 29.0229 },
  { slug: "kalamis", name: "Kalamış", district: "Kadıköy", shore: "marmara", latitude: 40.9788, longitude: 29.0388 },
  { slug: "fenerbahce", name: "Fenerbahçe", district: "Kadıköy", shore: "marmara", latitude: 40.9712, longitude: 29.0379 },
  { slug: "kucukyali", name: "Küçükyalı", district: "Maltepe", shore: "marmara", latitude: 40.9396, longitude: 29.1089 },
  { slug: "kartal", name: "Kartal", district: "Kartal", shore: "marmara", latitude: 40.8867, longitude: 29.1869 },
  { slug: "buyukcekmece", name: "Büyükçekmece", district: "Büyükçekmece", shore: "marmara", latitude: 41.0171, longitude: 28.5635 },
];

const HARBOUR_BY_SLUG = new Map(ISTANBUL_HARBOURS.map((h) => [h.slug, h]));
export const getIstanbulHarbour = (slug: string) => HARBOUR_BY_SLUG.get(slug);

/** Yüzme turlarının gittiği bölgeler; kaptan listede olmayanı kendi yazabilir. */
export const ISTANBUL_SWIM_AREAS = [
  "Poyrazköy",
  "Garipçe",
  "Riva",
  "Anadolu Kavağı",
  "Beykoz Koyu",
  "Prens Adaları",
  "Sedef Adası",
  "Tuzla Koyları",
] as const;

/* ------------------------------------------------------------------ */
/* Koşullar                                                            */
/* ------------------------------------------------------------------ */

/** "paid": ücret karşılığı mümkün. */
export const ISTANBUL_CONDITION_ANSWERS = ["yes", "paid", "no"] as const;
export type IstanbulConditionAnswer = (typeof ISTANBUL_CONDITION_ANSWERS)[number];

export interface IstanbulConditionDef {
  key: string;
  question: string;
  /** Hangi cevaplar sorulur; "paid" her soruda anlamlı değil. */
  answers: readonly IstanbulConditionAnswer[];
  /** İlanda görünecek cümleler. */
  lines: Partial<Record<IstanbulConditionAnswer, string>>;
}

export const ISTANBUL_CONDITIONS: IstanbulConditionDef[] = [
  {
    key: "alcohol",
    question: "Teknede alkol tüketilebilir mi?",
    answers: ["yes", "no"],
    lines: { yes: "Alkol tüketilebilir", no: "Alkol tüketilmez" },
  },
  {
    key: "outside_alcohol",
    question: "Misafir dışarıdan alkol getirebilir mi?",
    answers: ["yes", "paid", "no"],
    lines: {
      yes: "Dışarıdan alkol getirilebilir",
      paid: "Dışarıdan alkol servis ücretiyle getirilebilir",
      no: "Dışarıdan alkol getirilemez",
    },
  },
  {
    key: "outside_food",
    question: "Misafir dışarıdan yiyecek ve içecek getirebilir mi?",
    answers: ["yes", "paid", "no"],
    lines: {
      yes: "Dışarıdan yiyecek ve içecek getirilebilir",
      paid: "Dışarıdan yiyecek ve içecek servis ücretiyle getirilebilir",
      no: "Dışarıdan yiyecek ve içecek getirilemez",
    },
  },
  {
    key: "tea_coffee",
    question: "Çay ve kahve ikramı var mı?",
    answers: ["yes", "paid", "no"],
    lines: { yes: "Çay ve kahve ikramı ücretsiz", paid: "Çay ve kahve ücretli", no: "Çay ve kahve servisi yok" },
  },
  {
    key: "kitchen",
    question: "Misafir mutfağı kullanabilir mi?",
    answers: ["yes", "no"],
    lines: { yes: "Mutfak kullanılabilir", no: "Mutfak misafir kullanımına kapalı" },
  },
  {
    key: "barbecue",
    question: "Teknede mangal yapılabilir mi?",
    answers: ["yes", "paid", "no"],
    lines: { yes: "Mangal yapılabilir", paid: "Mangal ücret karşılığı yapılabilir", no: "Mangal yapılamaz" },
  },
  {
    key: "pets",
    question: "Evcil hayvan kabul ediyor musun?",
    answers: ["yes", "no"],
    lines: { yes: "Evcil hayvan getirilebilir", no: "Evcil hayvan kabul edilmez" },
  },
  {
    key: "smoking",
    question: "Sigara içilebilir mi?",
    answers: ["yes", "no"],
    lines: { yes: "Açık alanda sigara içilebilir", no: "Sigara içilmez" },
  },
  {
    key: "music",
    question: "Misafir kendi müziğini çalabilir mi?",
    answers: ["yes", "no"],
    lines: { yes: "Misafir kendi müziğini çalabilir", no: "Müzik sistemini yalnız mürettebat kullanır" },
  },
  {
    key: "cabins",
    question: "Kabinler misafire açık mı?",
    answers: ["yes", "no"],
    lines: { yes: "Kabinler kullanılabilir", no: "Kabinler misafir kullanımına kapalı" },
  },
];

/* ------------------------------------------------------------------ */
/* Menü, paket, ekstra                                                 */
/* ------------------------------------------------------------------ */

export const ISTANBUL_OFFER_UNITS = ["person", "booking", "hour"] as const;
export type IstanbulOfferUnit = (typeof ISTANBUL_OFFER_UNITS)[number];

export const ISTANBUL_OFFER_UNIT_LABELS: Record<IstanbulOfferUnit, string> = {
  person: "kişi başı",
  booking: "rezervasyon başı",
  hour: "saat başı",
};

export const ISTANBUL_OFFER_UNIT_SHORT: Record<IstanbulOfferUnit, string> = {
  person: "/kişi",
  booking: "/rez.",
  hour: "/saat",
};

export const ISTANBUL_OFFER_KINDS = ["menus", "packages", "extras"] as const;
export type IstanbulOfferKind = (typeof ISTANBUL_OFFER_KINDS)[number];

export const ISTANBUL_PAYMENT_METHODS = ["cash", "transfer", "card"] as const;
export type IstanbulPaymentMethod = (typeof ISTANBUL_PAYMENT_METHODS)[number];

export const ISTANBUL_PAYMENT_METHOD_LABELS: Record<IstanbulPaymentMethod, string> = {
  cash: "Nakit",
  transfer: "Havale / EFT",
  card: "Kredi kartı",
};

export const ISTANBUL_LIMITS = {
  ports: 8,
  swimAreas: 10,
  offersPerKind: 30,
  offerName: 80,
  offerDescription: 600,
  maxPrice: 10_000_000,
  maxHours: 24,
  maxGuests: 500,
} as const;

/* ------------------------------------------------------------------ */
/* Şema                                                                */
/* ------------------------------------------------------------------ */

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Saat SS:DD biçiminde olmalı");
const hoursSchema = z.number().int().min(1).max(ISTANBUL_LIMITS.maxHours);
const guestsSchema = z.number().int().min(1).max(ISTANBUL_LIMITS.maxGuests);
const priceSchema = z.number().min(0).max(ISTANBUL_LIMITS.maxPrice);

export const istanbulOfferSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(2, "Ad en az 2 karakter olmalı").max(ISTANBUL_LIMITS.offerName),
  description: z.string().trim().max(ISTANBUL_LIMITS.offerDescription).optional().default(""),
  price: priceSchema,
  unit: z.enum(ISTANBUL_OFFER_UNITS),
});
export type IstanbulOffer = z.infer<typeof istanbulOfferSchema>;

const offerListSchema = z.array(istanbulOfferSchema).max(ISTANBUL_LIMITS.offersPerKind);

/**
 * Her bölüm ayrı kaydedilir, bu yüzden hepsi isteğe bağlı: gönderilen bölüm kayıttakinin
 * yerine geçer, gönderilmeyen olduğu gibi kalır.
 */
export const istanbulProfileSchema = z.object({
  /** Kalkış limanları; ilki ana liman (haritadaki konum). */
  ports: z
    .array(z.string().refine((slug) => HARBOUR_BY_SLUG.has(slug), "Bilinmeyen liman"))
    .min(1, "En az bir liman seç")
    .max(ISTANBUL_LIMITS.ports)
    .optional(),
  schedule: z
    .object({
      startTime: timeSchema,
      endTime: timeSchema,
      minHours: hoursSchema,
      /** Yılbaşı, bayram gibi özel günlerde en kısa süre; boşsa normal süre geçerli. */
      specialDayMinHours: hoursSchema.nullable().optional(),
    })
    .optional(),
  capacity: z
    .object({
      /** Masada yemek yenebilecek en fazla kişi. */
      dining: guestsSchema.nullable().optional(),
    })
    .optional(),
  swim: z
    .object({
      enabled: z.boolean(),
      areas: z.array(z.string().trim().min(2).max(60)).max(ISTANBUL_LIMITS.swimAreas).optional().default([]),
      minHours: hoursSchema.nullable().optional(),
      capacity: guestsSchema.nullable().optional(),
      /** Boşsa yüzme turu normal saatlik fiyatla yapılır. */
      hourlyPrice: priceSchema.nullable().optional(),
    })
    .optional(),
  conditions: z.record(z.string().max(40), z.enum(ISTANBUL_CONDITION_ANSWERS)).optional(),
  menus: offerListSchema.optional(),
  packages: offerListSchema.optional(),
  extras: offerListSchema.optional(),
  payment: z
    .object({
      /** Teknede ödenecek kalan tutar için kabul edilen yollar. */
      remainingMethods: z.array(z.enum(ISTANBUL_PAYMENT_METHODS)).min(1, "En az bir ödeme yolu seç"),
    })
    .optional(),
});

export type IstanbulProfile = z.infer<typeof istanbulProfileSchema>;
export type IstanbulProfileSection = keyof IstanbulProfile;

/** Kayıttaki profil; bozuk ya da eksik veri boş profile düşer (ilan açılmaya devam eder). */
export function readIstanbulProfile(rules: RulesLike): IstanbulProfile {
  const raw = rules?.[ISTANBUL_PROFILE_KEY];
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed = istanbulProfileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function serializeIstanbulProfile(profile: IstanbulProfile): string {
  return JSON.stringify(profile);
}

/** İlan incelemeye gitmeden önce dolu olması gereken İstanbul bölümleri. */
export const ISTANBUL_REQUIRED_SECTIONS = ["ports", "schedule", "swim", "conditions", "payment"] as const;

export const ISTANBUL_SECTION_LABELS: Record<(typeof ISTANBUL_REQUIRED_SECTIONS)[number], string> = {
  ports: "Kalkış limanları",
  schedule: "Tur düzeni",
  swim: "Yüzme turu",
  conditions: "Tekne koşulları",
  payment: "Ödeme ve rezervasyon",
};

export function missingIstanbulSections(profile: IstanbulProfile): string[] {
  return ISTANBUL_REQUIRED_SECTIONS.filter((key) => profile[key] === undefined).map(
    (key) => ISTANBUL_SECTION_LABELS[key]
  );
}

/** İlanın "ek hizmetler" satırı: menü, paket ve ekstraların adları; hiç yoksa null. */
export function istanbulServicesText(profile: IstanbulProfile): string | null {
  const names = [...(profile.menus ?? []), ...(profile.packages ?? []), ...(profile.extras ?? [])].map((o) => o.name);
  return names.length > 0 ? names.join(", ") : null;
}

/** Çalışma saatleri gece yarısını aşabilir (18:00 → 02:00); süre saat olarak döner. */
export function istanbulWorkingHours(startTime: string, endTime: string): number {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const diff = toMin(endTime) - toMin(startTime);
  return (diff <= 0 ? diff + 24 * 60 : diff) / 60;
}

/** İlanda gösterilecek koşul cümleleri, soru sırasıyla. */
export function istanbulConditionLines(
  conditions: IstanbulProfile["conditions"]
): Array<{ key: string; answer: IstanbulConditionAnswer; text: string }> {
  if (!conditions) return [];
  return ISTANBUL_CONDITIONS.flatMap((def) => {
    const answer = conditions[def.key];
    const text = answer ? def.lines[answer] : undefined;
    return answer && text ? [{ key: def.key, answer, text }] : [];
  });
}

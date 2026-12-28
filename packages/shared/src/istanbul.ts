import { z } from "zod";
import { istanbulHoursAllowed } from "./booking-time";
import { currentMenuName } from "./istanbul-offers";

/**
 * İstanbul tekneleri: saatlik, limandan limana çalışan tekneler için ilan bilgileri
 * (kalkış limanı, çalışma saatleri, koşullar, menüler, paketler …).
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
export const ISTANBUL_DEPOSIT_RULE_KEY = "deposit_type_payment_before";
export const ISTANBUL_CANCELLATION_RULE_KEY = "cancellation_policy";
/**
 * Genel akışta "Fiyat" adımında sorulan, İstanbul akışında ise kendi ekranlarından yazılan
 * kural anahtarları: en kısa süre "Tur düzeni"nden, ek hizmetler metni menü / paket /
 * ekstra listesinden, ön ödeme oranı ve iptal koşulu "Rezervasyon ve ödeme"den gelir.
 * Fiyat adımı bunları İstanbul teknesinde ne sorar ne de yazar.
 */
export const ISTANBUL_PROFILE_OWNED_RULE_KEYS: readonly string[] = [
  ISTANBUL_MIN_DURATION_RULE_KEY,
  ISTANBUL_SERVICES_RULE_KEY,
  ISTANBUL_DEPOSIT_RULE_KEY,
  ISTANBUL_CANCELLATION_RULE_KEY,
];

/** Ön ödeme oranı; değerler genel akıştaki "Depozito Tipi" alanıyla aynıdır. */
export const ISTANBUL_DEPOSIT_TYPES = ["percent_20", "percent_50", "full"] as const;
export type IstanbulDepositType = (typeof ISTANBUL_DEPOSIT_TYPES)[number];
/**
 * Kaptanın seçebildiği iki ödeme yolu: %20 rezervasyonda Ahoy Boat'a + %80 teknede
 * kaptana, ya da tamamı rezervasyonda Ahoy Boat'a. "percent_50" yalnız eski kayıtlarda
 * kalır (okunur ama yeniden seçilemez).
 */
export const ISTANBUL_DEPOSIT_CHOICES = ["percent_20", "full"] as const;
export type IstanbulDepositChoice = (typeof ISTANBUL_DEPOSIT_CHOICES)[number];

/**
 * Genel akışta özellikler adımında zorunlu olup İstanbul ilanında sorulmayan alanlar:
 * fiyata dahil mürettebat sayısı ve kabin ayrıntıları (İstanbul'da yalnız "misafire
 * kabin kullandırılır mı?" sorulur; cevap koşullarda `cabins` anahtarında durur).
 */
export const ISTANBUL_SKIPPED_FEATURE_KEYS: readonly string[] = ["crew_members_included_in_the_price"];
export const ISTANBUL_SKIPPED_FEATURE_GROUPS: readonly string[] = ["cabins", "crew"];
export const ISTANBUL_CABIN_CONDITION_KEY = "cabins";
/** Sonradan eklenen soru: eski ilanlar cevapsız da tamam sayılır. */
export const ISTANBUL_WINTER_COVER_KEY = "winter_cover";

/** İptal koşulu; değerler genel akıştaki "İptal Politikası" alanıyla aynıdır. */
export const ISTANBUL_CANCELLATION_POLICIES = ["flexible", "moderate", "strict"] as const;
export type IstanbulCancellationPolicy = (typeof ISTANBUL_CANCELLATION_POLICIES)[number];

/** İstanbul teknelerinde ücretsiz iptal, turdan bu kadar gün öncesine kadar geçerlidir. */
export const ISTANBUL_FREE_CANCELLATION_DAYS: Record<IstanbulCancellationPolicy, number> = {
  flexible: 1,
  moderate: 3,
  strict: 7,
};

/**
 * Seçilen iptal koşulunun misafire ve kaptana gösterilen cümlesi. İstanbul'da kısmi iade
 * yoktur: süre içinde tam iade, sonrasında iade yok. Genel akıştaki süreler farklıdır.
 */
export function istanbulCancellationText(policy: unknown): string | null {
  if (!(ISTANBUL_CANCELLATION_POLICIES as readonly unknown[]).includes(policy)) return null;
  const days = ISTANBUL_FREE_CANCELLATION_DAYS[policy as IstanbulCancellationPolicy];
  return `Turdan ${days} gün öncesine kadar ücretsiz iptal, tam iade. ${days} günden az kaldığında iade yapılmaz.`;
}

/**
 * Genel akışın donanım listesinde gösterilmeyen, yalnız İstanbul ilanlarında sorulan
 * donanımlar (veritabanındaki satırlar "hourly" modeline bağlıdır).
 */
export const ISTANBUL_ONLY_AMENITIES: readonly string[] = [
  "outdoor_speakers",
  "guest_wc",
  "kitchen",
  "indoor_seating",
  "emergency_tiller",
  "distress_flares",
  "fire_extinguisher",
  "flashlight",
];

/** Yeni tekne isteği: bölge sorusunun cevabı (eski panel sürümleri göndermez). */
export const createBoatSchema = z.object({ market: z.enum(BOAT_MARKETS).optional() });

/** Where a captain's boat leaves from, as picked in the admin panel; fills the new draft. */
export const boatStartLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().trim().min(1).max(300),
  marina: z.string().trim().max(160).nullish(),
  city: z.string().trim().max(120).nullish(),
  region: z.string().trim().max(120).nullish(),
  country: z.string().trim().max(120).nullish(),
  placeId: z.string().trim().max(300).nullish(),
});
export type BoatStartLocation = z.infer<typeof boatStartLocationSchema>;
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

/** The harbour within walking distance of a point; undefined when none is that close. */
export function nearestIstanbulHarbour(latitude: number, longitude: number, maxKm = 1.5): IstanbulHarbour | undefined {
  const kmTo = (h: IstanbulHarbour) =>
    Math.hypot((h.latitude - latitude) * 111.2, (h.longitude - longitude) * 111.2 * Math.cos((latitude * Math.PI) / 180));
  return ISTANBUL_HARBOURS.map((harbour) => ({ harbour, km: kmTo(harbour) }))
    .filter((x) => x.km <= maxKm)
    .sort((a, b) => a.km - b.km)[0]?.harbour;
}

/* ------------------------------------------------------------------ */
/* Koşullar                                                            */
/* ------------------------------------------------------------------ */

/**
 * "paid" (ücret karşılığı) artık sorulmaz: ücret, fiyat adımındaki "Servis ücreti"nde ve
 * ekstralarda yazılır. Yalnız eski kayıtlar okunabilsin diye duruyor.
 */
export const ISTANBUL_CONDITION_ANSWERS = ["yes", "paid", "no"] as const;
export type IstanbulConditionAnswer = (typeof ISTANBUL_CONDITION_ANSWERS)[number];

export interface IstanbulConditionDef {
  key: string;
  question: string;
  /** Kaptana sorulan cevaplar. */
  answers: readonly IstanbulConditionAnswer[];
  /** İlanda görünecek cümleler ("paid" eski kayıtlar için). */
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
    answers: ["yes", "no"],
    lines: {
      yes: "Dışarıdan alkol getirilebilir",
      paid: "Dışarıdan alkol servis ücretiyle getirilebilir",
      no: "Dışarıdan alkol getirilemez",
    },
  },
  {
    key: "outside_food",
    question: "Misafir dışarıdan yiyecek ve içecek getirebilir mi?",
    answers: ["yes", "no"],
    lines: {
      yes: "Dışarıdan yiyecek ve içecek getirilebilir",
      paid: "Dışarıdan yiyecek ve içecek servis ücretiyle getirilebilir",
      no: "Dışarıdan yiyecek ve içecek getirilemez",
    },
  },
  {
    key: "tea_coffee",
    question: "Çay ve kahve ikramı var mı?",
    answers: ["yes", "no"],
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
    answers: ["yes", "no"],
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
    question: "Müşteriye kabin kullandırılıyor mu?",
    answers: ["yes", "no"],
    lines: { yes: "Misafire kabin kullandırılır", no: "Kabinler misafire kapalı" },
  },
  {
    key: "winter_cover",
    question: "Kışın tekneyi branda ile kapatıyor musun?",
    answers: ["yes", "no"],
    lines: { yes: "Kışın branda ile kapalı", no: "Kışın branda takılmaz" },
  },
];

/** Webasto ısıtma; imkan kataloğundaki anahtar. */
export const HEATING_AMENITY_KEY = "heating_isinma_webasto";

/**
 * İlan sayfasındaki "Kışa uygun tekne" satırı: branda ve Webasto. İstanbul teknelerinde kışın
 * branda takılması olağandır, bu yüzden kaptan "Hayır" demedikçe var sayılır; Webasto yalnız
 * kaptan işaretlediyse yazılır.
 */
export function winterReady(rules: RulesLike, amenityKeys: readonly string[]): { cover: boolean; heating: boolean } {
  return {
    cover: isIstanbulBoat(rules) && readIstanbulProfile(rules).conditions?.[ISTANBUL_WINTER_COVER_KEY] !== "no",
    heating: amenityKeys.includes(HEATING_AMENITY_KEY),
  };
}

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
  /** Kaptan tek bir kalkış limanı seçer. */
  ports: 1,
  /** Eski kayıtlarda birden fazla liman olabilir; okurken kabul edilir. */
  storedPorts: 8,
  swimAreas: 10,
  offersPerKind: 30,
  offerName: 80,
  offerDescription: 600,
  maxPrice: 10_000_000,
  maxHours: 24,
  maxGuests: 500,
} as const;

/** İncelemeye gönderilecek İstanbul ilanında olması gereken en az fotoğraf. */
export const ISTANBUL_MIN_PHOTOS = 5;

/** Servis ücreti kime göre alınır? */
export const ISTANBUL_SERVICE_FEE_UNITS = ["person", "booking"] as const;
export type IstanbulServiceFeeUnit = (typeof ISTANBUL_SERVICE_FEE_UNITS)[number];

/** Kaptanın saatlik fiyatın yanında isteğe bağlı toplam fiyat verebildiği süreler (saat). */
export const ISTANBUL_PACKAGE_HOURS = [2, 3, 4, 5, 6, 7] as const;
export type IstanbulPackageHour = (typeof ISTANBUL_PACKAGE_HOURS)[number];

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

const packagePriceSchema = z.number().positive("Fiyat 0’dan büyük olmalı").max(ISTANBUL_LIMITS.maxPrice).optional();

const offerListSchema = z.array(istanbulOfferSchema).max(ISTANBUL_LIMITS.offersPerKind);

/**
 * Her bölüm ayrı kaydedilir, bu yüzden hepsi isteğe bağlı: gönderilen bölüm kayıttakinin
 * yerine geçer, gönderilmeyen olduğu gibi kalır.
 */
export const istanbulProfileSchema = z.object({
  /**
   * Kalkış limanı (haritadaki konum). Liste olarak saklanır: ilk sürümde birden fazla
   * liman seçilebiliyordu, o kayıtlar okunmaya devam eder. Yeni kayıtta tek liman
   * yazılır (bkz. `istanbulProfilePatchSchema`).
   */
  ports: z
    .array(z.string().refine((slug) => HARBOUR_BY_SLUG.has(slug), "Bilinmeyen liman"))
    .min(1, "Kalkış limanını seç")
    .max(ISTANBUL_LIMITS.storedPorts)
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
  /** Yüzme turu ekranı kaldırıldı; alan yalnız eski kayıtlar okunabilsin diye duruyor. */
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
  /** Saatlik fiyatın yanındaki bilgiler; saatlik fiyatın kendisi teknenin fiyat kaydındadır. */
  pricing: z
    .object({
      /** Süreye özel toplam fiyatlar (₺); boş süreler saatlik fiyatla hesaplanır. */
      hourPrices: z
        .object({
          "2": packagePriceSchema,
          "3": packagePriceSchema,
          "4": packagePriceSchema,
          "5": packagePriceSchema,
          "6": packagePriceSchema,
          "7": packagePriceSchema,
        })
        .optional(),
      /** Servis ücreti var mı, varsa ne kadar? Tutar eski kayıtlarda boştur; panel artık ister. */
      serviceFee: z
        .object({
          charged: z.boolean(),
          amount: packagePriceSchema.nullable(),
          unit: z.enum(ISTANBUL_SERVICE_FEE_UNITS).optional(),
        })
        .optional(),
    })
    .optional(),
  menus: offerListSchema.optional(),
  packages: offerListSchema.optional(),
  extras: offerListSchema.optional(),
  payment: z
    .object({
      /**
       * Teknede ödenecek kalan tutar için kabul edilen yollar. Tamamı rezervasyonda
       * ödenen ilanlarda boş olabilir.
       */
      remainingMethods: z.array(z.enum(ISTANBUL_PAYMENT_METHODS)).max(ISTANBUL_PAYMENT_METHODS.length).default([]),
    })
    .optional(),
});

export type IstanbulProfile = z.infer<typeof istanbulProfileSchema>;

/**
 * Kaydetme isteği: kayıttakinden dar. Tek liman; yüzme turu artık yazılmaz. Ödeme
 * bölümü ön ödeme oranını ve iptal koşulunu da taşır; sunucu bu ikisini profile değil,
 * ilan sayfasının ve rezervasyonun zaten okuduğu kural anahtarlarına yazar.
 */
export const istanbulProfilePatchSchema = istanbulProfileSchema.omit({ swim: true }).extend({
  ports: z
    .array(z.string().refine((slug) => HARBOUR_BY_SLUG.has(slug), "Bilinmeyen liman"))
    .length(ISTANBUL_LIMITS.ports, "Tek bir kalkış limanı seç")
    .optional(),
  schedule: istanbulProfileSchema.shape.schedule
    .unwrap()
    .refine((s) => istanbulHoursAllowed(s.startTime, s.endTime), {
      path: ["endTime"],
      message: "Turlar en erken 07:00'de başlar, en geç ertesi gün 03:00'te biter",
    })
    .optional(),
  payment: z
    .object({
      remainingMethods: z.array(z.enum(ISTANBUL_PAYMENT_METHODS)).max(ISTANBUL_PAYMENT_METHODS.length).default([]),
      depositType: z.enum(ISTANBUL_DEPOSIT_CHOICES, { errorMap: () => ({ message: "Ödeme şeklini seç" }) }),
      cancellationPolicy: z.enum(ISTANBUL_CANCELLATION_POLICIES, {
        errorMap: () => ({ message: "İptal koşulunu seç" }),
      }),
    })
    .superRefine((p, ctx) => {
      // %80 teknede ödendiği için kaptanın nasıl tahsil ettiği sorulur.
      if (p.depositType === "percent_20" && p.remainingMethods.length === 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["remainingMethods"], message: "En az bir ödeme yolu seç" });
      }
    })
    .optional(),
});
export type IstanbulProfilePatch = z.infer<typeof istanbulProfilePatchSchema>;
export type IstanbulProfileSection = keyof IstanbulProfile;

/** Kayıttaki profil; bozuk ya da eksik veri boş profile düşer (ilan açılmaya devam eder). */
export function readIstanbulProfile(rules: RulesLike): IstanbulProfile {
  const raw = rules?.[ISTANBUL_PROFILE_KEY];
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed = istanbulProfileSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return {};
    const { menus, ...rest } = parsed.data;
    return menus ? { ...rest, menus: menus.map((m) => ({ ...m, name: currentMenuName(m.name) })) } : rest;
  } catch {
    return {};
  }
}

/**
 * Saatlik kiralamada kaptanın kabul ettiği en kısa süre (saat); belirtilmemişse null.
 * Site daha kısa saat aralığını seçtirmez, API de reddeder.
 */
export function minRentalHours(rules: RulesLike): number | null {
  const fromProfile = readIstanbulProfile(rules).schedule?.minHours;
  if (fromProfile) return fromProfile;
  const text = rules?.[ISTANBUL_MIN_DURATION_RULE_KEY];
  const hours = typeof text === "string" ? Number(/^\s*(\d+)\s*saat/i.exec(text)?.[1]) : NaN;
  return hours > 0 ? hours : null;
}

export type IstanbulHourPrices = NonNullable<NonNullable<IstanbulProfile["pricing"]>["hourPrices"]>;

/**
 * Saatlik kiralamanın toplamı. Süre için kaptanın verdiği fiyat varsa o; 7 saatin üstünde
 * 7 saat fiyatı + kalan saatler × saatlik fiyat; diğer her durumda saat × saatlik fiyat.
 */
export function hourlyRentalTotal(hours: number, hourly: number, hourPrices?: IstanbulHourPrices | null): number {
  const priceFor = (h: number) => hourPrices?.[String(h) as keyof IstanbulHourPrices];
  const exact = priceFor(hours);
  if (exact) return exact;
  const longest = priceFor(7);
  if (hours > 7 && longest) return longest + (hours - 7) * hourly;
  return hours * hourly;
}

/** Misafire gösterilecek süre fiyatları; en kısa turdan kısa süreler atlanır. */
export function istanbulHourPriceList(rules: RulesLike): Array<{ hours: IstanbulPackageHour; price: number }> {
  if (!isIstanbulBoat(rules)) return [];
  const prices = readIstanbulProfile(rules).pricing?.hourPrices;
  const min = minRentalHours(rules) ?? 0;
  return ISTANBUL_PACKAGE_HOURS.flatMap((hours) => {
    const price = prices?.[String(hours) as keyof IstanbulHourPrices];
    return price && hours >= min ? [{ hours, price }] : [];
  });
}

export interface IstanbulServiceFee {
  charged: boolean;
  /** null: ücret alınıyor ama tutarı yazılmamış (eski kayıt). */
  amount: number | null;
  unit: IstanbulServiceFeeUnit;
}

/** Servis ücreti; null = kaptan belirtmedi. Misafir rezervasyonda ekstralardan ekler (istanbulBookableOffers). */
export function istanbulServiceFee(rules: RulesLike): IstanbulServiceFee | null {
  const fee = isIstanbulBoat(rules) ? readIstanbulProfile(rules).pricing?.serviceFee : undefined;
  if (!fee) return null;
  return { charged: fee.charged, amount: fee.charged ? (fee.amount ?? null) : null, unit: fee.unit ?? "booking" };
}

/** "₺250 kişi başı"; tutar yoksa null. */
export function istanbulServiceFeeText(fee: IstanbulServiceFee | null | undefined): string | null {
  return fee?.amount ? `₺${fee.amount.toLocaleString("tr-TR")} ${ISTANBUL_OFFER_UNIT_LABELS[fee.unit]}` : null;
}

/** İstanbul teknelerinde istenen belgelerin adları (anahtarlar ortak, ad İstanbul'a özel). */
const ISTANBUL_DOCUMENT_LABELS: Record<string, string> = {
  certificate_of_insurance: "Yolcu sigortası",
  certificate_of_ownership: "Denize elverişlilik belgesi",
};

/** Belgenin İstanbul'daki adı; İstanbul teknesi değilse ya da özel adı yoksa null. */
export function istanbulDocumentLabel(rules: RulesLike, documentTypeKey: string): string | null {
  return isIstanbulBoat(rules) ? (ISTANBUL_DOCUMENT_LABELS[documentTypeKey] ?? null) : null;
}

export function serializeIstanbulProfile(profile: IstanbulProfile): string {
  return JSON.stringify(profile);
}

/** İlan incelemeye gitmeden önce dolu olması gereken İstanbul bölümleri. */
export const ISTANBUL_REQUIRED_SECTIONS = ["ports", "schedule", "conditions", "payment"] as const;

export const ISTANBUL_SECTION_LABELS: Record<(typeof ISTANBUL_REQUIRED_SECTIONS)[number], string> = {
  ports: "Kalkış limanı",
  schedule: "Tur düzeni",
  conditions: "Tekne koşulları",
  payment: "Rezervasyon ve ödeme",
};

/**
 * Eksik bölümlerin adları. `rules` verilirse ödeme bölümünün kural anahtarlarına yazdığı
 * iki cevap (ön ödeme oranı, iptal koşulu) da aranır.
 */
export function missingIstanbulSections(profile: IstanbulProfile, rules?: RulesLike): string[] {
  const missing = new Set<(typeof ISTANBUL_REQUIRED_SECTIONS)[number]>(
    ISTANBUL_REQUIRED_SECTIONS.filter((key) => profile[key] === undefined)
  );
  if (!isIstanbulConditionsAnswered(profile)) missing.add("conditions");
  if (rules !== undefined && !isIstanbulPaymentAnswered(rules)) missing.add("payment");
  return ISTANBUL_REQUIRED_SECTIONS.filter((key) => missing.has(key)).map((key) => ISTANBUL_SECTION_LABELS[key]);
}

/**
 * "Tekne koşulları" ekranının soruları cevaplanmış mı? Kabin sorusu özellikler
 * adımında (Kabin + Tuvalet) sorulduğu için burada aranmaz; branda sorusu da aranmaz,
 * çünkü yayındaki ilanlara sonradan eklendi.
 */
export function isIstanbulConditionsAnswered(profile: IstanbulProfile): boolean {
  const answers = profile.conditions;
  if (!answers) return false;
  return ISTANBUL_CONDITIONS.every(
    (c) => c.key === ISTANBUL_CABIN_CONDITION_KEY || c.key === ISTANBUL_WINTER_COVER_KEY || !!answers[c.key]
  );
}

/** Ön ödeme oranı ve iptal koşulu seçilmiş mi? */
export function isIstanbulPaymentAnswered(rules: RulesLike): boolean {
  return (
    (ISTANBUL_DEPOSIT_TYPES as readonly unknown[]).includes(rules?.[ISTANBUL_DEPOSIT_RULE_KEY]) &&
    (ISTANBUL_CANCELLATION_POLICIES as readonly unknown[]).includes(rules?.[ISTANBUL_CANCELLATION_RULE_KEY])
  );
}

/** Servis ücretinin ekstralar arasındaki kimliği; kaptanın kendi eklediği kayıtlardan değildir. */
export const SERVICE_FEE_OFFER_ID = "servis-ucreti";

/**
 * Misafirin rezervasyonda seçebileceği menü, paket ve ekstralar, ekrandaki sırayla.
 * Kaptan servis ücretinin tutarını yazdıysa o da ekstraların başındadır.
 */
export function istanbulBookableOffers(profile: IstanbulProfile): Array<IstanbulOffer & { kind: IstanbulOfferKind }> {
  const fee = profile.pricing?.serviceFee;
  return ISTANBUL_OFFER_KINDS.flatMap((kind) => [
    ...(kind === "extras" && fee?.charged && fee.amount
      ? [{ id: SERVICE_FEE_OFFER_ID, name: "Servis ücreti", description: "", price: fee.amount, unit: fee.unit ?? ("booking" as const), kind }]
      : []),
    ...(profile[kind] ?? []).map((o) => ({ ...o, kind })),
  ]);
}

export const ISTANBUL_OFFER_KIND_LABELS: Record<IstanbulOfferKind, string> = {
  menus: "Menü",
  packages: "Paket",
  extras: "Ekstra",
};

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

/**
 * İlanların (tekne ve deneyim) öteki dillerdeki metinleri. Kaynak her zaman kaptanın Türkçe
 * metnidir; çeviri ayrı tabloda durur (listing_translations) ve API uygular.
 */

/** Türkçe dışında ilanların çevrildiği diller. Yeni dil önce sitenin kendi metinleriyle açılmalı. */
export const TRANSLATION_LOCALES = ["en"] as const;
export type TranslationLocale = (typeof TRANSLATION_LOCALES)[number];

export const isTranslationLocale = (value: unknown): value is TranslationLocale =>
  TRANSLATION_LOCALES.some((l) => l === value);

export const TRANSLATION_LOCALE_LABELS: Record<TranslationLocale, string> = { en: "İngilizce" };

export const TRANSLATION_LIMITS = {
  /** Arama sonucundaki başlık; site sonuna marka adını ekler. */
  metaTitle: 60,
  metaDescription: 160,
  title: 120,
  /** Elle düzeltmede bir alanın üst sınırı. */
  field: 8000,
} as const;

export type TranslationStatus = "PENDING" | "RUNNING" | "READY" | "FAILED";

/** Herkese açık ilanın hangi dillerde hazır olduğu; adres ve hreflang için. */
export type ListingTranslations = Partial<Record<TranslationLocale, { title: string }>>;

/** ?locale=en ile istenen herkese açık ilanda ek alanlar; çeviri hazır değilse hiçbiri yoktur. */
export interface TranslatedListing {
  /** Metinlerin dili; yoksa Türkçe. */
  language?: TranslationLocale;
  metaTitle?: string;
  metaDescription?: string;
}

/** Yönetim panelindeki çeviri kartının bir satırı. */
export interface ListingTranslationField {
  key: string;
  label: string;
  /** Türkçe metin; arama başlığı ve açıklamasında yoktur, onları çeviri yazar. */
  source: string | null;
  text: string;
  /** Ekip düzeltti; otomatik çeviri dokunmaz. */
  manual: boolean;
  /** Türkçesi bu çeviriden sonra değişti. */
  outdated: boolean;
  long: boolean;
  max: number;
}

export interface ListingTranslationView {
  locale: TranslationLocale;
  status: TranslationStatus | "NONE";
  /** Sayfa bu dilde gösterilebilir mi? */
  usable: boolean;
  lastError: string | null;
  translatedAt: string | null;
  fields: ListingTranslationField[];
}

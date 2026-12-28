import type { useTranslations } from 'next-intl'
import { FUEL_EXCLUDED_NOTE, FUEL_INCLUDED_NOTE, WEEKDAY_OPTIONS, slugifyDestination } from '@ahoy/shared'
import { INTL_LOCALE, type Locale } from '@/i18n/config'

// Tekne listesi ve ilan detayı için ortak biçimlendirme yardımcıları.

/** Dil dosyasının "boat" bölümü: useTranslations('boat') ya da getTranslations('boat'). */
export type BoatText = ReturnType<typeof useTranslations<'boat'>>

/** Veritabanındaki anahtarın dil dosyasındaki karşılığı ("types.gulet"); yoksa null. */
export function boatText(t: BoatText, path: string, values?: Record<string, string | number>): string | null {
  const key = path as Parameters<BoatText>[0]
  return t.has(key) ? (t as (k: string, v?: Record<string, string | number>) => string)(key, values) : null
}

/** Hazır listeden seçilen İstanbul menüsü, paketi ya da ekstrası aktif dilde; kaptanın kendi yazdığı ad, ilanın çevirisinden (translated) gelir. */
export function offerName(name: string, t: BoatText, locale: Locale, translated?: Record<string, string>): string {
  return (locale === 'tr' ? null : boatText(t, `offerNames.${slugifyDestination(name)}`)) ?? translated?.[name] ?? name
}

/** İlan no: "48213". Numara gelmezse kimliğin son 8 karakteri (ilan adresinin sonundaki). */
export function listingRef(boat: { id: string; listingNo?: number | null }): string {
  return boat.listingNo ? String(boat.listingNo) : boat.id.slice(-8).toUpperCase()
}

export function boatTypeLabel(type: { key: string; label: string } | null | undefined, t: BoatText): string | null {
  if (!type) return null
  return boatText(t, `types.${type.key}`) ?? type.label
}

export function listingModelLabel(key: string, t: BoatText, fallback?: string): string {
  return boatText(t, `models.${key}`) ?? fallback ?? key
}

export function priceUnit(listingModelKey: string | null | undefined, t: BoatText): string {
  return boatText(t, `units.${listingModelKey}`) ?? t('units.daily')
}

/** Yazılış dile göre değişir, para birimi değişmez (kur çevrilmez). */
export function formatMoney(amount: number, currency = 'TRY', locale: Locale = 'tr'): string {
  try {
    return new Intl.NumberFormat(INTL_LOCALE[locale], {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
      // "TRY 4,500" değil "₺4,500": simge her dilde aynıdır.
      currencyDisplay: 'narrowSymbol',
    }).format(amount)
  } catch {
    return `${amount.toLocaleString(INTL_LOCALE[locale])} ${currency}`
  }
}

/** En düşük fiyatlı seçenek — kartlarda "başlayan fiyat" olarak gösterilir. */
export function lowestPrice<T extends { price: number }>(pricing: T[]): T | null {
  return pricing.filter(p => p.price > 0).reduce<T | null>((min, p) => (!min || p.price < min.price ? p : min), null)
}

export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatDayMonth(d: Date, locale: Locale = 'tr'): string {
  return d.toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' })
}

export function formatLongDate(d: Date, locale: Locale = 'tr'): string {
  return d.toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Türkçe büyük/küçük harf dönüşümünden kalan birleşik noktayı ("i̇") temizler. */
export function cleanText(s: string): string {
  return s.replace(/i\u0307/g, 'i').replace(/I\u0307/g, 'İ')
}

/** Teknik özelliklerde gelen ham enum değerlerini okunur hale getirir. */
export function prettyValue(v: string, t: BoatText): string {
  return (/^\w+$/.test(v) ? boatText(t, `values.${v}`) : null) ?? cleanText(v)
}

const DURATION_KEYS = { saat: 'duration.hour', gün: 'duration.day', gece: 'duration.night', 'saat/gün': 'duration.hourPerDay' } as const

/**
 * Kaptan panelinin listelerinden seçilip Türkçe kaydedilen değerler ("4 saat", "Cumartesi", "Fiyata dahil")
 * aktif dilde yazılır; kaptanın kendi yazdığı metin olduğu gibi kalır.
 */
export function ruleValue(v: string, t: BoatText): string {
  if (v === FUEL_INCLUDED_NOTE) return t('fees.included')
  if (v === FUEL_EXCLUDED_NOTE) return t('fees.notIncluded')
  const day = (WEEKDAY_OPTIONS as readonly string[]).indexOf(v)
  if (day >= 0) return boatText(t, `days.${day}`) ?? v
  const duration = /^([1-9]\d{0,2}) (saat\/gün|saat|gün|gece)$/.exec(v)
  return duration ? t(DURATION_KEYS[duration[2] as keyof typeof DURATION_KEYS], { count: Number(duration[1]) }) : v
}

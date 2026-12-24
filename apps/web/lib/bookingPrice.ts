import { hourlyRentalTotal, isIstanbulBoat, minRentalHours, readIstanbulProfile, type IstanbulHourPrices } from '@ahoy/shared'
import { toISODate, type BoatText } from './boatFormat'

const DAY = 86_400_000

export interface PriceOption {
  listingModelKey: string
  listingModelLabel?: string
  price: number
  currency: string
}

export interface Estimate {
  /** Süre: 4 saat, 5 gün, 3 gece, 1 hafta. */
  unit: 'hour' | 'day' | 'night' | 'week'
  count: number
  total: number
  /** Birim fiyat: seçilen günlerin hepsi aynı fiyattaysa o fiyat, değilse null (karışık). */
  unitPrice: number | null
}

/** Kaptanın takvimde belirli günlere verdiği fiyat (SerializedBoatDTO.dayPrices). */
export interface DayPrice {
  date: string
  listingModelKey: string
  price: number
}

/** "5 gün" / "5 days" */
export const durationLabel = (e: Pick<Estimate, 'unit' | 'count'>, t: BoatText): string => t(`duration.${e.unit}`, { count: e.count })

/** "10:30" → 630 dakika */
export function minutesOf(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

/**
 * Tahmini tutar — kesin tutarı kaptan onayda belirler.
 * hourPrices: İstanbul ilanında süreye özel toplam fiyatlar; o güne özel fiyat verilmişse geçmez.
 * daily: gün sayısı (uçlar dahil), overnight: gece, weekly_charter: hafta (yukarı yuvarlanır), hourly: saat.
 */
export function estimatePrice(
  option: PriceOption | null,
  start: Date | null,
  end: Date | null,
  startTime?: string | null,
  endTime?: string | null,
  dayPrices?: readonly DayPrice[] | null,
  hourPrices?: IstanbulHourPrices | null,
): Estimate | null {
  if (!option || !start || !end) return null
  const nights = Math.max(0, Math.round((end.getTime() - start.getTime()) / DAY))
  // Gün bazlı fiyat varsa o gün için onu, yoksa standart fiyatı kullan.
  const special = new Map(
    (dayPrices ?? []).filter(d => d.listingModelKey === option.listingModelKey).map(d => [d.date, d.price]),
  )
  const priceOn = (offset: number) => special.get(toISODate(new Date(start.getTime() + offset * DAY))) ?? option.price
  const sumDays = (count: number) => {
    const list = Array.from({ length: count }, (_, i) => priceOn(i))
    return { total: list.reduce((a, b) => a + b, 0), unitPrice: list.every(p => p === list[0]) ? (list[0] ?? option.price) : null }
  }
  switch (option.listingModelKey) {
    case 'hourly': {
      if (!startTime || !endTime) return null
      const hours = (minutesOf(endTime) - minutesOf(startTime)) / 60
      if (hours <= 0) return null
      const perHour = priceOn(0)
      const total = perHour === option.price ? hourlyRentalTotal(hours, perHour, hourPrices) : hours * perHour
      return { unit: 'hour', count: hours, total, unitPrice: total === hours * perHour ? perHour : null }
    }
    case 'daily':
      return { unit: 'day', count: nights + 1, ...sumDays(nights + 1) }
    case 'overnight':
      return nights > 0 ? { unit: 'night', count: nights, ...sumDays(nights) } : null
    case 'weekly_charter': {
      const weeks = Math.max(1, Math.ceil(nights / 7))
      return { unit: 'week', count: weeks, total: weeks * option.price, unitPrice: option.price }
    }
    default:
      return null
  }
}

/** İstanbul ilanının süreye özel fiyatları (yoksa null). */
export function hourPricesOf(rules: Record<string, unknown> | null): IstanbulHourPrices | null {
  return isIstanbulBoat(rules) ? (readIstanbulProfile(rules).pricing?.hourPrices ?? null) : null
}

/** Ön ödeme oranı (structuredRules.deposit_type_payment_before) */
export function depositRatio(key: unknown): number | null {
  if (key === 'percent_20') return 0.2
  if (key === 'percent_50') return 0.5
  if (key === 'full') return 1
  return null
}

export interface CheckoutParams {
  start: Date | null
  end: Date | null
  guests: number
  model: string | null
  startTime: string | null
  endTime: string | null
}

/** "2026-11-29" → yerel tarih (geçersizse null). Adres çubuğundaki tarihler için. */
export const parseDate = (v: string | null | undefined) => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const [y, m, d] = v.split('-').map(Number)
  const date = new Date(y!, m! - 1, d!)
  return Number.isNaN(date.getTime()) ? null : date
}
const parseTime = (v: string | null | undefined) => (v && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null)

export function parseCheckoutParams(sp: Record<string, string | undefined>): CheckoutParams {
  const guests = Number(sp.guests)
  return {
    start: parseDate(sp.start),
    end: parseDate(sp.end),
    guests: Number.isInteger(guests) && guests > 0 ? guests : 1,
    model: sp.model ?? null,
    startTime: parseTime(sp.from),
    endTime: parseTime(sp.to),
  }
}

/** `listingPath`: the listing's own address (lib/listingUrl). */
export function checkoutHref(listingPath: string, p: CheckoutParams): string {
  const qs = new URLSearchParams()
  if (p.start) qs.set('start', toISODate(p.start))
  if (p.end) qs.set('end', toISODate(p.end))
  qs.set('guests', String(p.guests))
  if (p.model) qs.set('model', p.model)
  if (p.startTime) qs.set('from', p.startTime)
  if (p.endTime) qs.set('to', p.endTime)
  return `${listingPath}/rezervasyon?${qs}`
}

/** 08:00 – 22:00 arası yarım saatlik seçenekler */
export const TIME_OPTIONS = Array.from({ length: 29 }, (_, i) => {
  const mins = 8 * 60 + i * 30
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
})

/** Saatlik ilanın saat kuralı: İstanbul'da yalnız tam saatler; her ilanda kaptanın en kısa turu. */
export interface HourRules {
  times: readonly string[]
  minHours: number | null
}

export function hourRulesOf(rules: Record<string, unknown> | null): HourRules {
  return {
    times: isIstanbulBoat(rules) ? TIME_OPTIONS.filter(t => t.endsWith(':00')) : TIME_OPTIONS,
    minHours: minRentalHours(rules),
  }
}

/** Seçilen başlangıca göre bitiş saatleri: kaptanın en kısa turundan kısa olanlar listelenmez. */
export function endTimesFor(r: HourRules, start: string | null): string[] {
  const from = minutesOf(start ?? r.times[0]!)
  return r.times.filter(t => minutesOf(t) > from && minutesOf(t) - from >= (r.minHours ?? 0) * 60)
}

/** Sonuna en kısa tur sığan başlangıç saatleri. */
export function startTimesFor(r: HourRules): string[] {
  return r.times.filter(t => endTimesFor(r, t).length > 0)
}

export function hoursAreValid(r: HourRules, start: string | null, end: string | null): boolean {
  return !!start && !!end && r.times.includes(start) && endTimesFor(r, start).includes(end)
}

/** Başlangıç değişince artık uymayan bitiş saati silinir. */
export function withStartTime<T extends { startTime: string | null; endTime: string | null }>(r: HourRules, v: T, start: string | null): T {
  return { ...v, startTime: start, endTime: start && !hoursAreValid(r, start, v.endTime) ? null : v.endTime }
}

/** Aramadan gelen saatlik kiralama saatleri ("10:00"–"14:00"): ikisi de seçenek listesinde ve sıralı olmalı. */
export function readTimes(from?: string | null, to?: string | null): { from: string; to: string } | null {
  if (!from || !to || !TIME_OPTIONS.includes(from) || !TIME_OPTIONS.includes(to)) return null
  return minutesOf(to) > minutesOf(from) ? { from, to } : null
}

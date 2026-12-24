import {
  DAY_RENTAL_START,
  busyMinutes,
  clockMinutes,
  clockOf,
  estimateRental,
  isClock,
  isIstanbulBoat,
  readIstanbulProfile,
  tourDayOf,
  tourEnds,
  tourStarts,
  turkeyNow,
  type IstanbulHourPrices,
  type RentalEstimate,
  type TourDay,
} from '@ahoy/shared'
import type { BlockedRange } from './api'
import { toISODate, type BoatText } from './boatFormat'

export interface PriceOption {
  listingModelKey: string
  listingModelLabel?: string
  price: number
  currency: string
}

export type Estimate = RentalEstimate

/** Kaptanın takvimde belirli günlere verdiği fiyat (SerializedBoatDTO.dayPrices). */
export interface DayPrice {
  date: string
  listingModelKey: string
  price: number
}

/** "5 gün" / "5 days" */
export const durationLabel = (e: Pick<Estimate, 'unit' | 'count'>, t: BoatText): string => t(`duration.${e.unit}`, { count: e.count })

/**
 * Tahmini tutar. Aynı hesabı API de yapıp talebe yazar (packages/shared/src/booking-estimate.ts);
 * kaptan bundan farklı bir fiyat yazarsa misafire sorulur.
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
  return estimateRental(option, toISODate(start), toISODate(end), startTime, endTime, dayPrices, hourPrices)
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
const parseTime = (v: string | null | undefined) => (isClock(v) ? v : null)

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

/** Saatlik ilanın saat kuralı: teknenin tur saatleri ve en kısa tur; güne göre dolu ve geçmiş saatler çıkar. */
export interface HourRules extends TourDay {
  /** O günün dolu dakikaları (seçilen gün yoksa boş). */
  busy: Array<[number, number]>
  /** Bugün için: bu dakikadan sonraki başlangıçlar. */
  after: number
}

export const hourRulesOf = (rules: Record<string, unknown> | null): HourRules => ({ ...tourDayOf(rules), busy: [], after: -1 })

/** Seçilen günün saatleri: başka turlar, kapalı saatler ve (bugünse) geçen saatler düşülür. */
export function rulesForDay(r: HourRules, day: Date | null, blocked: readonly BlockedRange[]): HourRules {
  if (!day) return r
  const iso = toISODate(day)
  const now = turkeyNow()
  return { ...r, busy: busyMinutes(iso, blocked), after: iso === now.day ? now.minutes : iso < now.day ? Infinity : -1 }
}

/** Seçilen başlangıca göre bitiş saatleri; gece yarısından sonrakiler ertesi güne aittir ("01:00"). */
export function endTimesFor(r: HourRules, start: string | null): string[] {
  return start ? tourEnds(r, clockMinutes(start), r.busy).map(clockOf) : []
}

/** Sonuna en kısa tur sığan başlangıç saatleri. */
export function startTimesFor(r: HourRules): string[] {
  return tourStarts(r, r.busy, r.after).map(clockOf)
}

export function hoursAreValid(r: HourRules, start: string | null, end: string | null): boolean {
  return !!start && !!end && startTimesFor(r).includes(start) && endTimesFor(r, start).includes(end)
}

/** Başlangıç değişince artık uymayan bitiş saati silinir. */
export function withStartTime<T extends { startTime: string | null; endTime: string | null }>(r: HourRules, v: T, start: string | null): T {
  return { ...v, startTime: start, endTime: start && !hoursAreValid(r, start, v.endTime) ? null : v.endTime }
}

interface TimedTrip {
  range: { start: Date | null; end: Date | null }
  startTime: string | null
  endTime: string | null
}

/** Gün ya da doluluk değişince o güne uymayan saatler silinir. */
export function fitTimes<T extends TimedTrip>(trip: T, hours: HourRules | null, blocked: readonly BlockedRange[]): T {
  if (!hours || !trip.startTime || !trip.range.start) return trip
  const day = rulesForDay(hours, trip.range.start, blocked)
  if (!startTimesFor(day).includes(trip.startTime)) return { ...trip, startTime: null, endTime: null }
  return trip.endTime && !endTimesFor(day, trip.startTime).includes(trip.endTime) ? { ...trip, endTime: null } : trip
}

/** Takvimde seçilebilecek günler (Türkiye saatiyle). Saatlikte bir gün ancak hiç saati kalmadıysa kapalıdır. */
export function calendarLimits(hours: HourRules | null, blocked: readonly BlockedRange[]) {
  const now = turkeyNow()
  const from = parseDate(now.day)!
  if (hours) return { from, isFull: (day: Date) => startTimesFor(rulesForDay(hours, day, blocked)).length === 0 }
  // Günlük kiralama sabah başlar: o saat geçtiyse bugün seçilemez.
  if (now.minutes >= clockMinutes(DAY_RENTAL_START)) from.setDate(from.getDate() + 1)
  return { from, blocked: [...blocked] }
}

/** Aramadan gelen saatlik kiralama saatleri ("22:00"–"02:00" gece turudur). İlana uymuyorsa ilanda yeniden seçilir. */
export function readTimes(from?: string | null, to?: string | null): { from: string; to: string } | null {
  return isClock(from) && isClock(to) && from !== to ? { from, to } : null
}

import { addDays, type RentalSearch } from '@ahoy/shared'
import type { PublicBoatSummary } from './api'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { cleanText, formatDayMonth, type BoatText } from './boatFormat'
import { placeName } from '@/i18n/text'
import { parseDate } from './bookingPrice'
import { sameProvince } from './places'

/** "Yakında" sayılan en uzak kuş uçuşu mesafe (km). */
export const NEARBY_KM = 60

export const searchQuery = (s: RentalSearch): string =>
  new URLSearchParams({ start: s.start, end: s.end, ...(s.from && s.to ? { from: s.from, to: s.to } : {}) }).toString()

/** "13 Oca", "13 Oca – 17 Oca", "13 Oca · 14:00–17:00" */
export function searchText(s: RentalSearch, locale: Locale): string {
  const day = (iso: string) => formatDayMonth(parseDate(iso)!, locale)
  if (s.start !== s.end) return `${day(s.start)} – ${day(s.end)}`
  return s.from && s.to ? `${day(s.start)} · ${s.from}–${s.to}` : day(s.start)
}

/** Aranandan başka bir zaman, arananla ilişkisiyle: "Ertesi gün müsait · 13 Oca", "Aynı gün 16:00–19:00 müsait". */
export function alternativeText(wanted: RentalSearch, alt: RentalSearch, t: BoatText, locale: Locale): string {
  if (alt.start === wanted.start) return t('free.sameDay', { from: alt.from ?? '', to: alt.to ?? '' })
  const when = searchText(alt, locale)
  if (wanted.start === wanted.end) {
    if (alt.start === addDays(wanted.start, 1)) return t('free.nextDay', { when })
    if (alt.start === addDays(wanted.start, -1)) return t('free.previousDay', { when })
  } else {
    if (alt.start === addDays(wanted.start, 7)) return t('free.nextWeek', { when })
    if (alt.start === addDays(wanted.start, -7)) return t('free.previousWeek', { when })
  }
  return t('free.on', { when })
}

type Point = { lat: number; lng: number }

export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** Teknelerin kalkış noktalarının ortası; hiçbirinin noktası yoksa null. */
export function centerOf(boats: readonly PublicBoatSummary[]): Point | null {
  const points = boats.flatMap(b => (b.location ? [b.location] : []))
  if (points.length === 0) return null
  return { lat: points.reduce((s, p) => s + p.lat, 0) / points.length, lng: points.reduce((s, p) => s + p.lng, 0) / points.length }
}

export interface NearbyBoat {
  boat: PublicBoatSummary
  /** null: noktası bilinmiyor, aynı ilde. */
  km: number | null
}

/** Aranan yerin çevresindeki tekneler, yakından uzağa; gerçek ilanlar örneklerin önünde. */
export function nearbyBoats(boats: readonly PublicBoatSummary[], center: Point | null, place: string | null): NearbyBoat[] {
  return boats
    .map(boat => ({ boat, km: center && boat.location ? distanceKm(center, boat.location) : null }))
    .filter(({ boat, km }) => (km === null ? !!place && sameProvince(boat.city, place) : km <= NEARBY_KM))
    .sort((a, b) => Number(!!a.boat.isSample) - Number(!!b.boat.isSample) || (a.km ?? NEARBY_KM) - (b.km ?? NEARBY_KM))
}

/** "3,4 km uzakta · Bebek" */
export function nearbyText({ boat, km }: NearbyBoat, t: BoatText, locale: Locale): string {
  const place = boat.city ? placeName(cleanText(boat.city), locale) : null
  if (km === null) return place ?? t('free.nearby')
  const away = t('free.away', { km: Math.max(km, 0.1).toLocaleString(INTL_LOCALE[locale], { maximumFractionDigits: km < 10 ? 1 : 0 }) })
  return place ? `${away} · ${place}` : away
}

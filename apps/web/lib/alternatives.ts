import { addDays, type RentalSearch } from '@ahoy/shared'
import type { PublicBoatSummary } from './api'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { cleanText, formatDayMonth, type BoatText } from './boatFormat'
import { placeName } from '@/i18n/text'
import { parseDate } from './bookingPrice'
import type { BBox } from './geoArea'
import { inSameProvince, isInProvince } from './places'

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

export interface NearbyBoat {
  boat: PublicBoatSummary
  /** null: noktası bilinmiyor, aynı ilde. */
  km: number | null
}

/** Aranan yerin çevresindeki tekneler, yakından uzağa; gerçek ilanlar örneklerin önünde. */
export function nearbyBoats(boats: readonly PublicBoatSummary[], center: Point | null, place: string | null): NearbyBoat[] {
  return boats
    .map(boat => ({ boat, km: center && boat.location ? distanceKm(center, boat.location) : null }))
    .filter(({ boat, km }) => (km === null ? !!place && inSameProvince(boat, place) : km <= NEARBY_KM))
    .sort((a, b) => Number(!!a.boat.isSample) - Number(!!b.boat.isSample) || (a.km ?? NEARBY_KM) - (b.km ?? NEARBY_KM))
}

/** Yer araması, o yerin ilanları bitince bu uzaklığa kadar olan yerlerle sürer (km, kuş uçuşu). */
export const REACH_KM = 80
/** O uzaklıkta da ilan yoksa: en yakın gerçek ilanların bulunduğu yer sayısı. */
const FARTHEST_PLACES = 3

/** Teknelerin kalkış noktalarını çevreleyen kutu; hiçbirinin noktası yoksa null. */
export function boxOf(boats: readonly PublicBoatSummary[]): BBox | null {
  const points = boats.flatMap(b => (b.location ? [b.location] : []))
  if (points.length === 0) return null
  const lats = points.map(p => p.lat)
  const lngs = points.map(p => p.lng)
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)]
}

/**
 * Aranan yerin dışındaki tekneler, yakından uzağa. Uzaklık yerin ortasından yazılır; "yakın" sayılması
 * için yerin sınırına bakılır (bir il aranınca hemen yanındaki ilçe ortasından uzaktadır).
 */
export function boatsAround(boats: readonly PublicBoatSummary[], box: BBox | null, place: string): { near: NearbyBoat[]; far: NearbyBoat[] } {
  const near: NearbyBoat[] = []
  const far: NearbyBoat[] = []
  for (const boat of boats) {
    const at = boat.location
    if (!box || !at) {
      if (inSameProvince(boat, place)) near.push({ boat, km: null })
      continue
    }
    const [west, south, east, north] = box
    const km = distanceKm({ lat: (south + north) / 2, lng: (west + east) / 2 }, at)
    const edge = { lat: Math.min(north, Math.max(south, at.lat)), lng: Math.min(east, Math.max(west, at.lng)) }
    ;(distanceKm(edge, at) <= REACH_KM ? near : far).push({ boat, km })
  }
  const byKm = (a: NearbyBoat, b: NearbyBoat) => (a.km ?? Infinity) - (b.km ?? Infinity)
  return { near: near.sort(byKm), far: far.filter(n => !n.boat.isSample).sort(byKm) }
}

/** İstanbul'un iskeleleri tek yerdir: her semt ayrı bir başlık olmasın. */
const ONE_CITY = 'İstanbul'

export interface PlaceGroup {
  /** "Alaçatı" */
  place: string
  /** En yakın ilanının uzaklığı; noktası bilinmiyorsa null. */
  km: number | null
  boats: NearbyBoat[]
}

/** Yakındaki tekneler yer yer: önce gerçek ilanı olan yerler, sonra yalnız örnekler; ikisi de yakından uzağa. */
export function byPlace(list: readonly NearbyBoat[], limit = Infinity): PlaceGroup[] {
  const groups = new Map<string, PlaceGroup>()
  for (const n of list) {
    const place = isInProvince(n.boat, ONE_CITY) ? ONE_CITY : cleanText(n.boat.city ?? n.boat.province ?? '')
    if (!place) continue
    const group = groups.get(place)
    if (group) group.boats.push(n)
    else groups.set(place, { place, km: n.km, boats: [n] })
  }
  const onlySamples = (g: PlaceGroup) => Number(g.boats.every(n => n.boat.isSample))
  return [...groups.values()].sort((a, b) => onlySamples(a) - onlySamples(b)).slice(0, limit)
}
/** Yakında hiç ilan yokken gösterilecek en yakın yerler. */
export const nearestPlaces = (list: readonly NearbyBoat[]) => byPlace(list, FARTHEST_PLACES)
export const isOneCity = (place: string) => place === ONE_CITY

/** 3.42 → "3,4"; 10 km'den sonra tam sayı. */
export const kmText = (km: number, locale: Locale) =>
  Math.max(km, 0.1).toLocaleString(INTL_LOCALE[locale], { maximumFractionDigits: km < 10 ? 1 : 0 })

/** "3,4 km uzakta · Bebek" */
export function nearbyText({ boat, km }: NearbyBoat, t: BoatText, locale: Locale, name: string | null = boat.city): string {
  const place = name ? placeName(cleanText(name), locale) : null
  if (km === null) return place ?? t('free.nearby')
  const away = t('free.away', { km: kmText(km, locale) })
  return place ? `${away} · ${place}` : away
}

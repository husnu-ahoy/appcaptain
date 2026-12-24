import type { useTranslations } from 'next-intl'
import { readIstanbulProfile } from '@ahoy/shared'
import type { Locale } from '@/i18n/config'
import { inPlace, placeName } from '@/i18n/text'
import type { PublicBoatDetail, PublicBoatSummary } from '@/lib/api'
import { cleanText, type BoatText } from '@/lib/boatFormat'
import { destinationByName, type DestinationCard } from '@/lib/destinations'
import { RENTAL_KINDS, kindLabel, kindOfType, kindPlacePath, placeSlug, type RentalKind } from '@/lib/listingUrl'

/**
 * Internal links at the bottom of a listing: the nearest destination pages, and the
 * boat-type pages of the listing's place ("Gulet kiralama Bodrum"). Only places that
 * have a page and boat types that have boats there; no counts.
 */

export interface ListingPlace {
  slug: string
  name: string
  /** A published destination page (/tekne-kiralama/{slug}); otherwise only the city's type pages exist. */
  destination: boolean
}

export interface ListingLinkGroup {
  title: string
  items: Array<{ href: string; label: string; name?: string }>
}

/** Texts: messages "rental", "listing.links" and "boat". */
export interface LinkTexts {
  t: ReturnType<typeof useTranslations<'rental'>>
  links: ReturnType<typeof useTranslations<'listing.links'>>
  boatT: BoatText
  locale: Locale
}

/** Nearest destinations no further than this (straight line). */
const NEARBY_KM = 150
const NEARBY_LIMIT = 12

const km = (aLat: number, aLng: number, bLat: number, bLng: number) => {
  const toRad = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(toRad(bLat - aLat) / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(toRad(bLng - aLng) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

const feature = (boat: PublicBoatDetail, key: string) => boat.features.find(f => f.key === key)?.value?.trim() || null

/**
 * Where the listing is: `specific` is the smallest page it belongs to (Bebek), `broad` the
 * largest (İstanbul), from the API's destinations. Older APIs and boats without a confirmed
 * departure point fall back to the İstanbul harbour the captain chose and the city's name.
 */
export function listingPlaces(boat: PublicBoatDetail, published: DestinationCard[]): { specific: ListingPlace | null; broad: ListingPlace | null } {
  const page = (slug: string, name: string): ListingPlace => ({ slug, name, destination: true })
  const dests = boat.destinations ?? []
  if (dests.length > 0) {
    const first = dests[0]!
    const last = dests[dests.length - 1]!
    const broad = last !== first ? page(last.slug, last.name) : first.parent ? page(first.parent.slug, first.parent.name) : page(first.slug, first.name)
    return { specific: page(first.slug, first.name), broad }
  }
  const city = feature(boat, 'city')
  const byName = city ? destinationByName(published, cleanText(city)) : undefined
  const cityPlace = byName ? page(byName.slug, byName.name) : city ? { slug: placeSlug(city), name: cleanText(city), destination: false } : null
  const port = readIstanbulProfile(boat.structuredRules as Record<string, unknown> | null).ports?.[0]
  const harbour = port ? published.find(d => d.slug === port) : undefined
  return { specific: harbour ? page(harbour.slug, harbour.name) : cityPlace, broad: cityPlace ?? (harbour ? page(harbour.slug, harbour.name) : null) }
}

/** "Bebek yakınındaki tekne kiralama noktaları": published destinations around the boat, nearest first. */
export function nearbyLinks(boat: PublicBoatDetail, published: DestinationCard[], places: ReturnType<typeof listingPlaces>, { t, links, boatT, locale }: LinkTexts): ListingLinkGroup | null {
  const lat = Number(feature(boat, 'latitude'))
  const lng = Number(feature(boat, 'longitude'))
  const own = published.find(d => d.slug === places.specific?.slug)
  const from =
    Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0) ? { lat, lng } : (own?.center ?? null)
  if (!from) return null
  const skip = new Set([...(boat.destinations ?? []).map(d => d.slug), places.specific?.slug, places.broad?.slug])
  const items = published
    .filter((d): d is DestinationCard & { center: { lat: number; lng: number } } => !!d.center && !skip.has(d.slug))
    .map(d => ({ d, dist: km(from.lat, from.lng, d.center.lat, d.center.lng) }))
    .filter(x => x.dist <= NEARBY_KM)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, NEARBY_LIMIT)
    .map(({ d }) => ({ href: `/tekne-kiralama/${d.slug}`, name: placeName(d.name, locale), label: t('kindRentalIn', { type: kindLabel(null, boatT), place: placeName(d.name, locale) }) }))
  if (items.length === 0) return null
  const where = places.specific?.name ?? cleanText(feature(boat, 'city') ?? '')
  return { title: where ? links('near', { place: placeName(where, locale) }) : links('nearby'), items }
}

/**
 * "İstanbul'da tekne tipleri ve kiralama seçenekleri": the place's page for all boats, and one
 * page per boat type that has boats there (the listing's own type always), most boats first.
 */
export function typeLinks(
  boat: PublicBoatDetail,
  places: ReturnType<typeof listingPlaces>,
  placeBoats: PublicBoatSummary[],
  { t, links, boatT, locale }: LinkTexts,
): ListingLinkGroup | null {
  const label = (kind: RentalKind | null, name: string) => t('kindRentalIn', { type: kindLabel(kind, boatT), place: placeName(name, locale) })
  const place = places.broad ?? places.specific
  if (!place) return null
  const counts = new Map<RentalKind, number>()
  const own = kindOfType(boat.boatType?.key)
  if (own) counts.set(own, 0)
  for (const b of placeBoats) {
    const kind = kindOfType(b.boatType?.key)
    if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1)
  }
  const kinds = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || RENTAL_KINDS.indexOf(a[0]) - RENTAL_KINDS.indexOf(b[0]))
    .map(([k]) => k)

  const items: ListingLinkGroup['items'] = []
  if (place.destination) items.push({ href: `/tekne-kiralama/${place.slug}`, label: label(null, place.name) })
  const specific = places.specific
  if (specific && specific.destination && specific.slug !== place.slug) {
    items.push({ href: `/tekne-kiralama/${specific.slug}`, label: label(null, specific.name) })
  }
  for (const k of kinds) items.push({ href: kindPlacePath(k, place.slug), label: label(k, place.name) })
  if (items.length === 0) return null
  return { title: links('types', { where: inPlace(place.name, locale) }), items }
}

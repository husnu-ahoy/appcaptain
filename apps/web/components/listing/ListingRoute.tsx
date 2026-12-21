import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { isSampleListing } from '@ahoy/shared'
import ListingDetail from './ListingDetail'
import ListingPlaceLinks from './ListingPlaceLinks'
import { fetchBoatByRef, fetchBoats, fetchChatEnabled, type PublicBoatDetail } from '@/lib/api'
import { boatTypeLabel, cleanText } from '@/lib/boatFormat'
import { readTimes } from '@/lib/bookingPrice'
import { fetchDestinationBoats, fetchPublishedDestinations } from '@/lib/destinations'
import { buildListingFaq, faqRegion } from '@/lib/listingFaq'
import { listingPlaces, nearbyLinks, typeLinks } from '@/lib/listingLinks'
import { listingPathOfDetail, placeSlug, refFromSegment } from '@/lib/listingUrl'
import { faqLd, ldJson, listingLd } from '@/lib/structuredData'

/**
 * A listing at its search-friendly address (lib/listingUrl): /{type}-kiralama/{city}/{…}-{ref}.
 * Shared by app/[kind]/[place]/[listing] and app/tekne-kiralama/[slug]/[listing]. Any other
 * spelling of the address (old title, other city) redirects permanently to the current one.
 */

export type ListingSearchParams = Record<string, string | string[] | undefined>

/** The same query string, for redirects (dates and hours the search sent along). */
export function queryOf(sp: ListingSearchParams | undefined): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(sp ?? {})) {
    if (typeof v === 'string') qs.append(k, v)
    else if (Array.isArray(v)) v.forEach(x => qs.append(k, x))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

const loadListing = async (segment: string) => {
  const ref = refFromSegment(segment)
  return ref ? fetchBoatByRef(ref) : null
}

const cityOf = (boat: PublicBoatDetail) => cleanText(boat.features.find(f => f.key === 'city')?.value ?? '')

export async function listingMetadata(segment: string): Promise<Metadata> {
  const boat = await loadListing(segment)
  if (!boat) return { title: 'İlan bulunamadı — AhoyBoat', robots: { index: false, follow: false } }
  const city = cityOf(boat)
  const type = boatTypeLabel(boat.boatType) ?? 'Tekne'
  const rental = `${city ? `${city} ` : ''}${type.toLocaleLowerCase('tr')} kiralama`
  const name = boat.title ? cleanText(boat.title) : null
  const title = name ? `${name} · ${rental} — AhoyBoat` : `${rental.charAt(0).toLocaleUpperCase('tr')}${rental.slice(1)} — AhoyBoat`
  const description =
    boat.description?.trim().slice(0, 160) ||
    `${name ?? type}: ${rental}. Fotoğrafları, fiyatları ve koşulları incele, tarihini seç ve kaptana rezervasyon talebini gönder.`
  const cover = boat.photos.find(p => p.isCover && p.publicUrl)?.publicUrl ?? boat.photos.find(p => p.publicUrl)?.publicUrl
  const url = listingPathOfDetail(boat)
  return {
    title,
    description,
    // Dates in the query (?start=…) open the same listing: one canonical page for search engines.
    alternates: { canonical: url },
    // Örnek ilanlar arama motorlarında görünmez.
    ...(isSampleListing(boat.structuredRules) ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, type: 'website', url, ...(cover ? { images: [{ url: cover }] } : {}) },
    twitter: { card: cover ? 'summary_large_image' : 'summary', title, description, ...(cover ? { images: [cover] } : {}) },
  }
}

export default async function ListingRoute({
  path,
  segment,
  searchParams,
}: {
  /** The requested path, to compare with the listing's current address. */
  path: string
  segment: string
  searchParams: ListingSearchParams
}) {
  const boat = await loadListing(segment)
  if (!boat) notFound()
  const canonical = listingPathOfDetail(boat)
  if (path !== canonical) permanentRedirect(`${canonical}${queryOf(searchParams)}`)

  const one = (k: string) => (typeof searchParams[k] === 'string' ? (searchParams[k] as string) : undefined)
  const [list, assistant, published] = await Promise.all([fetchBoats({ limit: 100 }), fetchChatEnabled(), fetchPublishedDestinations()])

  // Benzer tekneler: önce aynı şehir, sonra aynı tip, sonra diğerleri.
  const city = boat.features.find(f => f.key === 'city')?.value ?? null
  const score = (b: (typeof list.items)[number]) => (city && b.city === city ? 2 : 0) + (b.boatType?.key === boat.boatType?.key ? 1 : 0)
  const similar = list.items
    .filter(b => b.id !== boat.id)
    // Benzer teknelerde örnek ilanlar sona kalır.
    .sort((a, b) => Number(!!a.isSample) - Number(!!b.isSample) || score(b) - score(a))
    .slice(0, 6)

  // Alt bağlantılar: ilanın bulunduğu yer, yakındaki destinasyonlar, o yerdeki tekne tipleri.
  const places = listingPlaces(boat, published)
  const typePlace = places.broad ?? places.specific
  const placeBoats = typePlace?.destination
    ? await fetchDestinationBoats(typePlace.slug).catch(() => [])
    : typePlace
      ? list.items.filter(b => placeSlug(b.city) === typePlace.slug)
      : []
  const nearby = nearbyLinks(boat, published, places)
  const types = typeLinks(boat, places, placeBoats)

  const sample = isSampleListing(boat.structuredRules)
  const region = faqRegion(boat, [...(boat.destinations ?? []).map(d => d.slug), places.broad?.slug ?? ''])
  const faq = buildListingFaq(boat, region)

  return (
    <>
      {!sample && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(listingLd(boat)) }} />}
      {!sample && faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqLd(faq)) }} />}
      <ListingDetail
        boat={boat}
        similar={similar}
        initialStart={one('start')}
        initialEnd={one('end')}
        initialTimes={readTimes(one('from'), one('to'))}
        assistant={assistant}
        faq={faq}
        placeLinks={<ListingPlaceLinks nearby={nearby} types={types} />}
      />
    </>
  )
}

import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound, permanentRedirect } from 'next/navigation'
import { isSampleListing, similarBoats } from '@ahoy/shared'
import ListingDetail from './ListingDetail'
import ListingPlaceLinks from './ListingPlaceLinks'
import { fetchBoatByRef, fetchBoats, fetchChatEnabled, MAP_RESULT_LIMIT, type PublicBoatDetail } from '@/lib/api'
import { boatTypeLabel, cleanText } from '@/lib/boatFormat'
import { readTimes } from '@/lib/bookingPrice'
import { fetchDestinationBoats, fetchPublishedDestinations } from '@/lib/destinations'
import { buildListingFaq, faqRegion } from '@/lib/listingFaq'
import { listingPlaces, nearbyLinks, typeLinks } from '@/lib/listingLinks'
import { listingPathIn, listingPathOfDetail, placeSlug, refFromSegment } from '@/lib/listingUrl'
import type { Locale } from '@/i18n/config'
import { LISTING_NAMESPACES } from '@/i18n/messages'
import PageMessages from '@/i18n/PageMessages'
import { localizePath } from '@/i18n/routes'
import { isEnglishIndexed } from '@/i18n/seo'
import { inSentence, placeName } from '@/i18n/text'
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

/** Is this the listing's current address in this language? path: site path with the listing part as requested. */
export function isCurrentPath(path: string, canonical: string, locale: Locale): boolean {
  const own = localizePath(canonical, locale).split('/').pop()
  return path === canonical.replace(/[^/]+$/, own ?? '')
}

const loadListing = async (segment: string, locale: Locale) => {
  const ref = refFromSegment(segment)
  return ref ? fetchBoatByRef(ref, locale) : null
}

const cityOf = (boat: PublicBoatDetail) => cleanText(boat.features.find(f => f.key === 'city')?.value ?? '')

/** hreflang: ilanın her dildeki kendi adresi; İngilizcesi yalnız çevirisi hazırsa ve İngilizce açıksa. */
function listingAlternates(boat: PublicBoatDetail) {
  if (isSampleListing(boat.structuredRules)) return undefined
  const tr = listingPathIn(boat, 'tr')
  const en = boat.translations?.en ? listingPathIn(boat, 'en') : null
  return tr && en && isEnglishIndexed(en) ? { tr, en: localizePath(en, 'en'), 'x-default': tr } : undefined
}

export async function listingMetadata(segment: string, locale: Locale): Promise<Metadata> {
  const [boat, t, rentalT, boatT] = await Promise.all([
    loadListing(segment, locale),
    getTranslations({ locale, namespace: 'listing.meta' }),
    getTranslations({ locale, namespace: 'rental' }),
    getTranslations({ locale, namespace: 'boat' }),
  ])
  if (!boat) return { title: t('notFound'), robots: { index: false, follow: false } }
  const city = placeName(cityOf(boat), locale)
  const type = boatTypeLabel(boat.boatType, boatT) ?? boatT('boat')
  const kind = inSentence(type, locale)
  const rental = city ? rentalT('placeKind', { place: city, type: kind }) : rentalT('kindRental', { type: kind })
  const name = boat.title ? cleanText(boat.title) : null
  // Öteki dilde arama başlığı ve açıklaması çeviriyle birlikte yazılır; henüz yoksa sayfanın kendi cümlesi kullanılır.
  const title = boat.metaTitle
    ? `${boat.metaTitle} — AhoyBoat`
    : name
      ? t('title', { name, rental })
      : t('titleOnly', { rental: rental.charAt(0).toLocaleUpperCase(locale) + rental.slice(1) })
  const description = boat.metaDescription || (locale === 'tr' && boat.description?.trim().slice(0, 160)) || t('description', { name: name ?? type, rental })
  const cover = boat.photos.find(p => p.isCover && p.publicUrl)?.publicUrl ?? boat.photos.find(p => p.publicUrl)?.publicUrl
  const path = listingPathOfDetail(boat)
  const url = localizePath(path, locale)
  // Çevirisi hazır olmayan ilan öteki dilde açılır ama arama motorlarına gösterilmez.
  const untranslated = locale !== 'tr' && boat.language !== locale
  return {
    title,
    description,
    // Dates in the query (?start=…) open the same listing: one canonical page for search engines.
    alternates: { canonical: url, languages: listingAlternates(boat) },
    // Örnek ilanlar arama motorlarında görünmez.
    ...(isSampleListing(boat.structuredRules) || untranslated ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, type: 'website', url, ...(cover ? { images: [{ url: cover }] } : {}) },
    twitter: { card: cover ? 'summary_large_image' : 'summary', title, description, ...(cover ? { images: [cover] } : {}) },
  }
}

export default async function ListingRoute({
  locale,
  path,
  segment,
  searchParams,
}: {
  locale: Locale
  /** The requested path, to compare with the listing's current address. */
  path: string
  segment: string
  searchParams: ListingSearchParams
}) {
  setRequestLocale(locale)
  const boat = await loadListing(segment, locale)
  if (!boat) notFound()
  const canonical = listingPathOfDetail(boat)
  if (!isCurrentPath(path, canonical, locale)) permanentRedirect(localizePath(`${canonical}${queryOf(searchParams)}`, locale))

  const one = (k: string) => (typeof searchParams[k] === 'string' ? (searchParams[k] as string) : undefined)
  const [list, assistant, published] = await Promise.all([fetchBoats({ limit: MAP_RESULT_LIMIT, locale }), fetchChatEnabled(), fetchPublishedDestinations()])

  // Benzer tekneler: tür, uzaklık, kapasite ve fiyat yakınlığı; örnek ilanlar sona kalır (listing-rank.ts).
  const value = (key: string) => boat.features.find(f => f.key === key)?.value ?? null
  // Az önce yayınlanan ilan listenin önbelleğinde henüz olmayabilir.
  const own = list.items.find(b => b.id === boat.id) ?? { id: boat.id, boatType: boat.boatType, capacity: Number(value('capacity')) || null, pricing: boat.pricing, location: null, city: value('city') }
  const similar = similarBoats(own, list.items, 6)

  // Alt bağlantılar: ilanın bulunduğu yer, yakındaki destinasyonlar, o yerdeki tekne tipleri.
  const places = listingPlaces(boat, published)
  const typePlace = places.broad ?? places.specific
  const placeBoats = typePlace?.destination
    ? await fetchDestinationBoats(typePlace.slug, locale).catch(() => [])
    : typePlace
      ? list.items.filter(b => placeSlug(b.city) === typePlace.slug)
      : []
  const [t, links, boatT, faqT] = await Promise.all([getTranslations('rental'), getTranslations('listing.links'), getTranslations('boat'), getTranslations('listingFaq')])
  const linkTexts = { t, links, boatT, locale }
  const nearby = nearbyLinks(boat, published, places, linkTexts)
  const types = typeLinks(boat, places, placeBoats, linkTexts)

  const sample = isSampleListing(boat.structuredRules)
  const region = faqRegion(boat, [...(boat.destinations ?? []).map(d => d.slug), places.broad?.slug ?? ''])
  const faq = buildListingFaq(boat, region, { t: faqT, boatT, locale })

  return (
    <PageMessages locale={locale} names={LISTING_NAMESPACES}>
      {!sample && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(listingLd(boat, { t, boatT, locale })) }} />}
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
    </PageMessages>
  )
}

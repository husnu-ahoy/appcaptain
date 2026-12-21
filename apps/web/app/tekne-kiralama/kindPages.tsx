import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DESTINATION_SLUG_RE, turkishCase } from '@ahoy/shared'
import RentalClient from './RentalClient'
import { LinkList } from './[slug]/DestinationSections'
import { fetchBoats, type PublicBoatSummary } from '@/lib/api'
import { cleanText } from '@/lib/boatFormat'
import { readTimes } from '@/lib/bookingPrice'
import { boatTypeCounts, startingPriceLine } from '@/lib/destinationSummary'
import { fetchDestinationBoats, fetchDestinationPage, type DestinationPageData } from '@/lib/destinations'
import { bboxAround, type BBox } from '@/lib/geoArea'
import { RENTAL_KINDS, kindBySlug, kindOfType, kindPlacePath, placeSlug, type RentalKind } from '@/lib/listingUrl'
import { breadcrumbLd, ldJson } from '@/lib/structuredData'

/**
 * Boat-type pages: /gulet-kiralama (all of Türkiye) and /gulet-kiralama/bodrum (one place).
 * A place is a published destination (its area on the map, PostGIS) or, without one, the
 * city written on the listings (the middle part of every listing address). Pages without a
 * real boat of that type stay out of search results.
 */

export type KindSearchParams = { start?: string; end?: string; from?: string; to?: string; model?: string }

/** "Sürat teknesi" → "Sürat Teknesi" for page titles. */
const titleCase = (s: string) =>
  s
    .split(' ')
    .map(w => w.charAt(0).toLocaleUpperCase('tr') + w.slice(1))
    .join(' ')

const ofKind = (kind: RentalKind, boats: PublicBoatSummary[]) => boats.filter(b => kind.keys.includes(b.boatType?.key ?? ''))
/** The kind's type keys the boats use (motoryacht and motor_yacht are one "Motoryat": one filter chip, not two). */
const usedKeys = (kind: RentalKind, boats: PublicBoatSummary[]) => {
  const used = kind.keys.filter(k => boats.some(b => b.boatType?.key === k))
  return used.length > 0 ? used : kind.keys.slice(0, 1)
}
const realCount = (boats: PublicBoatSummary[]) => boats.filter(b => !b.isSample).length
const NOT_FOUND: Metadata = { title: 'Sayfa bulunamadı — AhoyBoat', robots: { index: false, follow: false } }

/* ------------------------------------------------------------------ */
/* Türkiye geneli: /gulet-kiralama                                     */
/* ------------------------------------------------------------------ */

export async function kindMetadata(slug: string): Promise<Metadata> {
  const kind = kindBySlug(slug)
  if (!kind) return NOT_FOUND
  const all = await fetchBoats({ limit: 200 })
  const title = `${titleCase(kind.label)} Kiralama — AhoyBoat`
  const description = `Türkiye’de kiralık ${kind.label.toLocaleLowerCase('tr')}: ilanları fotoğrafları, fiyatları ve koşullarıyla karşılaştır, doğrulanmış kaptanlara rezervasyon talebi gönder.`
  return {
    title,
    description,
    alternates: { canonical: `/${kind.slug}` },
    openGraph: { type: 'website', url: `/${kind.slug}`, siteName: 'AhoyBoat', locale: 'tr_TR', title, description },
    ...(realCount(ofKind(kind, all.items)) > 0 ? {} : { robots: { index: false, follow: true } }),
  }
}

export async function KindPage({ slug, sp }: { slug: string; sp: KindSearchParams }) {
  const kind = kindBySlug(slug)!
  const all = await fetchBoats({ limit: 200 })
  const keys = usedKeys(kind, all.items)
  return (
    <>
      <RentalClient
        key={kind.slug}
        boats={all.items}
        preset={{ types: keys }}
        initialCity=""
        initialType={keys.join(',')}
        initialModel={sp.model ?? ''}
        initialStart={sp.start ?? ''}
        initialEnd={sp.end ?? ''}
        initialTimes={readTimes(sp.from, sp.to)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson(
            breadcrumbLd([
              { name: 'Ana sayfa', path: '/' },
              { name: 'Tekne kiralama', path: '/tekne-kiralama' },
              { name: `${kind.label} kiralama`, path: `/${kind.slug}` },
            ]),
          ),
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Bir yerde: /gulet-kiralama/bodrum                                   */
/* ------------------------------------------------------------------ */

type Place =
  | { type: 'destination'; slug: string; name: string; page: DestinationPageData; boats: PublicBoatSummary[]; all: PublicBoatSummary[] }
  | { type: 'city'; slug: string; name: string; boats: PublicBoatSummary[]; all: PublicBoatSummary[] }

/** A published destination with this slug; otherwise the listings whose city has this slug; null for neither. */
async function resolvePlace(slug: string): Promise<Place | null> {
  if (!DESTINATION_SLUG_RE.test(slug)) return null
  const [page, all] = await Promise.all([fetchDestinationPage(slug), fetchBoats({ limit: 200 })])
  if (page && page.status === 'PUBLISHED') {
    const boats = await fetchDestinationBoats(page.slug)
    return { type: 'destination', slug: page.slug, name: page.texts.name, page, boats, all: all.items }
  }
  const boats = all.items.filter(b => placeSlug(b.city) === slug)
  if (boats.length === 0) return null
  return { type: 'city', slug, name: cleanText(boats[0]!.city ?? slug), boats, all: all.items }
}

const placeTitle = (kind: RentalKind, place: Place) => `${place.name} ${kind.label.toLocaleLowerCase('tr')} kiralama`

export async function kindPlaceMetadata(slug: string, placeSlugParam: string): Promise<Metadata> {
  const kind = kindBySlug(slug)
  const place = kind ? await resolvePlace(placeSlugParam) : null
  if (!kind || !place) return NOT_FOUND
  const url = kindPlacePath(kind, place.slug)
  const title = `${place.name} ${titleCase(kind.label)} Kiralama | AhoyBoat`
  const description = `${turkishCase(place.name, 'locative')} kiralık ${kind.label.toLocaleLowerCase('tr')}: ilanları fotoğrafları, fiyatları ve koşullarıyla karşılaştır, doğrulanmış kaptanlara rezervasyon talebi gönder.`
  const cover = place.type === 'destination' ? place.page.coverImageUrl : null
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      url,
      siteName: 'AhoyBoat',
      locale: 'tr_TR',
      title,
      description,
      ...(cover ? { images: [{ url: cover, alt: placeTitle(kind, place) }] } : {}),
    },
    // Only pages with a real boat of this type are worth a search result.
    ...(realCount(ofKind(kind, place.boats)) > 0 ? {} : { robots: { index: false, follow: true } }),
  }
}

/** Under the results: the place's other boat types and the destinations around it. */
function KindPlaceLinks({ kind, place }: { kind: RentalKind; place: Place }) {
  const others = new Map<RentalKind, number>()
  for (const b of place.boats) {
    const k = kindOfType(b.boatType?.key)
    if (k && k !== kind) others.set(k, (others.get(k) ?? 0) + 1)
  }
  const kinds = [...others.entries()].sort((a, b) => b[1] - a[1] || RENTAL_KINDS.indexOf(a[0]) - RENTAL_KINDS.indexOf(b[0])).map(([k]) => k)
  const page = place.type === 'destination' ? place.page : null
  const where = turkishCase(place.name, 'locative')
  if (kinds.length === 0 && !page) return null
  return (
    <section className="sh-dst" aria-label={`${place.name} kiralama seçenekleri`}>
      <div className="sh-container sh-dst-grid sh-dst-grid--links">
        <div className="sh-dst-links">
          <nav className="sh-dst-nav" aria-label={`${where} diğer seçenekler`}>
            <h3>{where} diğer seçenekler</h3>
            <ul>
              {page && (
                <li>
                  <Link href={`/tekne-kiralama/${page.slug}`}>
                    <b>Tekne kiralama {place.name}</b>
                    <small>Tüm tekne tipleri</small>
                  </Link>
                </li>
              )}
              {kinds.map(k => (
                <li key={k.slug}>
                  <Link href={kindPlacePath(k, place.slug)}>
                    <b>
                      {k.label} kiralama {place.name}
                    </b>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {page && page.children.length > 0 && <LinkList title={`${place.name} bölgesinde`} items={page.children} />}
          {page && page.nearby.length > 0 && <LinkList title="Yakındaki destinasyonlar" items={page.nearby} />}
        </div>
      </div>
    </section>
  )
}

export async function KindPlacePage({ slug, place: placeParam, sp }: { slug: string; place: string; sp: KindSearchParams }) {
  const kind = kindBySlug(slug)
  const place = kind ? await resolvePlace(placeParam) : null
  if (!kind || !place) notFound()
  const typeBoats = ofKind(kind, place.boats)
  const keys = usedKeys(kind, place.boats)
  const lower = placeTitle(kind, place)
  const title = lower.charAt(0).toLocaleUpperCase('tr') + lower.slice(1)
  const intro = `${turkishCase(place.name, 'ablative')} kalkan ${kind.label.toLocaleLowerCase('tr')} ilanları. Fotoğrafları, fiyatları ve koşulları karşılaştır; tarihini seç ve kaptana rezervasyon talebini gönder.`
  const page = place.type === 'destination' ? place.page : null
  const b = page?.area?.bbox
  const bbox: BBox | null = page ? (b ? [b.west, b.south, b.east, b.north] : bboxAround(page.center.lat, page.center.lng, 20)) : null

  const crumbs = [
    { name: 'Ana sayfa', path: '/' },
    { name: 'Tekne kiralama', path: '/tekne-kiralama' },
    ...(page?.parent ? [{ name: page.parent.name, path: `/tekne-kiralama/${page.parent.slug}` }] : []),
    ...(page ? [{ name: place.name, path: `/tekne-kiralama/${page.slug}` }] : []),
    { name: title, path: kindPlacePath(kind, place.slug) },
  ]

  return (
    <>
      <RentalClient
        key={`${kind.slug}/${place.slug}`}
        boats={place.all}
        preset={{ types: keys, city: page ? undefined : place.name }}
        initialArea={page && bbox ? { label: place.name, bbox } : null}
        initialAreaBoats={page ? place.boats : null}
        destination={{
          slug: place.slug,
          // The last step of the page path ("Tekne kiralama / Bodrum / Bodrum gulet kiralama").
          name: title,
          title,
          subtitle: page?.texts.subtitle ?? null,
          intro,
          nameIn: page?.texts.nameIn ?? turkishCase(place.name, 'locative'),
          priceFrom: startingPriceLine(typeBoats),
          boatTypes: boatTypeCounts(place.boats),
          coverImageUrl: page?.coverImageUrl ?? null,
          parent: page ? { slug: page.slug, name: page.texts.name } : null,
          outline: page?.area?.geojson ?? null,
        }}
        extra={<KindPlaceLinks kind={kind} place={place} />}
        initialCity={page ? '' : place.name}
        initialType={keys.join(',')}
        initialModel={sp.model ?? ''}
        initialStart={sp.start ?? ''}
        initialEnd={sp.end ?? ''}
        initialTimes={readTimes(sp.from, sp.to)}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd(crumbs)) }} />
    </>
  )
}

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from '@/i18n/Link'
import { notFound } from 'next/navigation'
import { DESTINATION_SLUG_RE } from '@ahoy/shared'
import RentalClient from './RentalClient'
import { LinkList } from './[slug]/DestinationSections'
import { fetchBoats, MAP_RESULT_LIMIT, type PublicBoatSummary } from '@/lib/api'
import { cleanText } from '@/lib/boatFormat'
import { readTimes } from '@/lib/bookingPrice'
import { fetchDestinationBoats, fetchDestinationPage, placeLinks, type DestinationPageData } from '@/lib/destinations'
import { bboxAround, type BBox } from '@/lib/geoArea'
import { RENTAL_KINDS, kindBySlug, kindLabel, kindOfType, kindPlacePath, placeSlug, type RentalKind } from '@/lib/listingUrl'
import { breadcrumbLd, ldJson } from '@/lib/structuredData'
import { OG_LOCALE, type Locale } from '@/i18n/config'
import { RENTAL_NAMESPACES } from '@/i18n/messages'
import PageMessages from '@/i18n/PageMessages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import { inPlace, inSentence, placeName } from '@/i18n/text'

/**
 * Boat-type pages: /gulet-kiralama (all of Türkiye) and /gulet-kiralama/bodrum (one place).
 * A place is a published destination (its area on the map, PostGIS) or, without one, the
 * city written on the listings (the middle part of every listing address). Pages without a
 * real boat of that type stay out of search results.
 */

export type KindSearchParams = { start?: string; end?: string; from?: string; to?: string; model?: string }

/** "Sürat teknesi" → "Sürat Teknesi" for page titles; English titles stay in sentence case. */
const titleCase = (s: string, locale: Locale) =>
  locale !== 'tr' ? s : s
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
const notFoundMetadata = async (locale: Locale): Promise<Metadata> => ({
  title: (await getTranslations({ locale, namespace: 'rental.meta' }))('notFound'),
  robots: { index: false, follow: false },
})
/** Address of the page in this language: canonical, share address and hreflang. */
const addressOf = (path: string, locale: Locale) => ({ canonical: localizePath(path, locale), languages: languageAlternates(path) })

/* ------------------------------------------------------------------ */
/* Türkiye geneli: /gulet-kiralama                                     */
/* ------------------------------------------------------------------ */

export async function kindMetadata(slug: string, locale: Locale): Promise<Metadata> {
  const kind = kindBySlug(slug)
  if (!kind) return notFoundMetadata(locale)
  const t = await getTranslations({ locale, namespace: 'rental.meta' })
  const type = kindLabel(kind, await getTranslations({ locale, namespace: 'boat' }))
  const all = await fetchBoats({ limit: MAP_RESULT_LIMIT, locale })
  const title = t('kindTitle', { type: titleCase(type, locale) })
  const description = t('kindDescription', { type: locale === 'tr' ? inSentence(type, locale) : type })
  return {
    title,
    description,
    alternates: addressOf(`/${kind.slug}`, locale),
    openGraph: { type: 'website', url: localizePath(`/${kind.slug}`, locale), siteName: 'AhoyBoat', locale: OG_LOCALE[locale], title, description },
    ...(realCount(ofKind(kind, all.items)) > 0 ? {} : { robots: { index: false, follow: true } }),
  }
}

export async function KindPage({ locale, slug, sp }: { locale: Locale; slug: string; sp: KindSearchParams }) {
  const kind = kindBySlug(slug)!
  const all = await fetchBoats({ limit: MAP_RESULT_LIMIT, locale })
  const keys = usedKeys(kind, all.items)
  const [t, boatT] = await Promise.all([getTranslations('rental'), getTranslations('boat')])
  return (
    <PageMessages locale={locale} names={RENTAL_NAMESPACES}>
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
            breadcrumbLd(
              [
                { name: t('home'), path: '/' },
                { name: t('boatRental'), path: '/tekne-kiralama' },
                { name: t('kindRental', { type: kindLabel(kind, boatT) }), path: `/${kind.slug}` },
              ],
              locale,
            ),
          ),
        }}
      />
    </PageMessages>
  )
}

/* ------------------------------------------------------------------ */
/* Bir yerde: /gulet-kiralama/bodrum                                   */
/* ------------------------------------------------------------------ */

type Place =
  | { type: 'destination'; slug: string; name: string; page: DestinationPageData; boats: PublicBoatSummary[]; all: PublicBoatSummary[] }
  | { type: 'city'; slug: string; name: string; boats: PublicBoatSummary[]; all: PublicBoatSummary[] }

/** A published destination with this slug; otherwise the listings whose city has this slug; null for neither. */
async function resolvePlace(slug: string, locale: Locale): Promise<Place | null> {
  if (!DESTINATION_SLUG_RE.test(slug)) return null
  const [page, all] = await Promise.all([fetchDestinationPage(slug), fetchBoats({ limit: MAP_RESULT_LIMIT, locale })])
  if (page && page.status === 'PUBLISHED') {
    const boats = await fetchDestinationBoats(page.slug, locale)
    return { type: 'destination', slug: page.slug, name: page.texts.name, page, boats, all: all.items }
  }
  const boats = all.items.filter(b => placeSlug(b.city) === slug)
  if (boats.length === 0) return null
  return { type: 'city', slug, name: cleanText(boats[0]!.city ?? slug), boats, all: all.items }
}

/** "Bodrum sürat teknesi kiralama" / "Speedboat rental in Bodrum" */
async function placeTitle(kind: RentalKind, place: Place, locale: Locale): Promise<string> {
  const [t, boatT] = await Promise.all([getTranslations({ locale, namespace: 'rental' }), getTranslations({ locale, namespace: 'boat' })])
  const type = kindLabel(kind, boatT)
  return t('placeKind', { place: placeName(place.name, locale), type: locale === 'tr' ? inSentence(type, locale) : type })
}

export async function kindPlaceMetadata(slug: string, placeSlugParam: string, locale: Locale): Promise<Metadata> {
  const kind = kindBySlug(slug)
  const place = kind ? await resolvePlace(placeSlugParam, locale) : null
  if (!kind || !place) return notFoundMetadata(locale)
  const t = await getTranslations({ locale, namespace: 'rental.meta' })
  const type = kindLabel(kind, await getTranslations({ locale, namespace: 'boat' }))
  const url = kindPlacePath(kind, place.slug)
  const title = t('kindPlaceTitle', { place: placeName(place.name, locale), type: titleCase(type, locale) })
  const description = t('kindPlaceDescription', { where: inPlace(place.name, locale), type: locale === 'tr' ? inSentence(type, locale) : type })
  const cover = place.type === 'destination' ? place.page.coverImageUrl : null
  return {
    title,
    description,
    alternates: addressOf(url, locale),
    openGraph: {
      type: 'website',
      url: localizePath(url, locale),
      siteName: 'AhoyBoat',
      locale: OG_LOCALE[locale],
      title,
      description,
      ...(cover ? { images: [{ url: cover, alt: await placeTitle(kind, place, locale) }] } : {}),
    },
    // Only pages with a real boat of this type are worth a search result.
    ...(realCount(ofKind(kind, place.boats)) > 0 ? {} : { robots: { index: false, follow: true } }),
  }
}

/** Under the results: the place's other boat types and the destinations around it. */
async function KindPlaceLinks({ locale, kind, place }: { locale: Locale; kind: RentalKind; place: Place }) {
  const [t, boatT] = await Promise.all([getTranslations('rental'), getTranslations('boat')])
  const name = placeName(place.name, locale)
  const others = new Map<RentalKind, number>()
  for (const b of place.boats) {
    const k = kindOfType(b.boatType?.key)
    if (k && k !== kind) others.set(k, (others.get(k) ?? 0) + 1)
  }
  const kinds = [...others.entries()].sort((a, b) => b[1] - a[1] || RENTAL_KINDS.indexOf(a[0]) - RENTAL_KINDS.indexOf(b[0])).map(([k]) => k)
  const page = place.type === 'destination' ? place.page : null
  const where = inPlace(place.name, locale)
  if (kinds.length === 0 && !page) return null
  return (
    <section className="sh-dst" aria-label={t('place.options', { place: name })}>
      <div className="sh-container sh-dst-grid sh-dst-grid--links">
        <div className="sh-dst-links">
          <nav className="sh-dst-nav" aria-label={t('place.others', { where })}>
            <h3>{t('place.others', { where })}</h3>
            <ul>
              {page && (
                <li>
                  <Link href={`/tekne-kiralama/${page.slug}`}>
                    <b>{t('kindRentalIn', { type: kindLabel(null, boatT), place: name })}</b>
                    <small>{t('place.allTypes')}</small>
                  </Link>
                </li>
              )}
              {kinds.map(k => (
                <li key={k.slug}>
                  <Link href={kindPlacePath(k, place.slug)}>
                    <b>{t('kindRentalIn', { type: kindLabel(k, boatT), place: name })}</b>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {page && page.children.length > 0 && <LinkList title={t('place.inside', { place: name })} items={page.children} />}
          {page && page.nearby.length > 0 && <LinkList title={t('place.nearby')} items={page.nearby} />}
        </div>
      </div>
    </section>
  )
}

export async function KindPlacePage({ locale, slug, place: placeParam, sp }: { locale: Locale; slug: string; place: string; sp: KindSearchParams }) {
  const kind = kindBySlug(slug)
  const place = kind ? await resolvePlace(placeParam, locale) : null
  if (!kind || !place) notFound()
  const keys = usedKeys(kind, place.boats)
  const t = await getTranslations('rental')
  const lower = await placeTitle(kind, place, locale)
  const title = lower.charAt(0).toLocaleUpperCase(locale) + lower.slice(1)
  const page = place.type === 'destination' ? place.page : null
  const b = page?.area?.bbox
  const bbox: BBox | null = page ? (b ? [b.west, b.south, b.east, b.north] : bboxAround(page.center.lat, page.center.lng, 20)) : null

  const crumbs = [
    { name: t('home'), path: '/' },
    { name: t('boatRental'), path: '/tekne-kiralama' },
    ...(page?.parent ? [{ name: placeName(page.parent.name, locale), path: `/tekne-kiralama/${page.parent.slug}` }] : []),
    ...(page ? [{ name: placeName(place.name, locale), path: `/tekne-kiralama/${page.slug}` }] : []),
    { name: title, path: kindPlacePath(kind, place.slug) },
  ]

  return (
    <PageMessages locale={locale} names={RENTAL_NAMESPACES}>
      <RentalClient
        key={`${kind.slug}/${place.slug}`}
        boats={place.all}
        preset={{ types: keys, city: page ? undefined : place.name }}
        initialArea={page && bbox ? { label: place.name, bbox } : null}
        initialAreaBoats={page ? place.boats : null}
        destination={{
          slug: place.slug,
          name: place.name,
          title: null,
          parent: page?.parent ?? null,
          ...placeLinks(page),
          outline: page?.area?.geojson ?? null,
        }}
        extra={<KindPlaceLinks locale={locale} kind={kind} place={place} />}
        initialCity={page ? '' : place.name}
        initialType={keys.join(',')}
        initialModel={sp.model ?? ''}
        initialStart={sp.start ?? ''}
        initialEnd={sp.end ?? ''}
        initialTimes={readTimes(sp.from, sp.to)}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd(crumbs, locale)) }} />
    </PageMessages>
  )
}

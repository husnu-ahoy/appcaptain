import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { DESTINATION_SLUG_RE } from '@ahoy/shared'
import RentalClient from '../RentalClient'
import DestinationSections from './DestinationSections'
import { fetchBoats, MAP_RESULT_LIMIT } from '@/lib/api'
import { readTimes } from '@/lib/bookingPrice'
import { fetchDestinationBoats, fetchDestinationPage, ownTitle, placeLinks } from '@/lib/destinations'
import { bboxAround, type BBox } from '@/lib/geoArea'
import { breadcrumbLd, faqLd, ldJson } from '@/lib/structuredData'
import { OG_LOCALE, type Locale } from '@/i18n/config'
import { RENTAL_NAMESPACES } from '@/i18n/messages'
import PageMessages from '@/i18n/PageMessages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import { placeName } from '@/i18n/text'

/**
 * A destination page (/tekne-kiralama/{slug}), managed in the admin panel: its
 * texts, cover, area on the map and every boat whose departure point lies in
 * that area. Data is cached for five minutes and refreshed at once when an admin
 * publishes (lib/destinations, app/api/revalidate). `?onizleme=` shows a draft.
 */

// Search filters and preview links come from the URL; the data itself is cached per tag.
export const dynamic = 'force-dynamic'

type SearchParams = {
  onizleme?: string
  type?: string
  model?: string
  start?: string
  end?: string
  from?: string
  to?: string
}

interface Props {
  params: Promise<{ locale: Locale; slug: string }>
  searchParams: Promise<SearchParams>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  const t = await getTranslations({ locale, namespace: 'rental.meta' })
  const { onizleme } = await searchParams
  if (!DESTINATION_SLUG_RE.test(slug)) return { robots: { index: false, follow: false } }
  const page = await fetchDestinationPage(slug, onizleme)
  if (!page) return { title: t('notFound'), robots: { index: false, follow: false } }
  const { texts } = page
  const url = `/tekne-kiralama/${page.slug}`
  // Admin'in yazdığı başlık ve açıklama Türkçedir; öteki dilde sayfanın kendi kalıbı kullanılır.
  const place = placeName(texts.name, locale)
  const title = locale === 'tr' ? texts.seoTitle : t('placeTitle', { place })
  const description = locale === 'tr' ? texts.seoDescription : t('placeDescription', { place })
  return {
    title,
    description,
    alternates: { canonical: localizePath(url, locale), languages: languageAlternates(url) },
    openGraph: {
      type: 'website',
      url: localizePath(url, locale),
      siteName: 'AhoyBoat',
      locale: OG_LOCALE[locale],
      title,
      description,
      ...(page.coverImageUrl ? { images: [{ url: page.coverImageUrl, alt: place }] } : {}),
    },
    twitter: {
      card: page.coverImageUrl ? 'summary_large_image' : 'summary',
      title,
      description,
    },
    // Drafts, previews and pages without boats stay out of search results.
    ...(page.indexable ? {} : { robots: { index: false, follow: true } }),
  }
}

export default async function DestinationPage({ params, searchParams }: Props) {
  const [{ locale, slug }, sp] = await Promise.all([params, searchParams])
  setRequestLocale(locale)
  if (!DESTINATION_SLUG_RE.test(slug)) notFound()
  const page = await fetchDestinationPage(slug, sp.onizleme)
  if (!page) notFound()

  const [boats, all] = await Promise.all([fetchDestinationBoats(page.slug, locale, sp.onizleme), fetchBoats({ limit: MAP_RESULT_LIMIT, locale })])
  const b = page.area?.bbox
  const bbox: BBox = b ? [b.west, b.south, b.east, b.north] : bboxAround(page.center.lat, page.center.lng, 20)

  const t = await getTranslations('rental')
  const crumbs = [
    { name: t('home'), path: '/' },
    { name: t('boatRental'), path: '/tekne-kiralama' },
    ...(page.parent ? [{ name: placeName(page.parent.name, locale), path: `/tekne-kiralama/${page.parent.slug}` }] : []),
    { name: placeName(page.texts.name, locale), path: `/tekne-kiralama/${page.slug}` },
  ]
  // The same questions and answers the page shows (DestinationSections).
  const faq = page.texts.faq ?? []

  return (
    <PageMessages locale={locale} names={RENTAL_NAMESPACES}>
      {page.preview && (
        <p className="sh-preview-bar" role="status">
          {t(page.status === 'DRAFT' ? 'place.previewDraft' : 'place.previewLive')}
        </p>
      )}
      <RentalClient
        key={page.slug}
        boats={all.items}
        initialArea={{ label: page.texts.name, bbox }}
        initialAreaBoats={boats}
        destination={{
          slug: page.slug,
          name: page.texts.name,
          title: locale === 'tr' ? ownTitle(page) : null,
          parent: page.parent,
          ...placeLinks(page),
          outline: page.area?.geojson ?? null,
        }}
        extra={<DestinationSections page={page} />}
        initialCity=""
        initialType={sp.type ?? ''}
        initialModel={sp.model ?? ''}
        initialStart={sp.start ?? ''}
        initialEnd={sp.end ?? ''}
        initialTimes={readTimes(sp.from, sp.to)}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd(crumbs, locale)) }} />
      {faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqLd(faq)) }} />}
    </PageMessages>
  )
}

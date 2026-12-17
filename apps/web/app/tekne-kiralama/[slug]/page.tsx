import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DESTINATION_SLUG_RE } from '@ahoy/shared'
import RentalClient from '../RentalClient'
import DestinationSections from './DestinationSections'
import { fetchBoats } from '@/lib/api'
import { readTimes } from '@/lib/bookingPrice'
import { boatTypeCounts, startingPriceLine } from '@/lib/destinationSummary'
import { fetchDestinationBoats, fetchDestinationPage } from '@/lib/destinations'
import { bboxAround, type BBox } from '@/lib/geoArea'
import { SITE_URL } from '@/lib/siteLinks'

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
  cabins?: string
}

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<SearchParams>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params
  const { onizleme } = await searchParams
  if (!DESTINATION_SLUG_RE.test(slug)) return { robots: { index: false, follow: false } }
  const page = await fetchDestinationPage(slug, onizleme)
  if (!page) return { title: 'Sayfa bulunamadı — Ahoy', robots: { index: false, follow: false } }
  const { texts } = page
  const url = `/tekne-kiralama/${page.slug}`
  return {
    title: texts.seoTitle,
    description: texts.seoDescription,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      url,
      siteName: 'Ahoy',
      locale: 'tr_TR',
      title: texts.seoTitle,
      description: texts.seoDescription,
      ...(page.coverImageUrl ? { images: [{ url: page.coverImageUrl, alt: texts.name }] } : {}),
    },
    twitter: {
      card: page.coverImageUrl ? 'summary_large_image' : 'summary',
      title: texts.seoTitle,
      description: texts.seoDescription,
    },
    // Drafts, previews and pages without boats stay out of search results.
    ...(page.indexable ? {} : { robots: { index: false, follow: true } }),
  }
}

export default async function DestinationPage({ params, searchParams }: Props) {
  const { slug } = await params
  const sp = await searchParams
  if (!DESTINATION_SLUG_RE.test(slug)) notFound()
  const page = await fetchDestinationPage(slug, sp.onizleme)
  if (!page) notFound()

  const [boats, all] = await Promise.all([fetchDestinationBoats(page.slug, sp.onizleme), fetchBoats({ limit: 200 })])
  const b = page.area?.bbox
  const bbox: BBox = b ? [b.west, b.south, b.east, b.north] : bboxAround(page.center.lat, page.center.lng, 20)
  const cabinCount = Number(sp.cabins)

  const crumbs = [
    { name: 'Ana sayfa', path: '/' },
    { name: 'Tekne kiralama', path: '/tekne-kiralama' },
    ...(page.parent ? [{ name: page.parent.name, path: `/tekne-kiralama/${page.parent.slug}` }] : []),
    { name: page.texts.name, path: `/tekne-kiralama/${page.slug}` },
  ]
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE_URL}${c.path}` })),
  }
  // The same questions and answers the page shows (DestinationSections).
  const faq = page.texts.faq ?? []
  const faqLd =
    faq.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }
      : null
  const ld = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c')

  return (
    <>
      {page.preview && (
        <p className="sh-preview-bar" role="status">
          Önizleme: bu sayfa {page.status === 'DRAFT' ? 'henüz taslak' : 'yayında'}. Bağlantı bir saat geçerli; arama motorları
          bu görünümü görmez.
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
          title: page.texts.title,
          subtitle: page.texts.subtitle,
          intro: page.texts.intro,
          nameIn: page.texts.nameIn,
          priceFrom: startingPriceLine(boats),
          boatTypes: boatTypeCounts(boats),
          coverImageUrl: page.coverImageUrl,
          parent: page.parent,
          outline: page.area?.geojson ?? null,
        }}
        extra={<DestinationSections page={page} />}
        initialCity=""
        initialType={sp.type ?? ''}
        initialModel={sp.model ?? ''}
        initialStart={sp.start ?? ''}
        initialEnd={sp.end ?? ''}
        initialTimes={readTimes(sp.from, sp.to)}
        initialCabins={Number.isInteger(cabinCount) && cabinCount > 0 && cabinCount <= 20 ? cabinCount : 0}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(jsonLd) }} />
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(faqLd) }} />}
    </>
  )
}

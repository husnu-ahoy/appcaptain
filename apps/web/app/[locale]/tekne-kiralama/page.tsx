import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { redirect } from 'next/navigation'
import RentalClient from './RentalClient'
import { fetchBoats, MAP_RESULT_LIMIT } from '@/lib/api'
import { readTimes } from '@/lib/bookingPrice'
import { destinationByName, fetchPublishedDestinations } from '@/lib/destinations'
import { formatBBox, parseBBox, type GeoArea } from '@/lib/geoArea'
import type { Locale } from '@/i18n/config'
import { RENTAL_NAMESPACES } from '@/i18n/messages'
import PageMessages from '@/i18n/PageMessages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'

// Data comes from the live API — don't try to prerender at build time.
export const dynamic = 'force-dynamic'

type SearchParams = {
  city?: string
  type?: string
  model?: string
  start?: string
  end?: string
  from?: string
  to?: string
  /** A searched place (label, disambiguation) and its map area "west,south,east,north". */
  place?: string
  placeDetail?: string
  bbox?: string
  /** "1": sorted from the visitor's own location (kept in their browser, never in the URL). */
  yakin?: string
}

interface Props {
  params: Promise<{ locale: Locale }>
  searchParams: Promise<SearchParams>
}

/** "Bebek" for a searched place, `mapArea` ("Haritadaki alan") for a moved map, null without an area. */
function readArea(sp: SearchParams, mapArea: string): GeoArea | null {
  const bbox = parseBBox(sp.bbox)
  if (!bbox) return null
  const label = sp.place?.trim().slice(0, 80) || mapArea
  const detail = sp.placeDetail?.trim().slice(0, 120) || undefined
  return { label, detail, bbox }
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'rental' })
  const sp = await searchParams
  const area = readArea(sp, t('mapArea'))
  return {
    title: area ? t('meta.areaTitle', { place: area.label }) : t('meta.title'),
    description: t('meta.description'),
    alternates: { canonical: localizePath('/tekne-kiralama', locale), languages: languageAlternates('/tekne-kiralama') },
    // Map-area searches are endless near-duplicates of this page: keep them out of the index.
    ...(area || sp.yakin ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function TekneKiralamaPage({ params, searchParams }: Props) {
  const [{ locale }, sp] = await Promise.all([params, searchParams])
  setRequestLocale(locale)
  // Yer adıyla arama ("?city=Bebek"): yayında sayfası olan yerin tekneleri haritadaki sınırından bulunur.
  if (sp.city && !sp.bbox) {
    const place = destinationByName(await fetchPublishedDestinations(), sp.city)
    if (place) {
      const qs = new URLSearchParams()
      for (const key of ['type', 'model', 'start', 'end', 'from', 'to'] as const) if (typeof sp[key] === 'string') qs.set(key, sp[key])
      redirect(localizePath(`/tekne-kiralama/${place.slug}${qs.size ? `?${qs}` : ''}`, locale))
    }
  }
  const area = readArea(sp, (await getTranslations('rental'))('mapArea'))
  // Tüm aktif ilanlar tek seferde çekilir; şehir/tip/kişi filtreleri tarayıcıda anında uygulanır.
  // Bir yer ya da harita alanı aranmışsa o alandaki tekneler PostGIS ile ayrıca gelir.
  const [all, inArea] = await Promise.all([
    fetchBoats({ limit: MAP_RESULT_LIMIT, locale }),
    area ? fetchBoats({ bbox: formatBBox(area.bbox), limit: MAP_RESULT_LIMIT, locale }) : Promise.resolve(null),
  ])
  return (
    <PageMessages locale={locale} names={RENTAL_NAMESPACES}>
    <RentalClient
      // A new area, place or date in the URL (header search on this page) is a new search: start fresh.
      key={[sp.bbox ?? 'all', sp.city, sp.start, sp.end, sp.yakin].join('|')}
      boats={all.items}
      initialArea={area}
      initialAreaBoats={inArea?.items ?? null}
      initialCity={area ? '' : (sp.city ?? '')}
      initialType={sp.type ?? ''}
      initialModel={sp.model ?? ''}
      initialStart={sp.start ?? ''}
      initialEnd={sp.end ?? ''}
      initialTimes={readTimes(sp.from, sp.to)}
      initialNear={sp.yakin === '1'}
    />
    </PageMessages>
  )
}

import type { Metadata } from 'next'
import RentalClient from './RentalClient'
import { fetchBoats, MAP_RESULT_LIMIT } from '@/lib/api'
import { readTimes } from '@/lib/bookingPrice'
import { formatBBox, parseBBox, type GeoArea } from '@/lib/geoArea'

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
  cabins?: string
  /** A searched place (label, disambiguation) and its map area "west,south,east,north". */
  place?: string
  placeDetail?: string
  bbox?: string
}

interface Props {
  searchParams: Promise<SearchParams>
}

const DESCRIPTION = 'Türkiye\'nin en güzel koylarında yelkenli, motor yat, katamaran ve daha fazlasını kiralayın.'

/** "Bebek" for a searched place, "Haritadaki alan" for a moved map, null without an area. */
function readArea(sp: SearchParams): GeoArea | null {
  const bbox = parseBBox(sp.bbox)
  if (!bbox) return null
  const label = sp.place?.trim().slice(0, 80) || 'Haritadaki alan'
  const detail = sp.placeDetail?.trim().slice(0, 120) || undefined
  return { label, detail, bbox }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const area = readArea(await searchParams)
  return {
    title: area ? `${area.label} tekne kiralama — Ahoy` : 'Tekne Kiralama — Ahoy',
    description: DESCRIPTION,
    alternates: { canonical: '/tekne-kiralama' },
    // Map-area searches are endless near-duplicates of this page: keep them out of the index.
    ...(area ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function TekneKiralamaPage({ searchParams }: Props) {
  const sp = await searchParams
  const area = readArea(sp)
  // Tüm aktif ilanlar tek seferde çekilir; şehir/tip/kişi filtreleri tarayıcıda anında uygulanır.
  // Bir yer ya da harita alanı aranmışsa o alandaki tekneler PostGIS ile ayrıca gelir.
  const [all, inArea] = await Promise.all([
    fetchBoats({ limit: 200 }),
    area ? fetchBoats({ bbox: formatBBox(area.bbox), limit: MAP_RESULT_LIMIT }) : Promise.resolve(null),
  ])
  const cabinCount = Number(sp.cabins)
  return (
    <RentalClient
      // A new area in the URL is a new search: start fresh.
      key={sp.bbox ?? 'all'}
      boats={all.items}
      initialArea={area}
      initialAreaBoats={inArea?.items ?? null}
      initialCity={area ? '' : (sp.city ?? '')}
      initialType={sp.type ?? ''}
      initialModel={sp.model ?? ''}
      initialStart={sp.start ?? ''}
      initialEnd={sp.end ?? ''}
      initialTimes={readTimes(sp.from, sp.to)}
      initialCabins={Number.isInteger(cabinCount) && cabinCount > 0 && cabinCount <= 20 ? cabinCount : 0}
    />
  )
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ListingDetail from '@/components/listing/ListingDetail'
import { fetchBoat, fetchBoats, fetchChatEnabled } from '@/lib/api'
import { readTimes } from '@/lib/bookingPrice'
import { ldJson, listingLd } from '@/lib/structuredData'
import { isSampleListing } from '@ahoy/shared'

type Props = { params: Promise<{ id: string }>; searchParams?: Promise<{ start?: string; end?: string; from?: string; to?: string }> }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const boat = await fetchBoat(id)
  if (!boat) return { title: 'İlan bulunamadı — AhoyBoat' }
  const title = boat.title ? `${boat.title} — AhoyBoat` : 'AhoyBoat — Tekne kiralama'
  const description = boat.description?.slice(0, 160) ?? `${boat.title ?? 'Tekne'} — Türkiye tekne kiralama`
  const cover = boat.photos.find(p => p.isCover && p.publicUrl)?.publicUrl ?? boat.photos.find(p => p.publicUrl)?.publicUrl
  return {
    title,
    description,
    // Dates in the query (?start=…) open the same listing: one canonical page for search engines.
    alternates: { canonical: `/listing/${id}` },
    // Örnek ilanlar arama motorlarında görünmez.
    ...(isSampleListing(boat.structuredRules) ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, type: 'website', url: `/listing/${id}`, ...(cover ? { images: [{ url: cover }] } : {}) },
    twitter: { card: cover ? 'summary_large_image' : 'summary', title, description, ...(cover ? { images: [cover] } : {}) },
  }
}

export default async function ListingIdPage({ params, searchParams }: Props) {
  const { id } = await params
  const { start, end, from, to } = (await searchParams) ?? {}
  const [boat, list, assistant] = await Promise.all([fetchBoat(id), fetchBoats({ limit: 24 }), fetchChatEnabled()])
  if (!boat) notFound()

  // Benzer tekneler: önce aynı şehir, sonra aynı tip, sonra diğerleri.
  const city = boat.features.find(f => f.key === 'city')?.value ?? null
  const score = (b: (typeof list.items)[number]) =>
    (city && b.city === city ? 2 : 0) + (b.boatType?.key === boat.boatType?.key ? 1 : 0)
  const similar = list.items
    .filter(b => b.id !== boat.id)
    // Benzer teknelerde örnek ilanlar sona kalır.
    .sort((a, b) => Number(!!a.isSample) - Number(!!b.isSample) || score(b) - score(a))
    .slice(0, 6)

  return (
    <>
    {!isSampleListing(boat.structuredRules) && (
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(listingLd(boat)) }} />
    )}
    <ListingDetail
      boat={boat}
      similar={similar}
      initialStart={start}
      initialEnd={end}
      initialTimes={readTimes(from, to)}
      assistant={assistant}
    />
    </>
  )
}

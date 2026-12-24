import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ListingRoute, { listingMetadata, type ListingSearchParams } from '@/components/listing/ListingRoute'
import { kindBySlug } from '@/lib/listingUrl'
import type { Locale } from '@/i18n/config'

/** A listing: /motoryat-kiralama/istanbul/motoryat-kiralama-azimut-55-uv2ebgel (lib/listingUrl). */

type Props = {
  params: Promise<{ locale: Locale; kind: string; place: string; listing: string }>
  searchParams: Promise<ListingSearchParams>
}

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, kind, listing } = await params
  if (!kindBySlug(kind)) return { robots: { index: false, follow: false } }
  return listingMetadata(listing, locale)
}

export default async function KindListingPage({ params, searchParams }: Props) {
  const [{ locale, kind, place, listing }, sp] = await Promise.all([params, searchParams])
  if (!kindBySlug(kind)) notFound()
  return <ListingRoute locale={locale} path={`/${kind}/${place}/${listing}`} segment={listing} searchParams={sp} />
}

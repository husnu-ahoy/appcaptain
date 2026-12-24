import type { Metadata } from 'next'
import ListingRoute, { listingMetadata, type ListingSearchParams } from '@/components/listing/ListingRoute'
import type { Locale } from '@/i18n/config'

/** A listing whose boat type has no page of its own: /tekne-kiralama/bodrum/tekne-kiralama-…-uv2ebgel. */

type Props = {
  params: Promise<{ locale: Locale; slug: string; listing: string }>
  searchParams: Promise<ListingSearchParams>
}

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, listing } = await params
  return listingMetadata(listing, locale)
}

export default async function AnyBoatListingPage({ params, searchParams }: Props) {
  const [{ locale, slug, listing }, sp] = await Promise.all([params, searchParams])
  return <ListingRoute locale={locale} path={`/tekne-kiralama/${slug}/${listing}`} segment={listing} searchParams={sp} />
}

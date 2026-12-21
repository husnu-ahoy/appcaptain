import type { Metadata } from 'next'
import ListingRoute, { listingMetadata, type ListingSearchParams } from '@/components/listing/ListingRoute'

/** A listing whose boat type has no page of its own: /tekne-kiralama/bodrum/tekne-kiralama-…-uv2ebgel. */

type Props = {
  params: Promise<{ slug: string; listing: string }>
  searchParams: Promise<ListingSearchParams>
}

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { listing } = await params
  return listingMetadata(listing)
}

export default async function AnyBoatListingPage({ params, searchParams }: Props) {
  const [{ slug, listing }, sp] = await Promise.all([params, searchParams])
  return <ListingRoute path={`/tekne-kiralama/${slug}/${listing}`} segment={listing} searchParams={sp} />
}

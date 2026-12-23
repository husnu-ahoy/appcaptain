import CheckoutRoute, { checkoutMetadata } from '@/components/checkout/CheckoutRoute'
import type { ListingSearchParams } from '@/components/listing/ListingRoute'

/** Checkout of a listing whose boat type has no page of its own. */

type Props = {
  params: Promise<{ slug: string; listing: string }>
  searchParams: Promise<ListingSearchParams>
}

export const dynamic = 'force-dynamic'
export const metadata = checkoutMetadata

export default async function AnyBoatCheckoutPage({ params, searchParams }: Props) {
  const [{ slug, listing }, sp] = await Promise.all([params, searchParams])
  return <CheckoutRoute path={`/tekne-kiralama/${slug}/${listing}`} segment={listing} searchParams={sp} />
}

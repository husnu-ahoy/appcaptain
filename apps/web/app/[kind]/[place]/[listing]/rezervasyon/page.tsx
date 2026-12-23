import { notFound } from 'next/navigation'
import CheckoutRoute, { checkoutMetadata } from '@/components/checkout/CheckoutRoute'
import type { ListingSearchParams } from '@/components/listing/ListingRoute'
import { kindBySlug } from '@/lib/listingUrl'

/** Checkout of a listing: /motoryat-kiralama/istanbul/motoryat-kiralama-azimut-55-uv2ebgel/rezervasyon. */

type Props = {
  params: Promise<{ kind: string; place: string; listing: string }>
  searchParams: Promise<ListingSearchParams>
}

export const dynamic = 'force-dynamic'
export const metadata = checkoutMetadata

export default async function KindCheckoutPage({ params, searchParams }: Props) {
  const [{ kind, place, listing }, sp] = await Promise.all([params, searchParams])
  if (!kindBySlug(kind)) notFound()
  return <CheckoutRoute path={`/${kind}/${place}/${listing}`} segment={listing} searchParams={sp} />
}

import { notFound } from 'next/navigation'
import CheckoutRoute, { checkoutMetadata } from '@/components/checkout/CheckoutRoute'
import type { ListingSearchParams } from '@/components/listing/ListingRoute'
import { kindBySlug } from '@/lib/listingUrl'
import type { Locale } from '@/i18n/config'

/** Checkout of a listing: /motoryat-kiralama/istanbul/motoryat-kiralama-azimut-55-uv2ebgel/rezervasyon. */

type Props = {
  params: Promise<{ locale: Locale; kind: string; place: string; listing: string }>
  searchParams: Promise<ListingSearchParams>
}

export const dynamic = 'force-dynamic'
export const generateMetadata = checkoutMetadata

export default async function KindCheckoutPage({ params, searchParams }: Props) {
  const [{ locale, kind, place, listing }, sp] = await Promise.all([params, searchParams])
  if (!kindBySlug(kind)) notFound()
  return <CheckoutRoute locale={locale} path={`/${kind}/${place}/${listing}`} segment={listing} searchParams={sp} />
}

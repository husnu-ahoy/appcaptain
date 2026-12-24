import CheckoutRoute, { checkoutMetadata } from '@/components/checkout/CheckoutRoute'
import type { ListingSearchParams } from '@/components/listing/ListingRoute'
import type { Locale } from '@/i18n/config'

/** Checkout of a listing whose boat type has no page of its own. */

type Props = {
  params: Promise<{ locale: Locale; slug: string; listing: string }>
  searchParams: Promise<ListingSearchParams>
}

export const dynamic = 'force-dynamic'
export const generateMetadata = checkoutMetadata

export default async function AnyBoatCheckoutPage({ params, searchParams }: Props) {
  const [{ locale, slug, listing }, sp] = await Promise.all([params, searchParams])
  return <CheckoutRoute locale={locale} path={`/tekne-kiralama/${slug}/${listing}`} segment={listing} searchParams={sp} />
}

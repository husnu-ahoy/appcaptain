import type { Metadata } from 'next'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { isSampleListing } from '@ahoy/shared'
import CheckoutClient from './CheckoutClient'
import { queryOf, type ListingSearchParams } from '@/components/listing/ListingRoute'
import { fetchBoatByRef } from '@/lib/api'
import { listingPathOfDetail, refFromSegment } from '@/lib/listingUrl'

/**
 * Checkout at the listing's own address + /rezervasyon. Shared by the boat-type route and
 * /tekne-kiralama; an address with an old title or city redirects to the current one.
 */

export const checkoutMetadata: Metadata = {
  title: 'Rezervasyonu tamamla — AhoyBoat',
  robots: { index: false },
}

export default async function CheckoutRoute({
  path,
  segment,
  searchParams,
}: {
  /** The listing part of the requested path, without /rezervasyon. */
  path: string
  segment: string
  searchParams: ListingSearchParams
}) {
  const ref = refFromSegment(segment)
  const boat = ref ? await fetchBoatByRef(ref) : null
  if (!boat) notFound()
  const canonical = listingPathOfDetail(boat)
  // Örnek ilan rezervasyon almaz: ilan sayfasındaki bilgi kutusuna dönülür.
  if (isSampleListing(boat.structuredRules)) redirect(canonical)
  if (path !== canonical) permanentRedirect(`${canonical}/rezervasyon${queryOf(searchParams)}`)

  const search = Object.fromEntries(
    Object.entries(searchParams).map(([k, v]) => [k, typeof v === 'string' ? v : undefined])
  )
  return <CheckoutClient boat={boat} search={search} />
}

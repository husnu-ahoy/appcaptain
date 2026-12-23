import { notFound, permanentRedirect } from 'next/navigation'
import { queryOf, type ListingSearchParams } from '@/components/listing/ListingRoute'
import { fetchBoat } from '@/lib/api'
import { listingPathOfDetail } from '@/lib/listingUrl'

/** The old checkout address: moves to {listing address}/rezervasyon with the same dates. */

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ListingSearchParams> }

export const dynamic = 'force-dynamic'

export default async function OldCheckoutPage({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const boat = await fetchBoat(id)
  if (!boat) notFound()
  permanentRedirect(`${listingPathOfDetail(boat)}/rezervasyon${queryOf(sp)}`)
}

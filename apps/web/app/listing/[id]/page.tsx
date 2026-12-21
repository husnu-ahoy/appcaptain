import { notFound, permanentRedirect } from 'next/navigation'
import { queryOf, type ListingSearchParams } from '@/components/listing/ListingRoute'
import { fetchBoat } from '@/lib/api'
import { listingPathOfDetail } from '@/lib/listingUrl'

/**
 * The old listing address (/listing/{id}). E-mails, the captain and admin panels, the
 * AI assistants and old search results still use it: it moves permanently to the
 * listing's search-friendly address, dates and hours included. Checkout stays at
 * /listing/{id}/rezervasyon.
 */

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ListingSearchParams> }

export const dynamic = 'force-dynamic'

export default async function ListingIdPage({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const boat = await fetchBoat(id)
  if (!boat) notFound()
  permanentRedirect(`${listingPathOfDetail(boat)}${queryOf(sp)}`)
}

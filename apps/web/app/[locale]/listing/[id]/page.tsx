import { notFound, permanentRedirect } from 'next/navigation'
import { queryOf, type ListingSearchParams } from '@/components/listing/ListingRoute'
import { fetchBoat } from '@/lib/api'
import type { Locale } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'
import { listingPathOfDetail } from '@/lib/listingUrl'

/**
 * The old listing address (/listing/{id}). E-mails, the captain and admin panels, the
 * AI assistants and old search results still use it: it moves permanently to the
 * listing's search-friendly address, dates and hours included.
 */

type Props = { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<ListingSearchParams> }

export const dynamic = 'force-dynamic'

export default async function ListingIdPage({ params, searchParams }: Props) {
  const [{ locale, id }, sp] = await Promise.all([params, searchParams])
  const boat = await fetchBoat(id, locale)
  if (!boat) notFound()
  permanentRedirect(localizePath(`${listingPathOfDetail(boat)}${queryOf(sp)}`, locale))
}

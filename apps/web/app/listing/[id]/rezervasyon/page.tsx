import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { isSampleListing } from '@ahoy/shared'
import CheckoutClient from '@/components/checkout/CheckoutClient'
import { fetchBoat } from '@/lib/api'
import { listingPathOfDetail } from '@/lib/listingUrl'

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | undefined>>
}

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Rezervasyonu tamamla — AhoyBoat',
  robots: { index: false },
}

export default async function CheckoutPage({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const boat = await fetchBoat(id)
  if (!boat) notFound()
  // Örnek ilan rezervasyon almaz: ilan sayfasındaki bilgi kutusuna dönülür.
  if (isSampleListing(boat.structuredRules)) redirect(listingPathOfDetail(boat))
  return <CheckoutClient boat={boat} search={sp} />
}

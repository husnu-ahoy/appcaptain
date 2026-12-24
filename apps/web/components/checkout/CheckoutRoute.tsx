import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { isSampleListing } from '@ahoy/shared'
import CheckoutClient from './CheckoutClient'
import { isCurrentPath, queryOf, type ListingSearchParams } from '@/components/listing/ListingRoute'
import { fetchBoatByRef } from '@/lib/api'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import { localizePath } from '@/i18n/routes'
import { listingPathOfDetail, refFromSegment } from '@/lib/listingUrl'

/**
 * Checkout at the listing's own address + /rezervasyon. Shared by the boat-type route and
 * /tekne-kiralama; an address with an old title or city redirects to the current one.
 */

export async function checkoutMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'checkout.meta' })
  return { title: t('title'), robots: { index: false } }
}

export default async function CheckoutRoute({
  locale,
  path,
  segment,
  searchParams,
}: {
  locale: Locale
  /** The listing part of the requested path, without /rezervasyon. */
  path: string
  segment: string
  searchParams: ListingSearchParams
}) {
  setRequestLocale(locale)
  const ref = refFromSegment(segment)
  const boat = ref ? await fetchBoatByRef(ref, locale) : null
  if (!boat) notFound()
  const canonical = listingPathOfDetail(boat)
  // Örnek ilan rezervasyon almaz: ilan sayfasındaki bilgi kutusuna dönülür.
  if (isSampleListing(boat.structuredRules)) redirect(localizePath(canonical, locale))
  if (!isCurrentPath(path, canonical, locale)) permanentRedirect(localizePath(`${canonical}/rezervasyon${queryOf(searchParams)}`, locale))

  const search = Object.fromEntries(
    Object.entries(searchParams).map(([k, v]) => [k, typeof v === 'string' ? v : undefined])
  )
  return (
    <PageMessages locale={locale} names={['boat', 'trip', 'checkout', 'offers', 'phone']}>
      <CheckoutClient boat={boat} search={search} />
    </PageMessages>
  )
}

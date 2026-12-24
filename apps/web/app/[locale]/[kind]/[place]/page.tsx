import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { KindPlacePage, kindPlaceMetadata, type KindSearchParams } from '@/app/[locale]/tekne-kiralama/kindPages'
import type { Locale } from '@/i18n/config'
import { kindBySlug } from '@/lib/listingUrl'

/** A boat type in one place: /gulet-kiralama/bodrum, /motoryat-kiralama/istanbul … */

type Props = { params: Promise<{ locale: Locale; kind: string; place: string }>; searchParams: Promise<KindSearchParams> }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, kind, place } = await params
  return kindPlaceMetadata(kind, place, locale)
}

export default async function KindPlaceRoute({ params, searchParams }: Props) {
  const [{ locale, kind, place }, sp] = await Promise.all([params, searchParams])
  setRequestLocale(locale)
  if (!kindBySlug(kind)) notFound()
  return <KindPlacePage locale={locale} slug={kind} place={place} sp={sp} />
}

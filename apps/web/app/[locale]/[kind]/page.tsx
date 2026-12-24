import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { KindPage, kindMetadata, type KindSearchParams } from '@/app/[locale]/tekne-kiralama/kindPages'
import type { Locale } from '@/i18n/config'
import { kindBySlug } from '@/lib/listingUrl'

/** A boat type in all of Türkiye: /gulet-kiralama, /motoryat-kiralama … (lib/listingUrl RENTAL_KINDS). */

type Props = { params: Promise<{ locale: Locale; kind: string }>; searchParams: Promise<KindSearchParams> }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, kind } = await params
  return kindMetadata(kind, locale)
}

export default async function KindRoute({ params, searchParams }: Props) {
  const [{ locale, kind }, sp] = await Promise.all([params, searchParams])
  setRequestLocale(locale)
  if (!kindBySlug(kind)) notFound()
  return <KindPage locale={locale} slug={kind} sp={sp} />
}

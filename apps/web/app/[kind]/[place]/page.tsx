import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { KindPlacePage, kindPlaceMetadata, type KindSearchParams } from '@/app/tekne-kiralama/kindPages'
import { kindBySlug } from '@/lib/listingUrl'

/** A boat type in one place: /gulet-kiralama/bodrum, /motoryat-kiralama/istanbul … */

type Props = { params: Promise<{ kind: string; place: string }>; searchParams: Promise<KindSearchParams> }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind, place } = await params
  return kindPlaceMetadata(kind, place)
}

export default async function KindPlaceRoute({ params, searchParams }: Props) {
  const [{ kind, place }, sp] = await Promise.all([params, searchParams])
  if (!kindBySlug(kind)) notFound()
  return <KindPlacePage slug={kind} place={place} sp={sp} />
}

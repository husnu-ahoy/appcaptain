import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { KindPage, kindMetadata, type KindSearchParams } from '@/app/tekne-kiralama/kindPages'
import { kindBySlug } from '@/lib/listingUrl'

/** A boat type in all of Türkiye: /gulet-kiralama, /motoryat-kiralama … (lib/listingUrl RENTAL_KINDS). */

type Props = { params: Promise<{ kind: string }>; searchParams: Promise<KindSearchParams> }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params
  return kindMetadata(kind)
}

export default async function KindRoute({ params, searchParams }: Props) {
  const [{ kind }, sp] = await Promise.all([params, searchParams])
  if (!kindBySlug(kind)) notFound()
  return <KindPage slug={kind} sp={sp} />
}

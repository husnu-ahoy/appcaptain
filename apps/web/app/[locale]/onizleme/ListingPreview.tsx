'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import type { SerializedBoatDTO } from '@ahoy/shared'
import ListingDetail from '@/components/listing/ListingDetail'
import { buildListingFaq, faqRegion } from '@/lib/listingFaq'

/** packages/boat-wizard ListingPreviewFrame ile aynı mesaj adları. */
const PREVIEW_READY = 'ahoy:preview-ready'
const PREVIEW_BOAT = 'ahoy:preview-boat'

/** next.config.mjs yazar: ilan gönderebilen panel adresleri. */
const PANELS = (process.env.NEXT_PUBLIC_PREVIEW_PANELS ?? '').split(' ').filter(Boolean)

function readBoat(data: unknown): SerializedBoatDTO | null {
  const message = data as { type?: unknown; boat?: Partial<SerializedBoatDTO> } | null
  const boat = message?.type === PREVIEW_BOAT ? message.boat : null
  const lists = [boat?.photos, boat?.features, boat?.amenities, boat?.pricing, boat?.documents, boat?.extras, boat?.listingModels]
  return boat && typeof boat.id === 'string' && lists.every(Array.isArray) ? (boat as SerializedBoatDTO) : null
}

export default function ListingPreview() {
  const faqT = useTranslations('listingFaq')
  const boatT = useTranslations('boat')
  const locale = useLocale()
  const [boat, setBoat] = useState<SerializedBoatDTO | null>(null)

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent || !PANELS.includes(e.origin)) return
      const next = readBoat(e.data)
      if (next) setBoat(next)
    }
    window.addEventListener('message', onMessage)
    // "Hazırım" mesajında veri yok; hangi panelin açtığı bilinmediği için adres belirtilmez.
    if (window.parent !== window) window.parent.postMessage({ type: PREVIEW_READY }, '*')
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const faq = useMemo(() => (boat ? buildListingFaq(boat, faqRegion(boat), { t: faqT, boatT, locale }) : []), [boat, faqT, boatT, locale])

  /** Önizlemeden başka sayfaya çıkılmaz: sayfa içi bağlantılar ve yeni sekmeler dışındakiler durur. */
  const stayHere = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.('a')
    if (link && link.target !== '_blank' && !link.getAttribute('href')?.startsWith('#')) e.preventDefault()
  }

  return (
    <div className="sh-preview" onClickCapture={stayHere}>
      {boat ? <ListingDetail key={boat.id} boat={boat} similar={[]} faq={faq} preview /> : <p className="sh-preview-wait">Önizleme hazırlanıyor…</p>}
    </div>
  )
}

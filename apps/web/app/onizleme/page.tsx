import type { Metadata } from 'next'
import ListingPreview from './ListingPreview'

/**
 * Kaptan panelindeki "Önizleme": tekne sayfasının kendisi, panelin gönderdiği ilanla çizilir.
 * Yalnız panel çerçevesinde açılır (next.config.mjs, packages/config/preview.mjs); veri kaydetmez.
 */
export const metadata: Metadata = {
  title: 'İlan önizlemesi — AhoyBoat',
  robots: { index: false, follow: false },
}

export default function PreviewPage() {
  return <ListingPreview />
}

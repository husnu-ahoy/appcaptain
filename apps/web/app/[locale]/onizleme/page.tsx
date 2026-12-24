import type { Metadata } from 'next'
import { DEFAULT_LOCALE } from '@/i18n/config'
import { LISTING_NAMESPACES } from '@/i18n/messages'
import PageMessages from '@/i18n/PageMessages'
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
  // Kaptan paneli Türkçedir; bu sayfanın İngilizcesi yok (i18n/routes.ts).
  return (
    <PageMessages locale={DEFAULT_LOCALE} names={[...LISTING_NAMESPACES, 'listingFaq']}>
      <ListingPreview />
    </PageMessages>
  )
}

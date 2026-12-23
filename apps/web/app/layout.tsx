import type { Metadata, Viewport } from 'next'
import { Inter, Manrope, Source_Serif_4 } from 'next/font/google'
import '@fortawesome/fontawesome-svg-core/styles.css'
import './globals.css'
import './ahoy.css'
import './ahoy-pages.css'
import './ahoy-chat.css'
import './ahoy-blog.css'
import './ahoy-gift.css'
import './ahoy-contact.css'
import './ahoy-cashback.css'
import './ahoy-about.css'
import './ahoy-careers.css'
import './ahoy-owners.css'
import './ahoy-partners.css'
import './ahoy-help.css'
import './ahoy-routes.css'
import './ahoy-places.css'
import './ahoy-buttons.css'
import NavWrapper from '@/components/NavWrapper'
import Footer from '@/components/Footer'
import { SITE_URL } from '@/lib/siteLinks'

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
})

// Figma tasarımı: gövde/başlık Manrope, vurgu başlıkları ve logo serif.
const manrope = Manrope({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
})

const sourceSerif = Source_Serif_4({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-serif',
  display: 'swap',
})

export const metadata: Metadata = {
  // Absolute canonical links and share images everywhere.
  metadataBase: new URL(SITE_URL),
  title: 'AhoyBoat — Tekne Kiralama ve Deniz Deneyimleri',
  description: 'Dilediğin tekneyi kiralayarak kendi planını oluştur ya da senin için hazırlanan deniz deneyimlerine katıl. AhoyBoat ile denize bir adım daha yakın.',
  keywords: 'tekne kiralama, yelkenli, yat kiralama, deniz deneyimi, bodrum, marmaris',
  openGraph: {
    title: 'AhoyBoat — Tekne Kiralama ve Deniz Deneyimleri',
    description: 'Tekne kiralamaları ve deniz deneyimleri, tek bir deniz ekosisteminde.',
    type: 'website',
    siteName: 'AhoyBoat',
    locale: 'tr_TR',
    // Default share image (1200×630, Bodrum bay from the homepage hero); pages with their own photo override it.
    images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: 'AhoyBoat: Türkiye\'de tekne kiralama' }],
  },
  twitter: { card: 'summary_large_image' },
}

/** Telefonda tarayıcı çubuğu sayfanın krem zeminiyle aynı renkte olsun. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF7F3',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${manrope.variable} ${sourceSerif.variable}`}>
      <body>
        <NavWrapper />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  )
}

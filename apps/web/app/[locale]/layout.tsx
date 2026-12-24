import type { Metadata, Viewport } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { ReactNode } from 'react'
import { Inter, Manrope, Source_Serif_4 } from 'next/font/google'
import '../styles.css'
import NavWrapper from '@/components/NavWrapper'
import Footer from '@/components/Footer'
import LanguageSuggestion from '@/components/language/LanguageSuggestion'
import { DEFAULT_LOCALE, isLocale, LOCALES, OG_LOCALE, SHOW_LANGUAGE_SWITCHER, type Locale } from '@/i18n/config'
import { loadMessages, pickMessages, SHARED_NAMESPACES } from '@/i18n/messages'
import { SITE_URL } from '@/lib/siteLinks'

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  // globals.css de --font-sans tanımlar ve sitedeki görünüm odur; aynı ad kullanılsa sonucu CSS sırası belirlerdi.
  variable: '--font-inter',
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

type Props = { params: Promise<{ locale: string }> }

/** Bilinmeyen dil (uzantılı bozuk adresler, ör. /yok.txt) Türkçe çerçeveyle çizilir; sayfa 404 verir. */
const localeOf = async (params: Props['params']): Promise<Locale> => {
  const { locale } = await params
  const known = isLocale(locale) ? locale : DEFAULT_LOCALE
  setRequestLocale(known)
  return known
}

export const generateStaticParams = () => LOCALES.map(locale => ({ locale }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeOf(params)
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    // Absolute canonical links and share images everywhere.
    metadataBase: new URL(SITE_URL),
    title: t('title'),
    description: t('description'),
    keywords: t('keywords'),
    openGraph: {
      title: t('title'),
      description: t('ogDescription'),
      type: 'website',
      siteName: 'AhoyBoat',
      locale: OG_LOCALE[locale],
      // Default share image (1200×630, Bodrum bay from the homepage hero); pages with their own photo override it.
      images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: t('ogAlt') }],
    },
    twitter: { card: 'summary_large_image' },
  }
}

/** Telefonda tarayıcı çubuğu sayfanın krem zeminiyle aynı renkte olsun. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF7F3',
}

export default async function RootLayout({ children, params }: Props & { children: ReactNode }) {
  const locale = await localeOf(params)
  return (
    <html lang={locale} className={`${inter.variable} ${manrope.variable} ${sourceSerif.variable}`}>
      <body>
        <NextIntlClientProvider locale={locale} messages={pickMessages(await loadMessages(locale), SHARED_NAMESPACES)}>
          <NavWrapper />
          <main>{children}</main>
          <Footer locale={locale} />
          {SHOW_LANGUAGE_SWITCHER && <LanguageSuggestion />}
        </NextIntlClientProvider>
      </body>
    </html>
  )
}

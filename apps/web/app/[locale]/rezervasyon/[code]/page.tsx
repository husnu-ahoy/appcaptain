import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import BookingTracking from '@/components/account/BookingTracking'

type Props = { params: Promise<{ locale: Locale; code: string }> }

/** Adres rezervasyonun anahtarıdır: aramaya girmez, tıklanan dış bağlantılara da gönderilmez. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'bookings' })
  return { title: t('track.metaTitle'), robots: { index: false, follow: false }, referrer: 'no-referrer' }
}

export default async function RezervasyonPage({ params }: Props) {
  const { locale, code } = await params
  setRequestLocale(locale)
  return (
    <PageMessages locale={locale} names={['account', 'boat', 'bookings']}>
      <BookingTracking code={code} />
    </PageMessages>
  )
}

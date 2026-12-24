import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import TripsClient from '@/components/account/TripsClient'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'bookings' })
  return { title: t('metaTitle'), robots: { index: false, follow: false } }
}

export default async function RezervasyonlarimPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <PageMessages locale={locale} names={['account', 'boat', 'bookings']}>
      <TripsClient />
    </PageMessages>
  )
}

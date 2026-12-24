import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Suspense } from 'react'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import InboxClient from '@/components/inbox/InboxClient'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'inbox' })
  return { title: t('metaTitle'), robots: { index: false, follow: false } }
}

export default async function MesajlarimPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <PageMessages locale={locale} names={['account', 'boat', 'bookings', 'inbox']}>
      <Suspense fallback={<div className="sh-ib-page" />}>
        <InboxClient />
      </Suspense>
    </PageMessages>
  )
}

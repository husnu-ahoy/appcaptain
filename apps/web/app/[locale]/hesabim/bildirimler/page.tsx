import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/config'
import NotificationPrefs from '@/components/account/NotificationPrefs'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'account.notifications' })
  return { title: t('metaTitle') }
}

export default async function BildirimlerPage({ params }: Props) {
  setRequestLocale((await params).locale)
  return <NotificationPrefs />
}

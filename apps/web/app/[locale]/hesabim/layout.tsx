import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { ReactNode } from 'react'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import AccountSettingsShell from '@/components/account/AccountSettingsShell'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: 'account' })
  return { title: t('metaTitle'), robots: { index: false, follow: false } }
}

export default async function HesabimLayout({ children, params }: Props & { children: ReactNode }) {
  const locale = (await params).locale as Locale
  setRequestLocale(locale)
  return (
    <PageMessages locale={locale} names={['account']}>
      <AccountSettingsShell>{children}</AccountSettingsShell>
    </PageMessages>
  )
}

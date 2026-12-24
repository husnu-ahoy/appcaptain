import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/config'
import LoginSecurity from '@/components/account/LoginSecurity'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'account.security' })
  return { title: t('metaTitle') }
}

export default async function GirisVeGuvenlikPage({ params }: Props) {
  setRequestLocale((await params).locale)
  return <LoginSecurity />
}

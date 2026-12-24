import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import PageMessages from '@/i18n/PageMessages'
import { ownerCountries, owners } from '../data'
import OwnersClient from '../OwnersClient'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'ownerProfiles' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/tekne-sahipleri/profiller', locale), languages: languageAlternates('/tekne-sahipleri/profiller') },
  }
}

export default async function OwnersPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <PageMessages locale={locale} names={['ownerProfiles']}>
      <OwnersClient owners={owners(locale)} countries={ownerCountries(locale)} />
    </PageMessages>
  )
}

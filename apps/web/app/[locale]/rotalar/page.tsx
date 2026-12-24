import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { OG_LOCALE, type LocaleProps } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import PageMessages from '@/i18n/PageMessages'
import RouteList from '@/components/routes/RouteList'
import { seaRoutes } from '@/lib/seaRoutes'


export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'routes' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/rotalar', locale), languages: languageAlternates('/rotalar') },
    openGraph: { type: 'website', url: localizePath('/rotalar', locale), siteName: 'AhoyBoat', locale: OG_LOCALE[locale], title: t('metaTitle'), description: t('metaDescription') },
  }
}

export default async function RotalarPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('routes')
  return (
    <div className="sh-rt">
      <div className="sh-rt-col">
        <header className="sh-rt-head">
          <h1>{t('routeMaps')}</h1>
          <p>{t('ifDoNotKnow')}</p>
        </header>
        <PageMessages locale={locale} names={['routes']}>
          <RouteList routes={seaRoutes(locale)} />
        </PageMessages>
      </div>
    </div>
  )
}

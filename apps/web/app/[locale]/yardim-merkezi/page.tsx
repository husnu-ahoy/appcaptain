import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { OG_LOCALE, type LocaleProps } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Link from '@/i18n/Link'
import PageMessages from '@/i18n/PageMessages'
import HelpContact from '@/components/help/HelpContact'
import HelpSearch from '@/components/help/HelpSearch'
import HelpTabs from '@/components/help/HelpTabs'
import { CashbackArt, TrustArt } from '@/components/pages/AboutArt'
import { helpArticles } from '@/lib/helpArticles'
import DolphinMascot from '@/components/sh/DolphinMascot'


export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'help' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/yardim-merkezi', locale), languages: languageAlternates('/yardim-merkezi') },
    openGraph: { type: 'website', url: localizePath('/yardim-merkezi', locale), siteName: 'AhoyBoat', locale: OG_LOCALE[locale], title: t('metaTitle'), description: t('metaDescription') },
  }
}

export default async function YardimMerkeziPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('help')
  const articles = helpArticles(locale)
  return (
    <div className="sh-hp">
      <section className="sh-hp-hero">
        <DolphinMascot mood="help" className="sh-hp-mascot" />
        <h1>{t('ahoyWhereStuck')}</h1>
        <PageMessages locale={locale} names={['help']}>
          <HelpSearch articles={articles} />
        </PageMessages>
      </section>

      <PageMessages locale={locale} names={['help']}>
        <HelpTabs articles={articles} />
      </PageMessages>

      <section className="sh-hp-col sh-hp-more" aria-label={t('more')}>
        <Link href="/yardim-merkezi/guvenlik" className="sh-hp-art sh-hp-art--blue">
          <TrustArt />
          <b>{t('safety')}</b>
          <span>{t('howDoWeReview')}</span>
        </Link>
        <Link href="/cashback" className="sh-hp-art sh-hp-art--sand">
          <CashbackArt />
          <b>{t('cashbackProgramme')}</b>
          <span>{t('howDo4Discount')}</span>
        </Link>
        <HelpContact />
      </section>
    </div>
  )
}

import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import { languageAlternates } from '@/i18n/seo'
import Link from '@/i18n/Link'
import { ArrowRight } from 'lucide-react'

import PageMessages from '@/i18n/PageMessages'
import CaptainsClient from './CaptainsClient'
import { captains } from './data'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'captains' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { languages: languageAlternates('/kaptanlar') },
  }
}

export default async function CaptainsPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('captains')
  return (
    <div className="sh-home sh-cp">
      {/* başlık */}
      <section className="sh-pg-hero" aria-labelledby="cp-title">
        <div className="sh-container sh-pg-hero-grid">
          <div>
            <p className="sh-cb-kicker">{t('approvedCaptains')}</p>
            <h1 id="cp-title" className="sh-cb-title sh-pg-h1">
              {t.rich('getKnowHostSea', { span: c => <span>{c}</span> })}
            </h1>
          </div>
          <p className="sh-pg-sub">
            {t('goodDayStartsGood')}
          </p>
        </div>
      </section>

      {/* kaptan listesi */}
      <section className="sh-sect sh-sect--white sh-pg-sect">
        <div className="sh-container">
          <PageMessages locale={locale} names={['captains']}>
            <CaptainsClient captains={captains(locale)} />
          </PageMessages>
        </div>
      </section>

      {/* kapanış */}
      <section className="sh-sect sh-sect--cream sh-cb-end" aria-label={t('boatRental')}>
        <div className="sh-container">
          <p className="sh-cb-end-sub">{t('haveMetCaptainNow')}</p>
          <Link href="/tekne-kiralama" className="sh-cb-end-link">
            <span>{t('exploreBoats')}</span>
            <ArrowRight size={52} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}

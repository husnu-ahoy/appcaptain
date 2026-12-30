import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { ArrowRight } from 'lucide-react'
import PageMessages from '@/i18n/PageMessages'
import CashbackCalculator from '@/components/cashback/CashbackCalculator'
import GiftFaq from '@/components/gift/GiftFaq'
import Features, { type Feature } from '@/components/pages/Features'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'cashback' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/cashback', locale), languages: languageAlternates('/cashback') },
  }
}

/**
 * /cashback (12-30'da sadeleşti, sahibin isteği): her bölümde tek fikir, rakam ve renkli kutu yok. Tek 3D görselli açılış;
 * adımlar ve hesaplayıcı solda başlık, sağda içerik (Airbnb'nin ev sahibi sayfasındaki düzen); 3D görselli dört
 * koşul (Features); davet sayfasındaki çizgili sorular (GiftFaq). Görseller kendi modellerimiz (public/pages/3d).
 * Kurallar ahoy-cashback.css'te (sh-cbp-).
 */

const steps = (t: Translate<'cashback'>): Feature[] => [
  { art: 'neden-3d/yelkenli-motoryat', title: t('steps.chooseBoatExperience.title'), text: t('steps.chooseBoatExperience.text') },
  { art: '3d/etiket-para', title: t('steps.pickBenefit.title'), text: t('steps.pickBenefit.text') },
  { art: '3d/takvim-para', title: t('steps.useNextBooking.title'), text: t('steps.useNextBooking.text') },
]

const terms = (t: Translate<'cashback'>): Feature[] => [
  { art: '3d/fis-ek-ucret-yok', title: t('terms.noExtraFee.title'), text: t('terms.noExtraFee.text') },
  { art: '3d/hesap-makinesi', title: t('terms.noApplicationNeeded.title'), text: t('terms.noApplicationNeeded.text') },
  { art: '3d/bilet-onay-damgasi', title: t('terms.completedBookings.title'), text: t('terms.completedBookings.text') },
  { art: '3d/oran-gostergesi', title: t('terms.ratesMayChange.title'), text: t('terms.ratesMayChange.text') },
]

const faq = (t: Translate<'cashback'>) => [
  {
    q: t('faq.whenCashbackCredited.q'),
    a: t('faq.whenCashbackCredited.a'),
  },
  {
    q: t('faq.whatRatesDoThey.q'),
    a: t('faq.whatRatesDoThey.a'),
  },
  {
    q: t('faq.whatHappensIfI.q'),
    a: t('faq.whatHappensIfI.a'),
  },
  {
    q: t('faq.shouldIChooseDiscount.q'),
    a: t('faq.shouldIChooseDiscount.a'),
  },
]

export default async function CashbackProgramPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('cashback')
  return (
    <div className="sh-home sh-cbp">
      <section className="sh-cbp-hero" aria-labelledby="cb-title">
        <div className="sh-container">
          <Image src="/pages/3d/cuzdan-para.webp" alt="" width={720} height={720} sizes="280px" priority />
          <h1 className="sh-cbp-title" id="cb-title">
            <span>{t('discountToday')}</span> <b>{t('cashbackNextTime')}</b>
          </h1>
          <p className="sh-cbp-lede">{t('chooseBookingBenefitInstant')}</p>
          <div className="sh-cbp-ctas">
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
              {t('searchBoats')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </Link>
            <a href="#hesapla" className="sh-btn sh-btn--white">
              {t('howMuchWouldI')}
            </a>
          </div>
        </div>
      </section>

      <section className="sh-cbp-sect" id="nasil-isler" aria-labelledby="cb-how">
        <div className="sh-container sh-cbp-split">
          <h2 className="sh-cbp-h2" id="cb-how">
            {t('howItWorks')}
          </h2>
          <ol className="sh-cbp-steps">
            {steps(t).map(s => (
              <li key={s.title}>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
                <Image src={`/pages/${s.art}.webp`} alt="" width={480} height={480} sizes="132px" />
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="sh-cbp-sect sh-cbp-sect--calc" id="hesapla" aria-labelledby="cb-calc">
        <div className="sh-container sh-cbp-split">
          <div>
            <h2 className="sh-cbp-h2" id="cb-calc">
              {t('whichOneSuits')}
            </h2>
            <p className="sh-cbp-sub">{t('moveBookingAmountSee')}</p>
          </div>
          <PageMessages locale={locale} names={['cashback']}>
            <CashbackCalculator />
          </PageMessages>
        </div>
      </section>

      <section className="sh-cbp-sect" aria-label={t('cashbackDetails')}>
        <div className="sh-container">
          <Features items={terms(t)} />
        </div>
      </section>

      <section className="sh-gc-faq" aria-labelledby="cb-faq">
        <div className="sh-gc-col">
          <h2 id="cb-faq">{t('doHaveQuestion')}</h2>
          <GiftFaq items={faq(t)} />
        </div>
      </section>
    </div>
  )
}

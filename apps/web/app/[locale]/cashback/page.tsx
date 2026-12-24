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
import CashbackPhone from '@/components/cashback/CashbackPhone'
import { CalendarCheck, Cashback, CircleCheck, Sailboat, SecurePayment } from '@/components/icons/ahoyIcons'
import ListingFaq from '@/components/listing/ListingFaq'
import DolphinMascot from '@/components/sh/DolphinMascot'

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
 * /cashback (12-22, sahibin isteği: referans görsellerdeki düzen, kendi marka dilimiz ve arayüzümüzle). Açık mavi
 * zeminli hero (iki kalınlıkta başlık, üç kısa bilgi, dokunulabilen örnek telefon), küçük hesaplayıcı, ₺ parası
 * tutan yunus maskotla üç adım, fotoğraflı kartlar, ilan sayfasındaki soru kartları (ListingFaq), sade lacivert
 * bant (ana sayfadaki sh-deal). İkonlar kendi setimizden (ahoyIcons); paralar ve cüzdan kendi 3B çizimlerimiz
 * (public/pages/cashback). Kurallar ahoy-cashback.css'te (sh-cbp-).
 */

const perks = (t: Translate<'cashback'>) => [
  { icon: SecurePayment, title: t('perks.noExtraFee.title'), text: t('perks.noExtraFee.text') },
  { icon: CircleCheck, title: t('perks.noApplicationNeeded.title'), text: t('perks.noApplicationNeeded.text') },
  { icon: Sailboat, title: t('perks.bothIncluded.title'), text: t('perks.bothIncluded.text') },
]

/** Nerede kazanırsın: ana sayfadaki tanıtım kartlarıyla aynı kart; sitedeki gerçek bölümler, sayı yok. */
const promos = (t: Translate<'cashback'>) => [
  { img: '/home/loc-bebek.webp', title: [t('promos.sameCity.title1'), t('promos.sameCity.title2')], cta: t('promos.sameCity.cta'), href: '/tekne-kiralama?city=' + encodeURIComponent('İstanbul') },
  { img: '/home/promo-gocek-koylar.webp', title: [t('promos.rentBoat.title1'), t('promos.rentBoat.title2')], cta: t('promos.rentBoat.cta'), href: '/tekne-kiralama' },
  { img: '/home/promo-deneyim-kutlama.webp', title: [t('promos.experiences.title1'), t('promos.experiences.title2')], cta: t('promos.experiences.cta'), href: '/deneyimler' },
]

const steps = (t: Translate<'cashback'>) => [
  { title: t('steps.chooseBoatExperience.title'), text: t('steps.chooseBoatExperience.text') },
  { title: t('steps.pickBenefit.title'), text: t('steps.pickBenefit.text') },
  { title: t('steps.useNextBooking.title'), text: t('steps.useNextBooking.text') },
]

const terms = (t: Translate<'cashback'>) => [
  { icon: SecurePayment, title: t('terms.noExtraFee.title'), text: t('terms.noExtraFee.text') },
  { icon: CircleCheck, title: t('terms.noApplicationNeeded.title'), text: t('terms.noApplicationNeeded.text') },
  { icon: CalendarCheck, title: t('terms.completedBookings.title'), text: t('terms.completedBookings.text') },
  { icon: Cashback, title: t('terms.ratesMayChange.title'), text: t('terms.ratesMayChange.text') },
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

/** Zemindeki ince dalga çizgileri (hero). */
function Waves({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 1440 420" preserveAspectRatio="none" fill="none" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6].map(i => (
        <path
          key={i}
          d={`M-20 ${190 + i * 24} C 220 ${70 + i * 34}, 420 ${330 + i * 8}, 720 ${215 + i * 20} S 1190 ${60 + i * 38}, 1460 ${200 + i * 20}`}
          stroke="currentColor"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  )
}

/** Süs görseli: 3B çizimlerimiz (para, cüzdan). */
function Art({ name, w, h, className }: { name: string; w: number; h: number; className: string }) {
  return <Image src={`/pages/cashback/${name}.webp`} alt="" width={w} height={h} className={className} priority />
}

export default async function CashbackProgramPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('cashback')
  return (
    <div className="sh-home sh-cbp">
      <section className="sh-cbp-hero" aria-labelledby="cb-title">
        <Waves className="sh-cbp-waves" />
        <div className="sh-container sh-cbp-hero-in">
          <div className="sh-cbp-copy">
            <h1 className="sh-cbp-title" id="cb-title">
              <span>{t('discountToday')}</span> <b>{t('cashbackNextTime')}</b>
            </h1>
            <p className="sh-cbp-lede">
              {t('chooseBookingBenefitInstant')}
            </p>
            <ul className="sh-cbp-perks">
              {perks(t).map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={30} className="sh-cbp-ico" />
                  <span>
                    <b>{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
            <div className="sh-cbp-ctas">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
                {t('searchBoats')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <a href="#hesapla" className="sh-btn sh-btn--white">
                {t('howMuchWouldI')}
              </a>
            </div>
          </div>
          <div className="sh-cbp-stage">
            <span className="sh-cbp-disc" aria-hidden="true" />
            <PageMessages locale={locale} names={['cashback']}>
              <CashbackPhone />
            </PageMessages>
            <Art name="cuzdan" w={640} h={620} className="sh-cbp-a sh-cbp-a--wallet" />
            <Art name="para-1" w={320} h={341} className="sh-cbp-a sh-cbp-a--c1" />
            <Art name="para-2" w={320} h={356} className="sh-cbp-a sh-cbp-a--c2" />
            <Art name="para-3" w={320} h={219} className="sh-cbp-a sh-cbp-a--c3" />
            <p className="sh-cbp-float sh-cbp-float--hero">
              <Sailboat size={30} className="sh-cbp-ico" />
              <span>
                {t.rich('boatsExperiencesSameChoice', { b: c => <b>{c}</b> })}
              </span>
            </p>
          </div>
        </div>
      </section>

      <section className="sh-sect sh-sect--white" aria-label={t('cashbackDetails')}>
        <div className="sh-container sh-cbp-calc" id="hesapla">
          <div>
            <h2 className="sh-h2">{t('whichOneSuits')}</h2>
            <p className="sh-sub">{t('moveBookingAmountSee')}</p>
          </div>
          <PageMessages locale={locale} names={['cashback']}>
            <CashbackCalculator />
          </PageMessages>
        </div>

        <div className="sh-container sh-cbp-how" id="nasil-isler">
          <DolphinMascot mood="coin" className="sh-cbp-dolphin" />
          <div>
            <h2 className="sh-cbp-h2">
              {t.rich('chooseBenefitThreeSteps', { b: c => <b>{c}</b> })}
            </h2>
            <p className="sh-sub">{t('choosePickBenefitSave')}</p>
            <ol className="sh-cbp-line">
              {steps(t).map((s, i) => (
                <li key={s.title}>
                  <span className="sh-cbp-num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="sh-container">
          <ul className="sh-cbp-terms">
            {terms(t).map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={30} className="sh-cbp-ico" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="sh-cbp-where">
          <div className="sh-container">
            <h2 className="sh-h2">{t('whereCanUse')}</h2>
          </div>
          <div className="sh-container sh-promos">
            {promos(t).map(p => (
              <div key={p.cta} className="sh-promo">
                <Image src={p.img} alt="" fill sizes="(max-width: 860px) 84vw, 405px" />
                <p className="sh-promo-title">
                  {p.title[0]}
                  <br />
                  {p.title[1]}
                </p>
                <Link href={p.href} className="sh-btn sh-btn--white">
                  {p.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="sh-container sh-cbp-faq">
          <ListingFaq items={faq(t)} />
        </div>

        <div className="sh-container sh-cbp-end">
          <div className="sh-deal sh-cbp-deal">
            <div className="sh-deal-text">
              <h2 className="sh-deal-title">{t('todaysPlanTomorrowsBenefit')}</h2>
              <p className="sh-deal-sub">{t('rentBoatJoinExperience')}</p>
            </div>
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              {t('exploreBoats')}
            </Link>
          </div>
          <p className="sh-cbp-legal">
            {t('ahoyboatCashbackRatesTerms')}
          </p>
        </div>
      </section>
    </div>
  )
}

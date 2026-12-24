import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import type { CSSProperties } from 'react'
import {
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  ChevronUp,
  Headset,
  MessageCircle,
  Rocket,
  Sailboat,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { placeName } from '@/i18n/text'
import { Logo } from '@/components/home/Logo'
import { FaqList } from '@/components/pages/Editorial'
import PageMessages from '@/i18n/PageMessages'
import PartnerNav from '@/components/partner/PartnerNav'
import PartnerSteps from '@/components/partner/PartnerSteps'
import { CAPTAIN_APP_URL, CAPTAIN_LOGIN_URL, CAPTAIN_SIGNUP_URL } from '@/lib/siteLinks'

/**
 * Tekne sahipleri için tanıtım sayfası (partner.<alan-adı> → middleware ile buraya).
 * Akış Bókun'un tanıtım sayfasına benzer; renk, yazı tipi ve bileşenler ana sayfanınkiler.
 * Metinler yalnızca kaptan panelinde gerçekten olan özellikleri anlatır; rakamlar da
 * ürünün kendi seçeneklerinden gelir (4 tekne tipi, 3 iptal politikası, ücretsiz hesap).
 */

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'partner' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { languages: languageAlternates('/partner') },
  }
}

const pillars = (t: Translate<'partner'>) => [
  { icon: Users, title: t('pillars.reachNewGuests.title'), text: t('pillars.reachNewGuests.text') },
  { icon: CalendarCheck, title: t('pillars.runWorkFromOne.title'), text: t('pillars.runWorkFromOne.text') },
  { icon: Rocket, title: t('pillars.getStartedEasily.title'), text: t('pillars.getStartedEasily.text') },
]

// Sitedeki arama önerileriyle aynı rotalar (NavWrapper)
const CITIES: { name: string; region: string; x: number; y: number; s: number }[] = [
  { name: 'Göcek', region: 'Muğla', x: 36, y: 0, s: 27 },
  { name: 'Bodrum', region: 'Muğla', x: 67, y: 10, s: 26 },
  { name: 'Marmaris', region: 'Muğla', x: 6, y: 22, s: 26 },
  { name: 'Fethiye', region: 'Muğla', x: 38, y: 33, s: 29 },
  { name: 'Kaş', region: 'Antalya', x: 72, y: 43, s: 25 },
  { name: 'Çeşme', region: 'İzmir', x: 2, y: 56, s: 25 },
  { name: 'Datça', region: 'Muğla', x: 28, y: 68, s: 25 },
  { name: 'Antalya', region: 'Antalya', x: 56, y: 71, s: 27 },
]

const stats = (t: Translate<'partner'>) => [
  { icon: Sailboat, value: '4', text: t('stats.boatTypesCanList.text') },
  { icon: ShieldCheck, value: '3', text: t('stats.cancellationPoliciesChooseFrom.text') },
  { icon: Wallet, value: '0 ₺', text: t('stats.openAccountCaptainPanel.text') },
]

const kinds = (t: Translate<'partner'>) => [
  {
    title: t('kinds.boat.title'),
    text: t('kinds.boat.text'),
    img: '/home/boat-gulet.webp',
    cta: t('kinds.boat.cta'),
  },
  {
    title: t('kinds.experience.title'),
    text: t('kinds.experience.text'),
    img: '/pages/fishing.webp',
    cta: t('kinds.experience.cta'),
  },
]

const faq = (t: Translate<'partner'>) => [
  {
    q: t('faq.whatDoINeed.q'),
    a: t('faq.whatDoINeed.a'),
  },
  {
    q: t('faq.whichBoatsCanI.q'),
    a: t('faq.whichBoatsCanI.a'),
  },
  {
    q: t('faq.whoSetsPrices.q'),
    a: t('faq.whoSetsPrices.a'),
  },
  {
    q: t('faq.howDoBookingRequests.q'),
    a: t('faq.howDoBookingRequests.a'),
  },
  {
    q: t('faq.howDoIClose.q'),
    a: t('faq.howDoIClose.a'),
  },
  {
    q: t('faq.doIChooseCancellation.q'),
    a: t('faq.doIChooseCancellation.a'),
  },
]

/** Google Takvim davetleri canlıda çalışınca açılır (NEXT_PUBLIC_CALENDAR_PROMO=on). */
const CALENDAR_PROMO = process.env.NEXT_PUBLIC_CALENDAR_PROMO === 'on'

const caret = <ChevronUp size={24} strokeWidth={3} aria-hidden="true" />

export default async function PartnerPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('partner')
  return (
    <div className="sh-home sh-ed sh-pt">
      <PartnerNav />

      {/* ---------- hero ---------- */}
      <section className="sh-pt-hero">
        <div className="sh-container sh-pt-hero-grid">
          <div>
            <h1 className="sh-pt-h1">
              {t.rich('letUsGrowBusiness', { br: () => <br /> })}
            </h1>
            <p className="sh-pt-lede">
              {t('introduceBoatsExperiencesNew')}
            </p>
            <div className="sh-pt-facts">
              <div>
                <b>{t('freeAccount')}</b>
                <p>{t('openingAccountCaptainPanel')}</p>
              </div>
              <div>
                <b>{t('price')}</b>
                <p>{t('setPricesRules')}</p>
              </div>
            </div>
            <div className="sh-pt-ctas">
              <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--navy">
                {t('addBoat')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </a>
              <a href="#nasil" className="sh-link-arrow">
                {t('howDoesWork')}
              </a>
            </div>
          </div>

          {/* tekne — Ahoy — misafir: aynı yörüngede */}
          <div className="sh-pt-orbit" aria-hidden="true">
            <svg className="sh-pt-orbit-rings" viewBox="0 0 560 560">
              <circle cx="280" cy="280" r="232" fill="none" stroke="#183D85" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="12 12" />
              <circle cx="280" cy="280" r="176" fill="none" stroke="#50B1D4" strokeWidth="2.5" strokeDasharray="12 12" />
            </svg>
            <span className="sh-pt-orb sh-pt-orb--boat">
              {/* Fotoğraf: Ruhsen Toygun, Pexels (36445086) — Pexels Lisansı */}
              <Image src="/partner/gocek-marina.webp" alt="" fill sizes="300px" />
            </span>
            <span className="sh-pt-orb sh-pt-orb--brand">
              <Logo stacked />
            </span>
            <span className="sh-pt-orb sh-pt-orb--guest">
              <Image src="/home/hero.webp" alt="" fill sizes="260px" />
            </span>
          </div>
        </div>
      </section>

      {/* ---------- lacivert bant ---------- */}
      <section className="sh-sect sh-sect--white sh-pt-sect sh-pt-sect--tight">
        <div className="sh-container">
          <div className="sh-pt-band">
            <h2 className="sh-pt-h2 sh-pt-h2--light">
              {t.rich('hostGuestsLetUs', { br: () => <br /> })}
            </h2>
            <ul className="sh-pt-pillars">
              {pillars(t).map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={56} strokeWidth={2.2} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- rotalar ---------- */}
      <section className="sh-sect sh-sect--cream sh-pt-sect">
        <div className="sh-container sh-pt-split">
          <div>
            <h2 className="sh-pt-h2">
              {t.rich('meetRightGuests', { br: () => <br /> })}
            </h2>
            <p className="sh-pt-text">{t('ahoyboatGuestsSearchBy')}</p>
            <ul className="sh-pt-checks">
              <li>
                {caret}
                <span>{t('appearSearchesAreaWhere')}</span>
                {/* Partner alt alan adında ana alan adına tam sayfa geçiş gerekir (middleware yönlendirir) */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/tekne-kiralama" className="sh-pt-pill">
                  {t('seeBoats')}
                </a>
              </li>
              <li>
                {caret}
                <span>{t('offerHourlyDailyNightly')}</span>
              </li>
              <li>
                {caret}
                <span>{t('publishToursWorkshopsEvents')}</span>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/deneyimler" className="sh-pt-pill">
                  {t('seeExperiences')}
                </a>
              </li>
            </ul>
            <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--navy sh-pt-btn">
              {t('addBoat')}
            </a>
          </div>

          <ul className="sh-pt-bubbles" aria-label={t('popularRoutes')}>
            {CITIES.map(c => (
              <li key={c.name} className="sh-pt-bubble" style={{ '--x': `${c.x}%`, '--y': `${c.y}%`, '--s': `${c.s}%` } as CSSProperties}>
                <b>{c.name}</b>
                <small>{placeName(c.region, locale)}</small>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- kaptan paneli: gerçek ekran ---------- */}
      <section className="sh-sect sh-sect--white sh-pt-sect" id="panel">
        <div className="sh-pt-showcase">
          <div className="sh-pt-shot">
            {/* Kaptan paneli, Rezervasyonlar ekranı — örnek verilerle */}
            <Image
              src="/partner/panel-bookings.webp"
              alt={t('bookingsScreenAhoyboatCaptain')}
              fill
              sizes="(max-width: 860px) 100vw, 800px"
            />
          </div>
          <div>
            <h2 className="sh-pt-h2">
              {t.rich('everythingOnePanel', { br: () => <br /> })}
            </h2>
            <p className="sh-pt-text">{t('doNotNeedSeparate')}</p>
            <ul className="sh-pt-checks">
              <li>
                {caret}
                <span>{t('approveDeclineRequestsFollow')}</span>
              </li>
              <li>
                {caret}
                <span>{t('closeDatesNotAvailable')}</span>
              </li>
              <li>
                {caret}
                <span>{t('messageGuestsSeeEarnings')}</span>
              </li>
              <li>
                {caret}
                <span>{t('setDiscountsDatesChoose')}</span>
              </li>
              {CALENDAR_PROMO && (
                <li>
                  {caret}
                  <span>{t('worksWithGoogleCalendar')}</span>
                </li>
              )}
            </ul>
            <a href={CAPTAIN_APP_URL} className="sh-btn sh-btn--navy sh-pt-btn">
              {t('goCaptainPanel')}
            </a>
          </div>
        </div>
      </section>

      {/* ---------- nasıl çalışır ---------- */}
      <section className="sh-sect sh-sect--cream sh-pt-sect" id="nasil">
        <div className="sh-container">
          <div className="sh-pt-head">
            <h2 className="sh-pt-h2">{t('liveFourSteps')}</h2>
            <p className="sh-pt-text">{t('everyStepCaptainPanel')}</p>
          </div>
          <PageMessages locale={locale} names={['partner']}>
            <PartnerSteps />
          </PageMessages>
        </div>
      </section>

      {/* ---------- ürünün kendi rakamları ---------- */}
      <section className="sh-sect sh-sect--white sh-pt-sect">
        <div className="sh-container">
          <h2 className="sh-pt-h2 sh-pt-center">
            {t.rich('knowSeaWeKnow', { br: () => <br /> })}
          </h2>
          <ul className="sh-pt-stats">
            {stats(t).map(({ icon: Icon, value, text }) => (
              <li key={value}>
                <span className="sh-pt-stat-ico">
                  <Icon size={40} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <b>{value}</b>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- ne listeleyebilirsin ---------- */}
      <section className="sh-sect sh-sect--cream sh-pt-sect">
        <div className="sh-container">
          <div className="sh-pt-head">
            <h2 className="sh-pt-h2">{t('whatWouldLikeList')}</h2>
            <p className="sh-pt-text">{t('manageBoatsExperiencesFrom')}</p>
          </div>
          <div className="sh-pt-cards">
            {kinds(t).map(k => (
              <article key={k.title} className="sh-pt-card">
                <div className="sh-pt-card-img">
                  <Image src={k.img} alt="" fill sizes="(max-width: 860px) 100vw, 600px" />
                </div>
                <h3>{k.title}</h3>
                <p>{k.text}</p>
                <a href={CAPTAIN_SIGNUP_URL} className="sh-pt-pill">
                  {k.cta} <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- destek ---------- */}
      <section className="sh-sect sh-sect--white sh-pt-sect sh-pt-support">
        <svg className="sh-pt-buoy" viewBox="0 0 200 200" aria-hidden="true">
          {/* can simidi: kalın halka, dört beyaz bant */}
          <circle cx="100" cy="100" r="70" fill="none" stroke="#50B1D4" strokeWidth="44" />
          <circle cx="100" cy="100" r="70" fill="none" stroke="#fff" strokeWidth="44" strokeDasharray="34 76" strokeDashoffset="17" />
          <circle cx="100" cy="100" r="92" fill="none" stroke="#0E2035" strokeWidth="3" />
          <circle cx="100" cy="100" r="48" fill="none" stroke="#0E2035" strokeWidth="3" />
        </svg>
        <div className="sh-container sh-pt-support-inner">
          <h2 className="sh-pt-h2">
            {t.rich('weHereWhenGet', { br: () => <br /> })}
          </h2>
          <p className="sh-pt-text">
            {t('ourTeamHereAnything')}
          </p>
          <ul className="sh-pt-support-links">
            <li>
              <span className="sh-ed-contact-ico">
                <Headset size={22} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span>
                <small>{t('callCentre')}</small>
                <a href="tel:08504339070">0850 433 9070</a>
              </span>
            </li>
            <li>
              <span className="sh-ed-contact-ico">
                <MessageCircle size={22} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span>
                <small>{t('whatsappSupportLine')}</small>
                <a href="https://wa.me/908504339071">0850 433 9071</a>
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* ---------- sık sorulanlar ---------- */}
      <section className="sh-sect sh-sect--cream sh-pt-sect" id="sss">
        <div className="sh-container sh-ed-faq">
          <div>
            <h2 className="sh-pt-h2">{t('frequentlyAskedQuestions')}</h2>
            <p className="sh-pt-text">{t('whatPeopleWantKnow')}</p>
          </div>
          <FaqList items={faq(t)} />
        </div>
      </section>

      {/* ---------- kapanış: lacivert panel ---------- */}
      <section className="sh-sect sh-sect--white sh-pt-sect sh-pt-sect--end">
        <div className="sh-container">
          <div className="sh-pt-final">
            <svg className="sh-pt-sails" viewBox="0 0 320 300" aria-hidden="true">
              {/* iki yelken: ana yelken ve flok */}
              <path d="M150 10 L150 250 L20 250 Z" />
              <path d="M178 40 L300 250 L178 250 Z" />
              <path d="M10 270 H310" strokeWidth="18" strokeLinecap="round" />
            </svg>
            <h2 className="sh-pt-h2">{t('joinAhoyboatEcosystem')}</h2>
            <p>{t('openingAccountFreeCreate')}</p>
            <div className="sh-pt-final-ctas">
              <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-pt-btn-sky">
                {t('openFreeAccount')}
              </a>
              <a href={CAPTAIN_LOGIN_URL} className="sh-pt-final-login">
                {t('alreadyHaveAccountSign')}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

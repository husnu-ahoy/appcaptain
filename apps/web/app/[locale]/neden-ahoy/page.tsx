import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { ArrowRight, Headset, MessageCircle } from 'lucide-react'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import {
  CaptainsArt,
  CashbackArt,
  ClarityArt,
  CoastArt,
  ContactArt,
  LifebuoyIcon,
  SeaCareArt,
  SeasArt,
  SupportArt,
  TrustArt,
  ValuesPhone,
} from '@/components/pages/AboutArt'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'why' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { languages: languageAlternates('/neden-ahoy') },
  }
}

/**
 * /neden-ahoy (2026-12-20'de /hakkimizda ile yer değiştirdi): /hakkimizda ile aynı sade panel dili
 * (sh-pc- sınıfları), ana sayfa ölçüsünde yazılar (sh-pc--compact). Bölümler sırayla bir resimli, bir
 * yazılı: kıyı fotoğrafından beyaza eriyen açılış, sade ikili ızgarada değerler + canlı sitenin
 * ekranıyla eğik telefon, ufukta gulet olan "Neden varız?" paneli, gri şeritte metin + hareketli resimli rakamlar
 * (components/pages/AboutArt), iki büyük fotoğraflı kart, rota kartları ve en altta dalgalı gri
 * iletişim şeridi.
 */

/** Rakamlar: hareketli yuvarlak resim + kalın giriş. */
const facts = (t: Translate<'why'>) => [
  { art: SeaCareArt, lead: t('facts.respectSea.lead'), text: t('facts.respectSea.text') },
  { art: SeasArt, lead: t('facts.differentBoats.lead'), text: t('facts.differentBoats.text') },
  { art: CashbackArt, lead: t('facts.n10Cashback.lead'), text: t('facts.n10Cashback.text') },
  { art: SupportArt, lead: t('facts.n247Support.lead'), text: t('facts.n247Support.text') },
]

/** Değerler: rakamlardaki resimlerle aynı dilde dört çizim (12-21, sahibin isteği); kart yok, tek zemin. */
const values = (t: Translate<'why'>) => [
  { art: TrustArt, title: t('values.reviewedListings.title'), text: t('values.reviewedListings.text') },
  { art: ClarityArt, title: t('values.termsClearFromStart.title'), text: t('values.termsClearFromStart.text') },
  { art: CoastArt, title: t('values.boatsExperiences.title'), text: t('values.boatsExperiences.text') },
  { art: CaptainsArt, title: t('values.directContactCaptain.title'), text: t('values.directContactCaptain.text') },
]

/** Fotoğraflı rota kartları; kalanlar altta yazıyla. */
const ROUTE_CARDS = [
  { name: 'Göcek', region: 'Fethiye, Muğla', image: '/home/loc-gocek.webp' },
  { name: 'Bodrum', region: 'Muğla', image: '/home/hero-bodrum-koy.webp' },
  { name: 'Fethiye', region: 'Muğla', image: '/home/loc-fethiye.webp' },
  { name: 'Kaş', region: 'Antalya', image: '/home/loc-kas.webp' },
]
const ROUTES_MORE = ['Marmaris', 'Çeşme', 'Antalya']

const routeHref = (r: string) => `/tekne-kiralama?city=${encodeURIComponent(r)}`

export default async function NedenAhoyPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('why')
  return (
    <div className="sh-pc sh-pc--compact">
      {/* ---------- açılış: fotoğraf beyaza erir ---------- */}
      <section className="sh-pc-panel sh-pc-fade sh-pc-fade--hero" aria-labelledby="hk-title">
        <div className="sh-pc-fade-photo">
          {/* Fotoğraf: Pexels 13075516 (Marmaris'te yelken yarışı) — Pexels Lisansı. Önceki Ölüdeniz fotoğrafı 12-22'de ana sayfanın ilk kapağı oldu. */}
          <Image src="/pages/neden-marmaris-yelken.webp" alt={t('colourfulSailboatsAroundSmall')} fill priority sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-fade-body">
          <div className="sh-pc-head sh-pc-head--center">
            <h1 className="sh-pc-h1 sh-pc-h1--duo" id="hk-title">
              <span className="l1">{t('easyChoose')}</span> <span className="l2">{t('clearTerms')}</span>
            </h1>
            <p className="sh-pc-lede">{t('compareDifferentBoatsExperiences')}</p>
          </div>
        </div>
      </section>

      {/* ---------- değerler: sade ikili ızgara (ikon, başlık, metin) + eğik telefon ---------- */}
      <section className="sh-pc-panel sh-pc-vals" aria-labelledby="hk-values">
        <div className="sh-container sh-pc-vals-grid">
          <div className="sh-pc-vals-main">
            <p className="sh-pc-kicker">{t('whatDoWeDo')}</p>
            <h2 className="sh-pc-h2" id="hk-values">
              {t('fourReasonsChooseAhoyboat')}
            </h2>
            <p className="sh-pc-sub">{t('concreteDifferencesThatMake')}</p>
            <ul className="sh-pc-vgrid">
              {values(t).map(({ art: Art, title, text }) => (
                <li key={title}>
                  <Art />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="sh-pc-vals-side">
            <ValuesPhone />
          </div>
        </div>
      </section>

      {/* ---------- neden varız: ufukta gulet ---------- */}
      <section className="sh-pc-panel sh-pc-sea sh-pc-sea--story" aria-labelledby="hk-why">
        <div className="sh-pc-sea-photo">
          {/* Fotoğraf: Unsplash (TH2cSJMA4ik deniz + P-zqfT6y6dc gulet, kesilip birleştirildi) — Unsplash Lisansı */}
          <Image src="/pages/hakkimizda-gulet.webp" alt={t('woodenGuletSailingHorizon')} fill sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-sea-body">
          <p className="sh-pc-kicker">{t('bookingsCanTailor')}</p>
          <h2 className="sh-pc-h2" id="hk-why">
            {t('makePlan')}
          </h2>
          <p className="sh-pc-big">
            {t('chooseDateDurationNumber')}
          </p>
        </div>
      </section>

      {/* ---------- hikâyenin devamı + rakamlar: gri şerit, solda metin, sağda hareketli resimler ---------- */}
      <section className="sh-pc-panel sh-pc-facts" aria-label={t('paymentBenefitsHighlights')}>
        <div className="sh-container sh-pc-facts-grid">
          <div className="sh-pc-facts-story">
            <p>
              {t('sendingBookingRequestFree')}
            </p>
            <p>
              {t('alsoChooseBenefit4')}
            </p>
            <p className="sh-pc-facts-sign">{t('ahoyboatTeam')}</p>
          </div>
          <ul className="sh-pc-facts-list" aria-label={t('highlights')}>
            {facts(t).map(({ art: Art, lead, text }) => (
              <li key={lead}>
                <Art />
                <p>
                  <strong>{lead}</strong>: {text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- misafirler & kaptanlar: iki büyük fotoğraflı kart ---------- */}
      <section className="sh-pc-sect" aria-labelledby="hk-sides">
        <div className="sh-container">
          <div className="sh-pc-head">
            <h2 className="sh-pc-h2" id="hk-sides">
              {t('twoShoresSea')}
            </h2>
          </div>
          <div className="sh-pc-duo">
            <Link href="/tekne-kiralama" className="sh-pc-duo-card sh-pc-duo-card--photo">
              {/* Fotoğraf: Unsplash (JfPORQBpjIM) — Unsplash Lisansı */}
              <Image src="/pages/hakkimizda-misafir.webp" alt="" fill sizes="(max-width: 900px) 100vw, 640px" />
              <span className="sh-pc-duo-body">
                <span className="sh-pc-duo-label">{t('guests')}</span>
                <span className="sh-pc-duo-title">{t('findBoatThatSuits')}</span>
                <span className="sh-pc-duo-text">{t('compareAskCaptainSend')}</span>
                <span className="sh-btn sh-btn--white sh-pc-duo-cta">
                  {t('exploreBoats')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
              </span>
            </Link>
            <a href={CAPTAIN_APP_URL} className="sh-pc-duo-card sh-pc-duo-card--tint">
              {/* Fotoğraf: Unsplash (KVplfdO4UkM; arka plandaki küçük bayraklar kadraj/rötuşla çıkarıldı) — Unsplash Lisansı */}
              <Image src="/pages/hakkimizda-kaptan.webp" alt="" fill sizes="(max-width: 900px) 100vw, 640px" />
              <span className="sh-pc-duo-body">
                <span className="sh-pc-duo-label">{t('captains')}</span>
                <span className="sh-pc-duo-title">{t('listBoatRunWork')}</span>
                <span className="sh-pc-duo-text">{t('listingsCalendarRequestsMessages')}</span>
                <span className="sh-btn sh-btn--white sh-pc-duo-cta">
                  {t('goCaptainPanel')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* ---------- popüler rotalar ---------- */}
      <section className="sh-pc-sect sh-pc-sect--routes" aria-labelledby="hk-routes">
        <div className="sh-container">
          <div className="sh-pc-head sh-pc-head--center">
            <h2 className="sh-pc-h2" id="hk-routes">
              {t('whereWouldLikeStart')}
            </h2>
          </div>
          <ul className="sh-pc-routes">
            {ROUTE_CARDS.map(r => (
              <li key={r.name}>
                <Link href={routeHref(r.name)} className="sh-pc-route">
                  <Image src={r.image} alt="" fill sizes="(max-width: 640px) 70vw, (max-width: 1000px) 45vw, 300px" />
                  <span className="sh-pc-route-text">
                    <span className="sh-pc-route-name">{r.name}</span>
                    <span className="sh-pc-route-region">{r.region}</span>
                  </span>
                  <span className="sh-btn sh-btn--white sh-pc-route-cta">{t('seeBoats')}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="sh-pc-routes-more">
            <span>{t('also')}</span>
            {ROUTES_MORE.map(r => (
              <Link key={r} href={routeHref(r)}>
                {r}
              </Link>
            ))}
          </p>
          <div className="sh-center">
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              {t('seeAllBoats')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- iletişim: dalgalı gri şerit, solda alttan yükselen telefon çizimi ---------- */}
      <section className="sh-pc-call" id="iletisim" aria-labelledby="hk-contact">
        <div className="sh-container sh-pc-call-grid">
          <div className="sh-pc-call-art">
            <ContactArt />
          </div>
          <div className="sh-pc-call-copy">
            <LifebuoyIcon />
            <h2 className="sh-pc-h2" id="hk-contact">
              {t('getTouch')}
            </h2>
            <p className="sh-pc-sub">{t('ifThereAnythingWant')}</p>
            <div className="sh-pc-call-actions">
              <a href="tel:08504339070" className="sh-btn sh-btn--navy">
                <Headset size={18} strokeWidth={1.8} aria-hidden="true" />
                <span className="sh-pc-btn-note">{t('callCentre')}</span> 0850 433 9070
              </a>
              <a href="https://wa.me/908504339071" className="sh-btn sh-btn--white">
                <MessageCircle size={18} strokeWidth={1.8} aria-hidden="true" />
                <span className="sh-pc-btn-note">{t('whatsappSupportLine')}</span> 0850 433 9071
              </a>
            </div>
            <a href={CAPTAIN_APP_URL} className="sh-pc-call-captain">
              {t.rich('captainCreateListing', { b: c => <b>{c}</b> })} <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

    </div>
  )
}

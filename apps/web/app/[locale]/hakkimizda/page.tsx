import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { languageAlternates } from '@/i18n/seo'
import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { ArrowRight, BadgePercent, CalendarDays, MessageCircle, MessagesSquare, Phone, Plus, Sailboat, type LucideIcon } from 'lucide-react'
import AboutPhoneDemo from '@/components/pages/AboutPhoneDemo'
import {
  Anchor,
  ChatBubble,
  Compass,
  FileCheck,
  Lifebuoy,
  Smile,
  Sun,
  type AhoyIcon,
} from '@/components/icons/ahoyIcons'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'about' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { languages: languageAlternates('/hakkimizda') },
  }
}

/**
 * /hakkimizda (12-21, sahibin gönderdiği bir yat kiralama sitesinin "Hakkımızda" sayfası düzeninde; metinler,
 * renkler, ikonlar ve fotoğraflar bizim). Sıra: /neden-ahoy'daki gibi beyaza eriyen panoramik açılış (sh-pc-fade--hero),
 * dört adım (büyük numaralar; uydurma sayı yok), canlı sitenin gerçek ekranlarıyla "Bizi denedin mi?" telefonu, üç
 * fotoğraflık şerit, altı neden (ikon setinin açık mavi lekeli hâli), ana sayfadaki keşfet bandı düzeninde kaptanlar
 * bandı (sh-disc--trust), sık sorulanlar. Sınıflar sh-ab- (ahoy-about.css); açılış ve bant ortak sınıfları kullanır.
 */

const steps = (t: Translate<'about'>) => [
  { title: t('steps.weChangingPerceptions.title'), text: t('steps.weChangingPerceptions.text') },
  { title: t('steps.weAddingMoreChoice.title'), text: t('steps.weAddingMoreChoice.text') },
  { title: t('steps.weReducingUncertainty.title'), text: t('steps.weReducingUncertainty.text') },
  { title: t('steps.wePutGuestFirst.title'), text: t('steps.wePutGuestFirst.text') },
]

const proofs = (t: Translate<'about'>): { icon: AhoyIcon; title: string; text: string }[] => [
  { icon: ChatBubble, title: t('proofs.roomQuestions.title'), text: t('proofs.roomQuestions.text') },
  { icon: Lifebuoy, title: t('proofs.weDoNotLeave.title'), text: t('proofs.weDoNotLeave.text') },
]

const reasons = (t: Translate<'about'>): { icon: AhoyIcon; title: string; text: string }[] => [
  { icon: Smile, title: t('reasons.seaEveryone.title'), text: t('reasons.seaEveryone.text') },
  { icon: Lifebuoy, title: t('reasons.hospitalitySea.title'), text: t('reasons.hospitalitySea.text') },
  { icon: Compass, title: t('reasons.oneEcosystem.title'), text: t('reasons.oneEcosystem.text') },
  { icon: Sun, title: t('reasons.partEverydayLife.title'), text: t('reasons.partEverydayLife.text') },
  { icon: FileCheck, title: t('reasons.trustTransparency.title'), text: t('reasons.trustTransparency.text') },
  { icon: Anchor, title: t('reasons.respectSea.title'), text: t('reasons.respectSea.text') },
]

/** Kaptan Paneli'nde gerçekten olan işler (apps/captain: tekneler, takvim, rezervasyonlar, mesajlar, indirimler). */
const captainTools = (t: Translate<'about'>): { icon: LucideIcon; title: string; text: string }[] => [
  { icon: Sailboat, title: t('captainTools.createListing.title'), text: t('captainTools.createListing.text') },
  { icon: CalendarDays, title: t('captainTools.calendarPrice.title'), text: t('captainTools.calendarPrice.text') },
  { icon: MessagesSquare, title: t('captainTools.requestsMessages.title'), text: t('captainTools.requestsMessages.text') },
  { icon: BadgePercent, title: t('captainTools.discounts.title'), text: t('captainTools.discounts.text') },
]

const faq = (t: Translate<'about'>) => [
  {
    q: t('faq.whatAhoyboat.q'),
    a: t('faq.whatAhoyboat.a'),
  },
  {
    q: t('faq.whatDoesSeaHospitality.q'),
    a: t('faq.whatDoesSeaHospitality.a'),
  },
  {
    q: t('faq.howCaptainsBoatsVerified.q'),
    a: t('faq.howCaptainsBoatsVerified.a'),
  },
  {
    q: t('faq.whatCanIDo.q'),
    a: t('faq.whatCanIDo.a'),
  },
  {
    q: t('faq.doINeedKnow.q'),
    a: t('faq.doINeedKnow.a'),
  },
  {
    q: t('faq.iHaveBoatRun.q'),
    a: t('faq.iHaveBoatRun.a'),
  },
]

function Kicker({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 className="sh-ab-kicker" id={id}>
      {children}
    </h2>
  )
}

export default async function HakkimizdaPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('about')
  const half = Math.ceil(faq(t).length / 2)
  return (
    <div className="sh-ab sh-pc sh-pc--compact">
      {/* ---------- açılış: /neden-ahoy'daki gibi beyaza eriyen panoramik fotoğraf, ortada başlık ---------- */}
      <section className="sh-pc-panel sh-pc-fade sh-pc-fade--hero sh-ab-pano" aria-labelledby="ab-title">
        <div className="sh-pc-fade-photo">
          {/* Fotoğraf: Unsplash (p0yuGXaDu1Q) — Unsplash Lisansı; geniş kesim, 2800 px */}
          <Image src="/pages/hakkimizda/panorama.webp" alt={t('twoMastedGuletAnchor')} fill priority sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-fade-body">
          <div className="sh-pc-head sh-pc-head--center">
            <h1 className="sh-pc-h1 sh-pc-h1--duo" id="ab-title">
              <span className="l1">{t('bringing')}</span> <span className="l2">{t('closerSea')}</span>
            </h1>
            <p className="sh-pc-lede">
              {t('headingOutSeaStill')}
            </p>
          </div>
        </div>
      </section>

      {/* ---------- dört adım: büyük numaralar ---------- */}
      <section className="sh-ab-steps" id="amacimiz" aria-labelledby="ab-steps">
        <div className="sh-container">
          <h2 className="sh-ab-sr" id="ab-steps">
            {t('whatDoWeWant')}
          </h2>
          <ol className="sh-ab-steps-list">
            {steps(t).map((s, i) => (
              <li key={s.title}>
                <span className="sh-ab-num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <b>{s.title}</b>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- bizi denedin mi: açık mavi leke üstünde telefon ---------- */}
      <section className="sh-ab-try" aria-labelledby="ab-try">
        <div className="sh-container sh-ab-try-grid">
          <div className="sh-ab-try-art">
            <AboutPhoneDemo />
          </div>
          <div className="sh-ab-try-copy">
            <Kicker id="ab-try">{t('seaHospitalityHospitalitySea')}</Kicker>
            <p className="sh-ab-h2">{t('goodHostThinksAbout')}</p>
            <p className="sh-ab-sub">{t('weTryDoSame')}</p>
            <ul className="sh-ab-proofs">
              {proofs(t).map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={44} tone="blob" />
                  <span>
                    <b>{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
            <div className="sh-ab-ctas">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
                {t('searchBoats')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- fotoğraf şeridi ---------- */}
      <section className="sh-ab-strip" aria-label={t('momentsFromSea')}>
        <div className="sh-ab-strip-grid">
          <figure>
            {/* Fotoğraf: Crab Lens, Pexels (32844548; Boğaz, Arnavutköy açıkları) — Pexels Lisansı */}
            <Image src="/pages/hakkimizda/bogaz.webp" alt={t('motorboatSpeedingAlongBosphorus')} fill sizes="(max-width: 860px) 100vw, 34vw" />
          </figure>
          <figure>
            {/* Fotoğraf: Unsplash (h_YjxPtkRHA) — Unsplash Lisansı */}
            <Image src="/pages/hakkimizda/guverte.webp" alt={t('friendsSittingBowSailboat')} fill sizes="(max-width: 860px) 50vw, 34vw" />
          </figure>
          <figure>
            {/* Fotoğraf: Markos Mant, Unsplash (0nKRq0IknHw) — Unsplash Lisansı */}
            <Image
              src="/pages/hakkimizda/gun-batimi.webp"
              alt={t('deckSailboatSunsetGuests')}
              fill
              sizes="(max-width: 860px) 50vw, 34vw"
              style={{ objectPosition: '44% 50%' }}
            />
          </figure>
        </div>
      </section>

      {/* ---------- altı neden ---------- */}
      <section className="sh-ab-reasons" aria-labelledby="ab-reasons">
        <div className="sh-container">
          <Kicker id="ab-reasons">{t('whatDoWeBelieve')}</Kicker>
          <ul className="sh-ab-reasons-grid">
            {reasons(t).map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={52} tone="blob" />
                <span>
                  <b>{title}</b>
                  {text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- kaptanlar ve tekne sahipleri: ana sayfadaki keşfet bandı düzeninde (fotoğraf, ortada başlık,
          altta buzlu şeritte dört madde) ---------- */}
      <section className="sh-ab-cap" aria-labelledby="ab-captains">
        <div className="sh-container">
          <div className="sh-disc sh-disc--trust">
            {/* Fotoğraf: Yücel Özel, Pexels (7849160; Bodrum Marina ve kale) — Pexels Lisansı */}
            <Image src="/pages/hakkimizda/kaptanlar.webp" alt="" fill sizes="(max-width: 860px) 100vw, 1280px" />
            <div className="sh-disc-body">
              <h2 className="sh-disc-title" id="ab-captains">
                {t.rich('weHostsTogether', { br: () => <br /> })}
              </h2>
              <p className="sh-disc-desc">
                {t('captainsBoatOwnersExperience')}
              </p>
              <div className="sh-disc-ctas">
                <Link href="/partner" className="sh-btn sh-btn--white">
                  {t('listBoat')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </Link>
                <a href={CAPTAIN_APP_URL} className="sh-btn sh-btn--glass">
                  {t('captainPanel')}
                </a>
              </div>
            </div>
            <ul className="sh-disc-trust">
              {captainTools(t).map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- sık sorulanlar: iki sütun, +/− ---------- */}
      <section className="sh-ab-faq" aria-labelledby="ab-faq">
        <div className="sh-container">
          <Kicker id="ab-faq">{t('frequentlyAskedQuestions')}</Kicker>
          <div className="sh-ab-faq-grid">
            {[faq(t).slice(0, half), faq(t).slice(half)].map((col, c) => (
              <div className="sh-ab-faq-col" key={c}>
                {col.map(it => (
                  <details key={it.q} className="sh-ab-faq-item">
                    <summary>
                      <span>{it.q}</span>
                      <Plus size={20} strokeWidth={1.7} aria-hidden="true" />
                    </summary>
                    <p>{it.a}</p>
                  </details>
                ))}
              </div>
            ))}
          </div>
          <div className="sh-ab-help">
            <span>{t('doHaveAnotherQuestion')}</span>
            <a href="https://wa.me/908504339071" className="sh-btn sh-btn--white">
              <MessageCircle size={18} strokeWidth={1.7} aria-hidden="true" /> {t('writeWhatsapp')}
            </a>
            <a href="tel:08504339070" className="sh-btn sh-btn--white">
              <Phone size={18} strokeWidth={1.7} aria-hidden="true" /> 0850 433 9070
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}

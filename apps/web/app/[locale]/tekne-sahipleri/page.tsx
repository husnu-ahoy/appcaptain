import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { ArrowRight } from 'lucide-react'
import { CalendarDays, ChatBubble, CircleCheck, Compass, MeetingPin, Tag } from '@/components/icons/ahoyIcons'
import ListingFaq from '@/components/listing/ListingFaq'
import { placeName } from '@/i18n/text'
import PartnerHow from '@/components/partner/PartnerHow'
import { WaveEdge } from '@/components/partner/PartnerArt'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { CAPTAIN_LOGIN_URL, CAPTAIN_SIGNUP_URL } from '@/lib/siteLinks'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'owners' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/tekne-sahipleri', locale), languages: languageAlternates('/tekne-sahipleri') },
  }
}

/**
 * /tekne-sahipleri (12-23): tekne sahipleri için tanıtım sayfası; fotoğraflı hero, altta 3B tekneler ve kendi çizimlerimiz. Yalnız Kaptan
 * Paneli'nde gerçekten olan özellikler anlatılır; sayı, puan ve tekne sahibi yorumu yok (gerçekleri olunca eklenir).
 * Örnek profillerin listesi /tekne-sahipleri/profiller'e taşındı. Kurallar ahoy-partners.css'te (sh-to-).
 */
const reasons = (t: Translate<'owners'>) => [
  { icon: MeetingPin, title: t('reasons.showUpRightSearch.title'), text: t('reasons.showUpRightSearch.text') },
  { icon: Tag, title: t('reasons.setPrice.title'), text: t('reasons.setPrice.text') },
  { icon: CircleCheck, title: t('reasons.haveFinalSay.title'), text: t('reasons.haveFinalSay.text') },
  { icon: CalendarDays, title: t('reasons.keepCalendarUpDate.title'), text: t('reasons.keepCalendarUpDate.text') },
  { icon: ChatBubble, title: t('reasons.talkGuests.title'), text: t('reasons.talkGuests.text') },
  { icon: Compass, title: t('reasons.addExperiencesToo.title'), text: t('reasons.addExperiencesToo.text') },
]

/** Görseller kendi 3B modellerimizin çıktısı: hepsi 600×756, tekne alta yaslı; direkler karttan taşar. */
const boats = (t: Translate<'owners'>) => [
  { art: 'gulet', name: t('boats.gulet.name') },
  { art: 'yelkenli', name: t('boats.sailboat.name') },
  { art: 'katamaran', name: t('boats.catamaran.name') },
  { art: 'motoryat', name: t('boats.motorYacht.name') },
  { art: 'gezi', name: t('boats.tourBoat.name'), note: 'İstanbul' },
  { art: 'bot', name: t('boats.rib.name') },
]

const steps = (t: Translate<'owners'>) => [
  { title: t('steps.openAccount.title'), text: t('steps.openAccount.text') },
  { title: t('steps.presentBoat.title'), text: t('steps.presentBoat.text') },
  { title: t('steps.uploadDocuments.title'), text: t('steps.uploadDocuments.text') },
  { title: t('steps.welcomeGuests.title'), text: t('steps.welcomeGuests.text') },
]

const faq = (t: Translate<'owners'>) => [
  { q: t('faq.doesCostAnythingOpen.q'), a: t('faq.doesCostAnythingOpen.a') },
  { q: t('faq.whenDoesMyListing.q'), a: t('faq.whenDoesMyListing.a') },
  { q: t('faq.whichDocumentsDoI.q'), a: t('faq.whichDocumentsDoI.a') },
  { q: t('faq.canIDeclineRequest.q'), a: t('faq.canIDeclineRequest.a') },
  { q: t('faq.whoDecidesCancellationPolicy.q'), a: t('faq.whoDecidesCancellationPolicy.a') },
  { q: t('faq.canIAddMore.q'), a: t('faq.canIAddMore.a') },
]

export default async function BoatOwnersPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('owners')
  return (
    <div className="sh-home sh-to">
      <section className="sh-to-hero" aria-labelledby="to-title">
        <div className="sh-to-photo">
          {/* Fotoğraf: Daniel Xavier, Pexels (1121797) — Pexels Lisansı */}
          <Image src="/pages/ortaklar/kaptan-dumen.webp" alt="" fill priority sizes="(max-width: 860px) 170vw, 122vw" />
        </div>
        <div className="sh-container">
          <h1 className="sh-to-title" id="to-title">
            {t.rich('boatReadyGuestsNext', { b: c => <b>{c}</b> })}
          </h1>
          <p className="sh-to-lede">{t('listBoatAhoyboatManage')}</p>
          <div className="sh-to-ctas">
            <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--white">
              {t('addBoat')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <a href="#nasil" className="sh-to-more">
              {t('howDoesWork')}
            </a>
          </div>
          <p className="sh-to-login">
            {t.rich('alreadyHaveAccountSign', { a: c => <a href={CAPTAIN_LOGIN_URL}>{c}</a> })}
          </p>
        </div>
        <WaveEdge />
      </section>

      <section className="sh-sect sh-sect--white" aria-label={t('ahoyboatBoatOwners')}>
        <div className="sh-container sh-to-why">
          <h2 className="sh-to-h2">
            {t.rich('knowSeaLetUs', { b: c => <b>{c}</b> })}
          </h2>
          <ul>
            {reasons(t).map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={36} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="sh-to-types">
          <div className="sh-container">
            <h2 className="sh-to-h2 sh-to-h2--mid">
              {t.rich('whichBoatsCanList', { b: c => <b>{c}</b> })}
            </h2>
            <ul>
              {boats(t).map(b => (
                <li key={b.art}>
                  <Image src={`/pages/ortaklar/tekneler/${b.art}.webp`} alt="" width={600} height={756} sizes="(max-width: 700px) 44vw, 210px" className="sh-to-boat-art" />
                  <b>{b.name}</b>
                  {b.note && <small>{placeName(b.note, locale)}</small>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="sh-container sh-to-panel">
          <div>
            <h2 className="sh-to-h2">{t('manageBookings.title')}</h2>
            <p className="sh-sub">{t('manageBookings.text')}</p>
            <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--navy">
              {t('openFreeAccount')}
            </a>
          </div>
          <figure>
            <div className="sh-to-screens">
              {/* Kaptan Paneli'nin gerçek telefon ekranları, örnek bilgilerle */}
              {(['talep', 'takvim'] as const).map(k => (
                <div key={k} className="sh-to-phone">
                  <Image src={`/pages/ortaklar/panel-${k}.webp`} alt={t(`manageBookings.${k}Alt`)} width={780} height={1540} sizes="270px" />
                </div>
              ))}
            </div>
            <figcaption>{t('captainPanelSampleView')}</figcaption>
          </figure>
        </div>

        {/* Fotoğraf: Göcek marina (public/partner, /partner sayfasıyla ortak) */}
        <PartnerHow id="nasil" title={t('stepsTitle')} steps={steps(t)} photo="/partner/gocek-marina.webp" />

        <div className="sh-container">
          <div className="sh-to-help">
            <DolphinMascot mood="help" arch={false} className="sh-to-help-dolphin" />
            <div>
              <h2 className="sh-to-h2">{t('weHereWhenGet')}</h2>
              <p className="sh-sub">{t('askAnythingUnsureAbout')}</p>
            </div>
            <div className="sh-to-help-act">
              <Link href="/iletisim" className="sh-btn sh-btn--navy">
                {t('writeUs')}
              </Link>
              <Link href="/yardim-merkezi" className="sh-btn sh-btn--white">
                {t('helpCentre')}
              </Link>
            </div>
          </div>
        </div>

        <div className="sh-container sh-to-faq">
          <ListingFaq items={faq(t)} />
        </div>

        <div className="sh-container sh-to-end">
          <div className="sh-deal">
            <div className="sh-deal-text">
              <h2 className="sh-deal-title">{t('introduceBoatAhoyboat')}</h2>
              <p className="sh-deal-sub">{t('openingAccountFreeStart')}</p>
            </div>
            <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--white">
              {t('addBoat')}
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}

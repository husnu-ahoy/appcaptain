import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import { useLocale } from 'next-intl'
import Link from '@/i18n/Link'
import { placeName } from '@/i18n/text'
import type { ReactNode } from 'react'
import PageMessages from '@/i18n/PageMessages'
import AppNotifyForm from '@/components/home/AppNotifyForm'
import { ArrowRight, CalendarDays, Compass, Gift, Heart, Home, MapPin, MessageCircle, Search, ShieldCheck, UserRound, Zap } from 'lucide-react'

/**
 * /uygulama — ana sayfadaki uygulama kartının QR kodu buraya açılır.
 * Uygulama henüz mağazalarda değil: rozetler "çok yakında" önizlemesidir, hiçbir mağaza bağlantısı yoktur.
 * Telefon ekranları HTML/CSS ile çizilir (sitenin fotoğraflarıyla). Hero'nun altında "haber ver" e-posta kutusu.
 */
export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'appPage' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { languages: languageAlternates('/uygulama') },
  }
}

function AppleGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
      <path d="M16.37 12.62c-.02-2.13 1.74-3.15 1.82-3.2-.99-1.45-2.54-1.65-3.09-1.67-1.31-.13-2.57.78-3.23.78-.67 0-1.69-.76-2.78-.74-1.43.02-2.75.83-3.49 2.11-1.49 2.58-.38 6.4 1.07 8.5.71 1.02 1.55 2.17 2.66 2.13 1.07-.04 1.47-.69 2.76-.69 1.28 0 1.65.69 2.77.67 1.15-.02 1.88-1.04 2.58-2.07.81-1.18 1.15-2.33 1.16-2.39-.03-.01-2.22-.85-2.24-3.37zM14.26 6.36c.59-.72.99-1.71.88-2.71-.85.03-1.88.57-2.49 1.28-.55.63-1.03 1.65-.9 2.62.95.07 1.92-.48 2.51-1.19z" />
    </svg>
  )
}

function PlayGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M4.2 2.6 13.5 12l-9.3 9.4c-.3-.2-.5-.6-.5-1.1V3.7c0-.5.2-.9.5-1.1z" fill="#34A853" />
      <path d="m16.6 8.9-3.1 3.1-9.3-9.4c.3-.2.8-.2 1.2 0l11.2 6.3z" fill="#FBBC04" />
      <path d="m16.6 15.1-11.2 6.3c-.4.2-.9.2-1.2 0l9.3-9.4 3.1 3.1z" fill="#EA4335" />
      <path d="M20.3 13.2 16.6 15.1 13.5 12l3.1-3.1 3.7 1.9c.9.5.9 1.9 0 2.4z" fill="#4285F4" />
    </svg>
  )
}

/** Mağaza rozeti: uygulama yayında değil, bu yüzden bağlantı değil. */
function StoreBadge({ store }: { store: 'ios' | 'android' }) {
  const t = useTranslations('appPage')
  return (
    <span className="sh-ap-badge">
      {store === 'ios' ? <AppleGlyph /> : <PlayGlyph />}
      <span>
        <small>{t('comingSoon')}</small>
        <b>{store === 'ios' ? 'App Store' : 'Google Play'}</b>
      </span>
    </span>
  )
}

/** Telefon çerçevesi: durum çubuğu ve dinamik ada ile. */
function Phone({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`sh-ap-phone ${className}`} aria-hidden="true">
      <div className="sh-ap-screen">
        <div className="sh-ap-status">
          <span>9:41</span>
          <i className="sh-ap-island" />
          <span className="sh-ap-signal">
            <i />
            <i />
            <i />
            <b />
          </span>
        </div>
        {children}
      </div>
    </div>
  )
}

function TabBar({ active }: { active: number }) {
  const items = [Home, Compass, Heart, MessageCircle, UserRound]
  return (
    <div className="sh-ap-s-tabbar">
      {items.map((Icon, i) => (
        <Icon key={i} size={19} strokeWidth={i === active ? 2.4 : 1.8} className={i === active ? 'is-on' : undefined} />
      ))}
    </div>
  )
}

/** Uygulama ana ekranı: sitenin hero'su ve aramasıyla aynı dil. */
function HomeScreen() {
  const t = useTranslations('appPage')
  return (
    <>
      <div className="sh-ap-s-hero">
        <Image src="/home/hero-bodrum-koy.webp" alt="" fill sizes="300px" />
        <p>
          {t.rich('todayMakeSeaPlan', { b: c => <b>{c}</b> })}
        </p>
      </div>
      <div className="sh-ap-s-search">
        <div className="sh-ap-s-tabs">
          <span className="is-on">{t('boats')}</span>
          <span>{t('experiences')}</span>
        </div>
        <div className="sh-ap-s-card">
        <div className="sh-ap-s-field">
          <MapPin size={15} fill="currentColor" stroke="#fff" strokeWidth={1.6} />
          <span>
            <small>{t('place')}</small>{placeName('İstanbul', useLocale())}
          </span>
        </div>
        <div className="sh-ap-s-field">
          <CalendarDays size={15} strokeWidth={1.9} />
          <span>
            <small>{t('date')}</small>{t('chooseDay')}
          </span>
        </div>
        <div className="sh-ap-s-go">
          <Search size={14} strokeWidth={2.4} /> {t('searchBoats')}
        </div>
        </div>
      </div>
      <p className="sh-ap-s-h">{t('boatOptions')}</p>
      <div className="sh-ap-s-cards">
        <span>
          <Image src="/home/boat-motoryat.webp" alt="" fill sizes="140px" />
          <b>{t('motorYacht')}</b>
        </span>
        <span>
          <Image src="/home/boat-gulet.webp" alt="" fill sizes="140px" />
          <b>{t('gulet')}</b>
        </span>
      </div>
      <TabBar active={0} />
    </>
  )
}

/** Tekne sayfası: fotoğraf, özellikler, tarih/misafir ve rezervasyon düğmesi. */
function BoatScreen() {
  const t = useTranslations('appPage')
  return (
    <>
      <div className="sh-ap-s-photo">
        <Image src="/home/hero-istanbul-bogaz.webp" alt="" fill sizes="300px" />
        <span className="sh-ap-s-heart">
          <Heart size={14} strokeWidth={2.2} />
        </span>
        <span className="sh-ap-s-dots">
          <i className="is-on" />
          <i />
          <i />
        </span>
      </div>
      <div className="sh-ap-s-body">
        <p className="sh-ap-s-kicker">{t('motorYachtIstanbul')}</p>
        <p className="sh-ap-s-title">{t('privateBoatCaptainBosphorus')}</p>
        <div className="sh-ap-s-chips">
          <span>
            <ShieldCheck size={12} strokeWidth={2.2} /> {t('captain')}
          </span>
          <span>
            <Zap size={12} strokeWidth={2.2} /> {t('instantApproval')}
          </span>
        </div>
        <div className="sh-ap-s-ticket">
          <span>
            <small>{t('date')}</small>{t('saturday')}
          </span>
          <span>
            <small>{t('guests')}</small>{t('n6People')}
          </span>
        </div>
        <p className="sh-ap-s-cash">
          <Gift size={13} strokeWidth={2} /> {t('up10Cashback')}
        </p>
        <div className="sh-ap-s-book">{t('bookNow')}</div>
      </div>
    </>
  )
}

export default async function AppComingSoonPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('appPage')
  return (
    <div className="sh-home sh-ap">
      <section className="sh-ap-hero" aria-labelledby="ap-title">
        <div className="sh-container sh-ap-hero-grid">
          <div className="sh-ap-copy">
            <p className="sh-ap-chip">
              <i aria-hidden="true" /> {t('comingSoon')}
            </p>
            <h1 id="ap-title" className="sh-ap-title">
              {t.rich('seaEcosystemComingPocket', { span: c => <span>{c}</span> })}
            </h1>
            <p className="sh-ap-lede">
              {t('ahoyboatAppItsWay')}
            </p>
            <div className="sh-ap-badges">
              <StoreBadge store="ios" />
              <StoreBadge store="android" />
            </div>
            <p className="sh-ap-note">
              {t.rich('untilAppArrivesFind', { link: c => <Link href="/tekne-kiralama">{c}<ArrowRight size={16} strokeWidth={2} aria-hidden="true" /> </Link> })}
            </p>
          </div>

          <div className="sh-ap-phones">
            <Phone className="sh-ap-phone--back">
              <BoatScreen />
            </Phone>
            <Phone className="sh-ap-phone--front">
              <HomeScreen />
            </Phone>
          </div>
        </div>
      </section>

      <PageMessages locale={locale} names={['appPage']}>
        <AppNotifyForm />
      </PageMessages>

      <section className="sh-ap-cta" aria-label={t('continueWeb')}>
        <div className="sh-container">
          <div className="sh-ap-cta-box">
            <div>
              <p className="sh-ap-cta-title">{t('noNeedWait')}</p>
              <p className="sh-ap-cta-text">{t('boatsExperiencesAlreadyOur')}</p>
            </div>
            <div className="sh-ap-cta-btns">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
                {t('exploreBoats')}
              </Link>
              <Link href="/deneyimler" className="sh-btn sh-ap-btn-ghost">
                {t('browseExperiences')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

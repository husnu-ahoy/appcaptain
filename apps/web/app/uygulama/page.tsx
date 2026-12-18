import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import AppNotifyForm from '@/components/home/AppNotifyForm'
import {
  ArrowRight,
  CalendarDays,
  Compass,
  Gift,
  Heart,
  Home,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Ticket,
  UserRound,
  Zap,
} from 'lucide-react'

/**
 * /uygulama — ana sayfadaki uygulama kartının QR kodu buraya açılır.
 * Uygulama henüz mağazalarda değil: rozetler ve mağaza sayfaları "çok yakında" önizlemesidir,
 * hiçbir mağaza bağlantısı yoktur. Telefon ekranları HTML/CSS ile çizilir (sitenin fotoğraflarıyla).
 */
export const metadata: Metadata = {
  title: 'Ahoy uygulaması — Çok yakında',
  description:
    'Ahoy Boat mobil uygulaması iPhone ve Android için hazırlanıyor: tekne kirala, deneyim rezerve et, kaptanınla mesajlaş ve cashback bakiyeni cebinden takip et.',
}

const FEATURES = [
  { icon: Zap, title: 'Birkaç dokunuşta rezervasyon', text: 'Yerini ve gününü seç, tekneni ya da deneyimini telefonundan ayırt.' },
  { icon: MessageCircle, title: 'Kaptanınla mesajlaş', text: 'Rota, saat ve ekstraları kaptanınla doğrudan konuş; yanıtlar bildirim olarak gelsin.' },
  { icon: Ticket, title: 'Biletin cebinde', text: 'Onaylanan rezervasyonların, tarih ve buluşma noktası tek ekranda.' },
  { icon: Gift, title: 'Cashback bakiyen', text: 'Kazandığın cashback’i gör, bir sonraki rotanda tek dokunuşla kullan.' },
]

const SHOTS = [
  { img: '/home/promo-tekne-koy.webp', caption: 'Tekneni kirala, koyunu sen seç', pill: 'Tekne ara' },
  { img: '/home/promo-deneyim-kelebekler.webp', caption: 'Denizde unutulmaz deneyimler', pill: 'Deneyimleri gör' },
  { img: '/home/hero-istanbul-bogaz.webp', caption: 'Kaptanınla anında mesajlaş', pill: 'Mesaj gönder' },
]

/** Sitenin ikonuyla aynı (app/icon.svg): lacivert kare, "a" ve dalga. */
function AppIcon({ size }: { size: number }) {
  return (
    <svg className="sh-ap-icon" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#183D85" />
      <text x="31" y="41" textAnchor="middle" fontFamily="Manrope, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif" fontSize="40" fontWeight="800" letterSpacing="-2" fill="#fff">
        a
      </text>
      <path d="M15 50c4-3 8-3 12 0s8 3 12 0 8-3 12 0" fill="none" stroke="#7CCBEA" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  )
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
  return (
    <span className="sh-ap-badge">
      {store === 'ios' ? <AppleGlyph /> : <PlayGlyph />}
      <span>
        <small>Çok yakında</small>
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
  return (
    <>
      <div className="sh-ap-s-hero">
        <Image src="/home/hero-bodrum-koy.webp" alt="" fill sizes="300px" />
        <p>
          Mavi koylara
          <b>bugün demir at.</b>
        </p>
      </div>
      <div className="sh-ap-s-search">
        <div className="sh-ap-s-tabs">
          <span className="is-on">Tekneler</span>
          <span>Deneyimler</span>
        </div>
        <div className="sh-ap-s-card">
        <div className="sh-ap-s-field">
          <MapPin size={15} fill="currentColor" stroke="#fff" strokeWidth={1.6} />
          <span>
            <small>Yer</small>İstanbul
          </span>
        </div>
        <div className="sh-ap-s-field">
          <CalendarDays size={15} strokeWidth={1.9} />
          <span>
            <small>Tarih</small>Gün seç
          </span>
        </div>
        <div className="sh-ap-s-go">
          <Search size={14} strokeWidth={2.4} /> Tekne ara
        </div>
        </div>
      </div>
      <p className="sh-ap-s-h">Tekne seçenekleri</p>
      <div className="sh-ap-s-cards">
        <span>
          <Image src="/home/boat-motoryat.webp" alt="" fill sizes="140px" />
          <b>Motoryat</b>
        </span>
        <span>
          <Image src="/home/boat-gulet.webp" alt="" fill sizes="140px" />
          <b>Gulet</b>
        </span>
      </div>
      <TabBar active={0} />
    </>
  )
}

/** Tekne sayfası: fotoğraf, özellikler, tarih/misafir ve rezervasyon düğmesi. */
function BoatScreen() {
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
        <p className="sh-ap-s-kicker">Motoryat · İstanbul</p>
        <p className="sh-ap-s-title">Boğaz’da kaptanlı özel tekne</p>
        <div className="sh-ap-s-chips">
          <span>
            <ShieldCheck size={12} strokeWidth={2.2} /> Kaptanlı
          </span>
          <span>
            <Zap size={12} strokeWidth={2.2} /> Anında onay
          </span>
        </div>
        <div className="sh-ap-s-ticket">
          <span>
            <small>Tarih</small>Cumartesi
          </span>
          <span>
            <small>Misafir</small>6 kişi
          </span>
        </div>
        <p className="sh-ap-s-cash">
          <Gift size={13} strokeWidth={2} /> %15’e varan cashback
        </p>
        <div className="sh-ap-s-book">Rezervasyon yap</div>
      </div>
    </>
  )
}

function StoreMock({ store }: { store: 'ios' | 'android' }) {
  const ios = store === 'ios'
  return (
    <article className={`sh-ap-store sh-ap-store--${store}`} aria-label={`${ios ? 'App Store' : 'Google Play'} sayfası önizlemesi`}>
      <p className="sh-ap-store-top">
        {ios ? <AppleGlyph /> : <PlayGlyph />}
        {ios ? 'App Store' : 'Google Play'}
        <em>Önizleme</em>
      </p>
      <div className="sh-ap-store-app">
        <AppIcon size={ios ? 92 : 84} />
        <div>
          <b>Ahoy Boat</b>
          <span>{ios ? 'Tekne kiralama ve deniz deneyimleri' : 'Ahoy · Seyahat ve Yerel'}</span>
          <span className="sh-ap-store-btn">Çok yakında</span>
        </div>
      </div>
      <dl className="sh-ap-store-meta">
        <div>
          <dt>Kategori</dt>
          <dd>Seyahat</dd>
        </div>
        <div>
          <dt>Dil</dt>
          <dd>Türkçe</dd>
        </div>
        <div>
          <dt>Cihaz</dt>
          <dd>{ios ? 'iPhone' : 'Android'}</dd>
        </div>
      </dl>
      <div className="sh-ap-shots">
        {SHOTS.map(s => (
          <figure key={s.caption} className="sh-ap-shot">
            <figcaption>{s.caption}</figcaption>
            <span className="sh-ap-shot-img">
              <Image src={s.img} alt="" fill sizes="(max-width: 860px) 30vw, 160px" />
              <i>{s.pill}</i>
            </span>
          </figure>
        ))}
      </div>
    </article>
  )
}

export default function AppComingSoonPage() {
  return (
    <div className="sh-home sh-ap">
      <section className="sh-ap-hero" aria-labelledby="ap-title">
        <div className="sh-container sh-ap-hero-grid">
          <div className="sh-ap-copy">
            <p className="sh-ap-chip">
              <i aria-hidden="true" /> Çok yakında
            </p>
            <h1 id="ap-title" className="sh-ap-title">
              Denizdeki her şey
              <span>tek uygulamada.</span>
            </h1>
            <p className="sh-ap-lede">
              Ahoy uygulaması iPhone ve Android için hazırlanıyor. Tekne kirala, deneyim rezerve et, kaptanınla mesajlaş ve cashback
              bakiyeni cebinden takip et.
            </p>
            <div className="sh-ap-badges">
              <StoreBadge store="ios" />
              <StoreBadge store="android" />
            </div>
            <p className="sh-ap-note">
              Uygulama gelene kadar her şey web’de:{' '}
              <Link href="/tekne-kiralama">
                Tekneleri keşfet <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Link>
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

      <section className="sh-ap-stores" aria-labelledby="ap-stores-title">
        <div className="sh-container">
          <div className="sh-ap-head">
            <h2 id="ap-stores-title" className="sh-h2">
              Mağazalarda böyle görünecek
            </h2>
            <p className="sh-sub">App Store ve Google Play sayfalarımız hazırlanıyor. Yayına girdiğinde bu sayfadan doğrudan indirebileceksin.</p>
          </div>
          <div className="sh-ap-store-grid">
            <StoreMock store="ios" />
            <StoreMock store="android" />
          </div>
        </div>
      </section>

      <section className="sh-ap-features" aria-labelledby="ap-feat-title">
        <div className="sh-container">
          <div className="sh-ap-head">
            <h2 id="ap-feat-title" className="sh-h2">
              Uygulamada seni neler bekliyor?
            </h2>
          </div>
          <ul className="sh-ap-feat-grid">
            {FEATURES.map(f => (
              <li key={f.title}>
                <span className="sh-ap-feat-ico">
                  <f.icon size={22} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <b>{f.title}</b>
                <p>{f.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <AppNotifyForm />

      <section className="sh-ap-cta" aria-label="Web’den devam et">
        <div className="sh-container">
          <div className="sh-ap-cta-box">
            <div>
              <p className="sh-ap-cta-title">Beklemene gerek yok.</p>
              <p className="sh-ap-cta-text">Teknelerin ve deneyimlerin hepsi şimdiden web’de; rezervasyonunu bugün yapabilirsin.</p>
            </div>
            <div className="sh-ap-cta-btns">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
                Tekneleri keşfet
              </Link>
              <Link href="/deneyimler" className="sh-btn sh-ap-btn-ghost">
                Deneyimlere göz at
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

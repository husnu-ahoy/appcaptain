import Image from 'next/image'
import Link from '@/i18n/Link'
import { getTranslations } from 'next-intl/server'
import LanguageSwitcher from '@/components/language/LanguageSwitcher'
import { SHOW_LANGUAGE_SWITCHER, type Locale } from '@/i18n/config'
import { Globe, Headset } from 'lucide-react'
import { Logo } from '@/components/home/Logo'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'

const TOP_LINKS = [
  { label: 'locations', href: '/lokasyonlar' },
  { label: 'rent', href: '/tekne-kiralama' },
  { label: 'experiences', href: '/deneyimler' },
  { label: 'captainPanel', href: CAPTAIN_APP_URL },
] as const

/** label/title: dil dosyasındaki `footer` anahtarı. Her sayfa alt bilgide bir kez geçer: yeni bağlantı eklemeden önce TOP_LINKS'e ve en alttaki satıra da bak. */
const COLUMNS = [
  {
    title: null,
    links: [
      { label: 'about', href: '/hakkimizda' },
      { label: 'why', href: '/neden-ahoy' },
      { label: 'careers', href: '/kariyer' },
      { label: 'press', href: '#' },
      { label: 'contact', href: '/iletisim' },
    ],
  },
  {
    title: 'together',
    links: [
      { label: 'boatOwners', href: '/tekne-sahipleri' },
      { label: 'affiliate', href: '/tanitim-ortagi' },
      { label: 'invite', href: '/davet' },
      { label: 'cashback', href: '/cashback' },
    ],
  },
  {
    title: 'community',
    links: [
      { label: 'seaGuide', href: '/blog' },
      { label: 'routeMap', href: '/rotalar' },
      { label: 'forum', href: '/forum' },
      { label: 'reviews', href: '#' },
    ],
  },
  {
    title: 'support',
    links: [
      { label: 'helpCentre', href: '/yardim-merkezi' },
      { label: 'safety', href: '/yardim-merkezi/guvenlik' },
      { label: 'cancellation', href: '/yardim-merkezi/iptal-politikasi' },
    ],
  },
] as const

/* Sosyal medya simgeleri çizgi SVG: eski PNG'ler açık renkliydi ve krem zeminde görünmüyordu. */
const SOCIAL: { label: string; icon: React.ReactNode }[] = [
  {
    label: 'Facebook',
    icon: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  },
  {
    label: 'Instagram',
    icon: (
      <>
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </>
    ),
  },
  { label: 'X', icon: <path d="M4 4l16 16M20 4 4 20" /> },
  {
    label: 'LinkedIn',
    icon: (
      <>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </>
    ),
  },
  {
    label: 'YouTube',
    icon: (
      <>
        <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
        <path d="m10 15 5-3-5-3z" />
      </>
    ),
  },
]

function WhatsAppIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2Zm5.8 14.03c-.24.68-1.42 1.3-1.95 1.35-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.92-4.66-4.1-.13-.18-1.1-1.47-1.1-2.8 0-1.33.7-1.99.95-2.26.25-.27.54-.34.72-.34h.52c.17 0 .39-.06.61.47.24.56.79 1.92.86 2.06.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.89 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.23.61-.14.25.09 1.58.75 1.85.88.27.14.45.2.52.32.07.11.07.66-.17 1.33Z" />
    </svg>
  )
}

export default async function Footer({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'footer' })
  const common = await getTranslations({ locale, namespace: 'common' })
  return (
    <footer className="sh-footer" role="contentinfo">
      <div className="sh-container">
        <div className="sh-ft-top">
          <div className="sh-ft-top-left">
            <Link href="/" aria-label={common('homeLabel')}>
              <Logo />
            </Link>
            <nav className="sh-ft-nav" aria-label={t('navLabel')}>
              {TOP_LINKS.map(l => (
                <Link key={l.label} href={l.href}>{t(l.label)}</Link>
              ))}
            </nav>
          </div>
          <div className="sh-ft-social">
            {SOCIAL.map(s => (
              <a key={s.label} href="#" aria-label={s.label}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {s.icon}
                </svg>
              </a>
            ))}
          </div>
        </div>

        <div className="sh-ft-cols">
          {COLUMNS.map(col => (
            <div key={col.title ?? 'brand'}>
              <h4>{col.title ? t(col.title) : 'AhoyBoat'}</h4>
              <ul>
                {col.links.map(l => (
                  <li key={l.label}>
                    <Link href={l.href}>{t(l.label)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="sh-ft-contact">
          <div className="sh-ft-phones">
            <div className="sh-ft-phone">
              <span className="sh-ft-phone-ico"><Headset size={22} strokeWidth={1.8} aria-hidden="true" /></span>
              <div>
                <small>{t('callCentre')}</small>
                <a href="tel:08504339070">0850 433 9070</a>
              </div>
            </div>
            <div className="sh-ft-phone">
              <span className="sh-ft-phone-ico"><WhatsAppIcon /></span>
              <div>
                <small>{t('whatsappLine')}</small>
                <a href="https://wa.me/908504339071">0850 433 9071</a>
              </div>
            </div>
          </div>
          <div className="sh-ft-pay">
            <Image src="/home/pay-visa.png" alt="Visa" width={77} height={33} />
            <Image src="/home/pay-iyzico.png" alt="iyzico" width={79} height={35} />
          </div>
        </div>

        <div className="sh-ft-bottom">
          <p className="sh-ft-legal">
            © 2026 AhoyBoat, Inc. <i>·</i>
            <Link href="/gizlilik">{t('privacy')}</Link> <i>·</i>
            <Link href="#">{t('terms')}</Link> <i>·</i>
            <Link href="/site-haritasi">{t('siteMap')}</Link> <i>·</i>
            <Link href="#">{t('cookies')}</Link>
          </p>
          <div className="sh-ft-locale">
            {SHOW_LANGUAGE_SWITCHER ? (
              <LanguageSwitcher icon={<Globe size={24} strokeWidth={1.6} aria-hidden="true" />} />
            ) : (
              <span><Globe size={24} strokeWidth={1.6} aria-hidden="true" /> {t('language')}</span>
            )}
            <span>₺ TRY</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

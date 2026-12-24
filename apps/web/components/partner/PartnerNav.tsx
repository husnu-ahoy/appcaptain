import Link from '@/i18n/Link'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import { Logo } from '@/components/home/Logo'
import { CAPTAIN_LOGIN_URL, CAPTAIN_SIGNUP_URL } from '@/lib/siteLinks'

const links = (t: Translate<'partner'>) => [
  { href: '#nasil', label: t('links.howWorks.label') },
  { href: '#panel', label: t('links.captainPanel.label') },
  { href: '#sss', label: t('links.questions.label') },
]

/** Partner sayfasının üst menüsü — ana menünün görünümünde, tekne sahiplerine göre sade. */
export default function PartnerNav() {
  const t = useTranslations('partner')
  return (
    <header className="sh-pt-nav">
      <div className="sh-container sh-pt-nav-inner">
        <Link href="/partner" className="sh-pt-brand" aria-label="AhoyBoat Partner">
          <Logo />
          <span className="sh-pt-tag">Partner</span>
        </Link>
        <nav className="sh-pt-links" aria-label={t('pageSections')}>
          {links(t).map(l => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="sh-pt-actions">
          <a href={CAPTAIN_LOGIN_URL} className="sh-pt-login">
            {t('sign')}
          </a>
          <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--navy sh-pt-cta">
            {t('addBoat')}
          </a>
        </div>
      </div>
    </header>
  )
}

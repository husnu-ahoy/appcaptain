'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { usePathname, useRouter } from '@/i18n/navigation'
import { sinceMonth } from '@/i18n/text'
import { useEffect, type ReactNode } from 'react'
import { Bell, LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { useSessionUser } from '@/lib/favorites'
import { PASSWORD_RECOVERY_EVENT, isPasswordRecovery, supabase } from '@/lib/supabase'
import { displayName, initials, memberSince } from '@/lib/account'
import AccountGate, { AccountLoading } from './AccountGate'
import { AccountArt } from './AccountArt'

export const SECURITY_PATH = '/hesabim/giris-ve-guvenlik'

const NAV = [
  { href: '/hesabim', key: 'personal', icon: UserRound },
  { href: SECURITY_PATH, key: 'security', icon: ShieldCheck },
  { href: '/hesabim/bildirimler', key: 'notifications', icon: Bell },
] as const

/** Hesap ayarları çerçevesi: oturum kapısı, yan menü ve içerik alanı. */
export default function AccountSettingsShell({ children }: { children: ReactNode }) {
  const t = useTranslations('account')
  const locale = useLocale()
  const { user, ready } = useSessionUser()
  const pathname = usePathname()
  const router = useRouter()

  // Şifre sıfırlama bağlantısı /hesabim'e döner: yeni şifre formuna yönlendir.
  useEffect(() => {
    const go = () => {
      if (isPasswordRecovery() && pathname !== SECURITY_PATH) router.replace(SECURITY_PATH)
    }
    go()
    window.addEventListener(PASSWORD_RECOVERY_EVENT, go)
    return () => window.removeEventListener(PASSWORD_RECOVERY_EVENT, go)
  }, [pathname, router])

  if (!ready) return <AccountLoading />
  if (!user) {
    return (
      <div className="sh-acc-page">
        <AccountGate art={<AccountArt />} title={t('title')} text={t('gate')} />
      </div>
    )
  }

  const since = memberSince(user)
  const signOut = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  return (
    <div className="sh-acc-page sh-acc-page--settings">
      <div className="sh-container sh-set">
        <aside className="sh-set-side">
          <h1>{t('title')}</h1>
          <div className="sh-set-me">
            <span className="sh-set-ava" aria-hidden="true">
              {initials(user, locale)}
            </span>
            <span>
              <b>{displayName(user, t('guest'))}</b>
              {since && <small>{t('memberSince', { date: sinceMonth(since, locale) })}</small>}
            </span>
          </div>
          <nav className="sh-set-nav" aria-label={t('title')}>
            {NAV.map(({ href, key, icon: Icon }) => {
              const on = pathname === href
              return (
                <Link key={href} href={href} className={on ? 'is-on' : undefined} aria-current={on ? 'page' : undefined}>
                  <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
                  {t(`${key}.title`)}
                </Link>
              )
            })}
          </nav>
          <button type="button" className="sh-set-logout" onClick={() => void signOut()}>
            <LogOut size={20} strokeWidth={1.6} aria-hidden="true" />
            {t('signOut')}
          </button>
        </aside>
        <div className="sh-set-main">{children}</div>
      </div>
    </div>
  )
}

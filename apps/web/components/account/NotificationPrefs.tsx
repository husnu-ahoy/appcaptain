'use client'

import { useLocale, useTranslations } from 'next-intl'
import { INTL_LOCALE } from '@/i18n/config'
import Link from '@/i18n/Link'
import { useState, type ReactNode } from 'react'
import { useSessionUser } from '@/lib/favorites'
import { AccountError, readMarketing, readProfile, saveMetadata, type MarketingPrefs } from '@/lib/account'
import { useFlash } from './SettingsRow'

type Channel = 'email' | 'sms'

/**
 * Kampanya izinleri. Varsayılan kapalıdır; yalnızca kullanıcının açtığı kanal kaydedilir
 * (user_metadata.marketing, değişiklik zamanıyla birlikte).
 */
export default function NotificationPrefs() {
  const t = useTranslations('account')
  const locale = useLocale()
  const { user } = useSessionUser()
  const [busy, setBusy] = useState<Channel | null>(null)
  const [error, setError] = useState<string | null>(null)
  const flash = useFlash()
  if (!user) return null

  const prefs = readMarketing(user)
  const phone = readProfile(user).phone

  const toggle = async (channel: Channel, on: boolean) => {
    setBusy(channel)
    setError(null)
    const next: MarketingPrefs = { ...prefs, [channel]: on, updatedAt: new Date().toISOString() }
    try {
      await saveMetadata({ marketing: next })
      flash.show(t(on ? 'notifications.on' : 'notifications.off'))
    } catch (err) {
      setError(t(`errors.${err instanceof AccountError ? err.key : 'failed'}`))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <header className="sh-set-head">
        <h2>{t('notifications.title')}</h2>
        {flash.node}
      </header>

      <section className="sh-set-group" aria-labelledby="notif-marketing">
        <h3 id="notif-marketing" className="sh-set-group-title">
          {t('notifications.group')}
        </h3>
        <p className="sh-set-group-desc">{t('notifications.text')}</p>
        {error && (
          <p className="sh-auth-error sh-set-error" role="alert">
            {error}
          </p>
        )}
        <div className="sh-set-rows">
          <SwitchRow
            label={t('notifications.email')}
            hint={user.email ?? undefined}
            on={prefs.email}
            busy={busy === 'email'}
            onChange={on => void toggle('email', on)}
          />
          <SwitchRow
            label={t('notifications.sms')}
            hint={
              phone || t.rich('notifications.smsHint', { a: text => <Link href="/hesabim">{text}</Link> })
            }
            on={prefs.sms}
            busy={busy === 'sms'}
            disabled={!phone && !prefs.sms}
            onChange={on => void toggle('sms', on)}
          />
        </div>
        {prefs.updatedAt && (
          <p className="sh-set-foot">
            {t('notifications.changed', {
              date: new Date(prefs.updatedAt).toLocaleString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            })}
          </p>
        )}
      </section>
    </>
  )
}

function SwitchRow({
  label,
  hint,
  on,
  busy,
  disabled,
  onChange,
}: {
  label: string
  hint?: ReactNode
  on: boolean
  busy: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}) {
  const id = `switch-${label.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <div className="sh-set-row sh-set-row--switch">
      <div className="sh-set-row-text">
        <h3 id={id}>{label}</h3>
        {hint && <p className="sh-set-row-hint">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        className={`sh-set-switch${on ? ' is-on' : ''}${busy ? ' is-busy' : ''}`}
        disabled={disabled || busy}
        onClick={() => onChange(!on)}
      >
        <span />
      </button>
    </div>
  )
}

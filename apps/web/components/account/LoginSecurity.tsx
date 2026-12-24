'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { localizePath } from '@/i18n/routes'
import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { useSessionUser } from '@/lib/favorites'
import { PASSWORD_RECOVERY_EVENT, clearPasswordRecovery, isPasswordRecovery, supabase } from '@/lib/supabase'
import { SUPPORT, accountErrorKey, loginProviders } from '@/lib/account'
import SettingsRow, { useFlash } from './SettingsRow'

const MIN_PASSWORD = 8
const PROVIDER_LABEL: Record<string, string> = { google: 'Google', apple: 'Apple', facebook: 'Facebook' }

export default function LoginSecurity() {
  const t = useTranslations('account')
  const router = useRouter()
  const { user } = useSessionUser()
  const [editing, setEditing] = useState<string | null>(null)
  const [recovery, setRecovery] = useState(false)
  const flash = useFlash()

  // Şifre sıfırlama bağlantısıyla gelindiyse formu hemen aç.
  useEffect(() => {
    const check = () => {
      if (!isPasswordRecovery()) return
      setRecovery(true)
      setEditing('password')
    }
    check()
    window.addEventListener(PASSWORD_RECOVERY_EVENT, check)
    return () => window.removeEventListener(PASSWORD_RECOVERY_EVENT, check)
  }, [])

  if (!user) return null

  const providers = loginProviders(user)
  const hasPassword = providers.length === 0 || providers.includes('email')
  const social = providers.filter(p => p !== 'email').map(p => PROVIDER_LABEL[p] ?? p)

  const passwordSaved = () => {
    clearPasswordRecovery()
    setRecovery(false)
    setEditing(null)
    flash.show(t('security.saved'))
  }

  return (
    <>
      <header className="sh-set-head">
        <h2>{t('security.title')}</h2>
        {flash.node}
      </header>

      {recovery && (
        <div className="sh-set-banner" role="status">
          <KeyRound size={22} strokeWidth={1.7} aria-hidden="true" />
          <div>
            <b>{t('security.recoveryTitle')}</b>
            <p>{t('security.recoveryText')}</p>
          </div>
        </div>
      )}

      <section className="sh-set-group" aria-labelledby="sec-login">
        <h3 id="sec-login" className="sh-set-group-title">
          {t('security.signInGroup')}
        </h3>
        <div className="sh-set-rows">
          <SettingsRow
            id="password"
            label={t('security.password')}
            value={hasPassword ? '••••••••' : undefined}
            hint={
              hasPassword
                ? t('security.passwordHint')
                : t('security.socialHint', { list: social.join(` ${t('and')} `) })
            }
            action={t(hasPassword ? 'security.update' : 'security.set')}
            editing={editing}
            onEdit={id => {
              setEditing(id)
              if (id === null && recovery) {
                clearPasswordRecovery()
                setRecovery(false)
              }
            }}
            description={t('security.passwordText', { count: MIN_PASSWORD })}
          >
            <PasswordForm email={user.email ?? null} onSaved={passwordSaved} />
          </SettingsRow>

          {social.length > 0 && (
            <SettingsRow id="social" label={t('security.linked')} value={social.join(', ')} editing={editing} onEdit={setEditing} hint={t('security.linkedHint')} />
          )}
        </div>
      </section>

      <section className="sh-set-group" aria-labelledby="sec-sessions">
        <h3 id="sec-sessions" className="sh-set-group-title">
          {t('security.sessions')}
        </h3>
        <div className="sh-set-rows">
          <SettingsRow
            id="sessions"
            label={t('security.signOutAll')}
            hint={t('security.signOutAllHint')}
            action={t('signOut')}
            editing={editing}
            onEdit={setEditing}
            description={t('security.signOutAllText')}
          >
            <GlobalSignOut
              onDone={() => router.push('/')}
              onCancel={() => setEditing(null)}
            />
          </SettingsRow>
        </div>
      </section>

      <section className="sh-set-group" aria-labelledby="sec-account">
        <h3 id="sec-account" className="sh-set-group-title">
          {t('security.account')}
        </h3>
        <div className="sh-set-rows">
          <SettingsRow
            id="close"
            label={t('security.close')}
            editing={editing}
            onEdit={setEditing}
            hint={t.rich('security.closeHint', {
              a: text => (
                <a href={SUPPORT.whatsapp.href} target="_blank" rel="noopener noreferrer">
                  {text}
                </a>
              ),
            })}
          />
        </div>
      </section>
    </>
  )
}

function PasswordForm({ email, onSaved }: { email: string | null; onSaved: () => void }) {
  const t = useTranslations('account')
  const locale = useLocale()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsReset, setNeedsReset] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  // Sıfırlama e-postası Supabase'de CAPTCHA koruması açıkken anahtar ister (giriş penceresiyle aynı).
  const captcha = useTurnstile('auth')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < MIN_PASSWORD) return setError(t('security.tooShort', { count: MIN_PASSWORD }))
    if (password !== confirm) return setError(t('security.mismatch'))
    setSaving(true)
    setError(null)
    const { error: err } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (!err) return onSaved()
    const key = accountErrorKey(err.message)
    if (key === 'reauth') setNeedsReset(true)
    setError(t(`errors.${key}`))
  }

  const sendReset = async () => {
    if (!email) return
    if (!captcha.check()) return
    setSaving(true)
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + localizePath('/hesabim', locale),
      captchaToken: captcha.token ?? undefined,
    })
    setSaving(false)
    captcha.reset() // anahtar tek kullanımlık
    if (err) return setError(t(`errors.${accountErrorKey(err.message)}`))
    setResetSent(true)
    setError(null)
  }

  if (resetSent) {
    return (
      <p className="sh-set-sent" role="status">
        {t('security.resetSent', { email: email ?? '' })}
      </p>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="sh-set-fields">
        <label className="sh-set-field sh-set-field--pw">
          <small>{t('security.newPassword')}</small>
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
            autoFocus
          />
          <button type="button" className="sh-set-eye" onClick={() => setShow(s => !s)} aria-label={t(show ? 'security.hide' : 'security.show')}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </label>
        <label className="sh-set-field">
          <small>{t('security.repeat')}</small>
          <input type={show ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" />
        </label>
      </div>
      {error && (
        <p className="sh-auth-error sh-set-error" role="alert">
          {error}
        </p>
      )}
      {needsReset && email && captcha.widget}
      <div className="sh-set-actions">
        {needsReset && email ? (
          <button type="button" className="sh-set-save" onClick={() => void sendReset()} disabled={saving}>
            {t(saving ? 'sending' : 'security.sendReset')}
          </button>
        ) : (
          <button type="submit" className="sh-set-save" disabled={saving}>
            {t(saving ? 'saving' : 'security.updatePassword')}
          </button>
        )}
      </div>
    </form>
  )
}

function GlobalSignOut({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const t = useTranslations('account')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    const { error: err } = await supabase.auth.signOut({ scope: 'global' })
    setBusy(false)
    if (err) return setError(t(`errors.${accountErrorKey(err.message)}`))
    onDone()
  }

  return (
    <div>
      {error && (
        <p className="sh-auth-error sh-set-error" role="alert">
          {error}
        </p>
      )}
      <div className="sh-set-actions">
        <button type="button" className="sh-set-save" onClick={() => void run()} disabled={busy}>
          {t(busy ? 'security.signingOut' : 'security.signOutAll')}
        </button>
        <button type="button" className="sh-set-textbtn" onClick={onCancel} disabled={busy}>
          {t('cancel')}
        </button>
      </div>
    </div>
  )
}

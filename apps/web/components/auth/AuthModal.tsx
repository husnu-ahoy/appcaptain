'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Gift, Loader2, MailCheck, ShieldCheck, X } from 'lucide-react'
import { IconBrandAppleFilled } from '@tabler/icons-react'
import { PASSWORD_RULES } from '@ahoy/shared'
import { localizePath } from '@/i18n/routes'
import { useTurnstile } from '@/components/sh/Turnstile'
import { createDetachedClient, supabase } from '@/lib/supabase'
import { pendingInvite } from '@/lib/invite'
import DolphinMascot from '@/components/sh/DolphinMascot'

/**
 * Giriş / kayıt penceresi. Üstteki iki sekme hangisinde olduğunu gösterir (Hüsnü, 12-23): "Giriş yap" ve "Kayıt ol".
 * İkisinde de 1) e-posta → 2) şifre (giriş) veya yeni şifre (kayıt). Kayıtta 3) e-postaya gelen kod: Supabase
 * hesabı ancak kod doğruysa açar (şablon: supabase/email-templates/confirm-signup.html).
 * Sosyal giriş butonları yalnızca Supabase'de açık olan sağlayıcılar için görünür.
 */

type Step = 'email' | 'signin' | 'signup' | 'code' | 'reset'
type Mode = 'signin' | 'signup'
type Provider = 'google' | 'facebook' | 'apple'

interface Props {
  initialMode?: 'signin' | 'signup'
  /** Başlık altındaki açıklama (ör. "Favorilerine eklemek için giriş yap"). */
  reason?: string
  onClose: () => void
  /** Giriş başarılı olunca (pencere kapanmadan hemen önce) çağrılır. */
  onSuccess?: () => void
}

/** Yeni kod bu kadar saniyede bir istenebilir (Supabase'in kendi sınırı da 60 saniyedir). */
const RESEND_WAIT = 60

const PROVIDER_LABEL: Record<Provider, string> = { google: 'Google', facebook: 'Facebook', apple: 'Apple' }

let providersCache: Provider[] | null = null
async function loadProviders(): Promise<Provider[]> {
  if (providersCache) return providersCache
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return []
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    const ext = ((await res.json()) as { external?: Record<string, boolean> }).external ?? {}
    providersCache = (['google', 'facebook', 'apple'] as Provider[]).filter(p => ext[p] === true)
  } catch {
    providersCache = []
  }
  return providersCache
}

/** Supabase'deki "Email OTP length" ayarıyla aynı olmalı. */
const CODE_LENGTH = 6

type AuthErrorKey = 'credentials' | 'code' | 'waitMinute' | 'registered' | 'weakPassword' | 'rateLimit' | 'provider' | 'captcha'

/** Supabase'in İngilizce hata metni → dil dosyasındaki `auth.errors` anahtarı; tanınmıyorsa null. */
function errorKey(message: string): AuthErrorKey | null {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'credentials'
  if (m.includes('token has expired') || m.includes('otp')) return 'code'
  if (m.includes('for security purposes')) return 'waitMinute'
  if (m.includes('already registered')) return 'registered'
  if (m.includes('password should')) return 'weakPassword'
  if (m.includes('rate limit') || m.includes('too many')) return 'rateLimit'
  if (m.includes('provider is not enabled')) return 'provider'
  if (m.includes('captcha')) return 'captcha'
  return null
}

export default function AuthModal({ initialMode = 'signin', reason, onClose, onSuccess }: Props) {
  const t = useTranslations('auth')
  const common = useTranslations('common')
  const locale = useLocale()
  const errorText = (message: string) => {
    const key = errorKey(message)
    return key ? t(`errors.${key}`) : message
  }
  /** Eksik kuralların hepsi tek cümlede: "Şifrende eksik olan: en az 8 karakter ve bir rakam." */
  const passwordProblem = (value: string): string | null => {
    const missing = PASSWORD_RULES.filter(rule => !rule.test(value)).map(rule => t(`passwordParts.${rule.id}`))
    const last = missing.pop()
    if (!last) return null
    return t('errors.passwordMissing', { list: missing.length > 0 ? `${missing.join(', ')} ${t('passwordParts.and')} ${last}` : last })
  }
  const [mode, setMode] = useState<Mode>(initialMode)
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [wait, setWait] = useState(0)
  /** Kod kabul edildi ama şifre henüz kaydedilmedi: yeniden denemede kod bir daha sorulmaz. */
  const [verified, setVerified] = useState(false)
  /** Aynı kod iki kez gönderilmesin (otomatik doğrulama + düğme). */
  const verifying = useRef(false)
  const detached = useRef<ReturnType<typeof createDetachedClient> | null>(null)
  const [providers, setProviders] = useState<Provider[]>([])
  const [mounted, setMounted] = useState(false)
  // Şifreli giriş, kayıt ve sıfırlama: Supabase'de CAPTCHA koruması açıksa anahtarı Supabase doğrular.
  const captcha = useTurnstile('auth')

  useEffect(() => {
    setMounted(true)
    void loadProviders().then(setProviders)
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(s => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  /** Kod adımı: şifre elde tutulur, kod doğrulanınca hesaba yazılır. */
  const goCode = (justSent: boolean) => {
    setStep('code')
    setCode('')
    setCodeSent(justSent)
    setWait(justSent ? RESEND_WAIT : 0)
    setError(justSent ? null : t('errors.unconfirmed'))
  }

  const go = (next: Step) => {
    setStep(next)
    setError(null)
    setPassword('')
    setShowPw(false)
  }

  /** Sekme değişince e-posta korunur; şifre adımındaysa öteki sekmenin şifre adımına geçilir. */
  const switchMode = (next: Mode) => {
    if (next === mode) return
    setMode(next)
    go(step === 'email' ? 'email' : next)
  }

  /** Kodu doğrular ve oturumu açar. 6. rakam yazılınca kendiliğinden, düğmeyle de çağrılır. */
  async function verifyCode(value: string) {
    if (verifying.current) return
    verifying.current = true
    setError(null)
    try {
      await openWithCode(value)
    } finally {
      verifying.current = false
    }
  }

  async function openWithCode(value: string) {
    setLoading(true)
    const client = (detached.current ??= createDetachedClient())
    if (!verified) {
      const { error: err } = await client.auth.verifyOtp({ email, token: value, type: 'email' })
      if (err) {
        setLoading(false)
        setCode('')
        return setError(errorText(err.message))
      }
      setVerified(true)
    }
    // Bu adresle daha önce doğrulanmamış bir kayıt başlatılmışsa hesapta o kaydın şifresi durur:
    // geçerli olan, kodu giren kişinin az önce yazdığı şifredir.
    const { error: pwErr } = await client.auth.updateUser({ password })
    if (pwErr && pwErr.code !== 'same_password') {
      setLoading(false)
      return setError(t('errors.passwordNotSaved'))
    }
    // Her şey tamam: oturum ancak şimdi siteye verilir.
    const { data } = await client.auth.getSession()
    const { error: sessionErr } = data.session ? await supabase.auth.setSession(data.session) : { error: new Error('no session') }
    setLoading(false)
    if (sessionErr) return setError(t('errors.noSession'))
    onSuccess?.()
    onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (step === 'email') {
      go(mode)
      return
    }

    if (step === 'code') return verifyCode(code)

    if (step === 'signup') {
      const problem = passwordProblem(password)
      if (problem) return setError(problem)
    }

    if (!captcha.check()) return
    const captchaToken = captcha.token ?? undefined
    setLoading(true)
    if (step === 'reset') {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + localizePath('/hesabim', locale),
        captchaToken,
      })
      setLoading(false)
      captcha.reset() // anahtar tek kullanımlık
      if (err) return setError(errorText(err.message))
      setSent(t('resetSent', { email }))
      return
    }

    if (step === 'signup') {
      const invitedBy = pendingInvite()
      const { error: err } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.href,
          captchaToken,
          // davet bağlantısıyla geldiyse kod hesaba yazılır (lib/invite.ts)
          ...(invitedBy ? { data: { invited_by: invitedBy } } : {}),
        },
      })
      setLoading(false)
      captcha.reset()
      if (err) return setError(errorText(err.message))
      goCode(true)
      return
    }

    const { error: err } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
    setLoading(false)
    captcha.reset()
    // Şifre doğru, e-posta doğrulanmamış: kayıt yarım kalmış, kod adımından sürer.
    if (err?.code === 'email_not_confirmed') return goCode(false)
    if (err) return setError(errorText(err.message))
    onSuccess?.()
    onClose()
  }

  async function resendCode() {
    if (!captcha.check()) return
    setError(null)
    setLoading(true)
    const { error: err } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { captchaToken: captcha.token ?? undefined, emailRedirectTo: window.location.href },
    })
    setLoading(false)
    captcha.reset()
    if (err) return setError(errorText(err.message))
    goCode(true)
  }

  async function oauth(provider: Provider) {
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.href } })
    if (err) setError(errorText(err.message))
  }

  if (!mounted) return null

  const title = t(`title.${step === 'reset' || step === 'code' ? step : mode}`)
  const lede =
    step === 'reset'
      ? t('lede.reset')
      : step === 'code'
        ? codeSent
          ? t('lede.codeSent')
          : t('lede.code')
      : step === 'signin'
        ? t('lede.signinPassword')
        : step === 'signup'
          ? t('lede.signupPassword')
          : reason && mode === initialMode
            ? reason
            : mode === 'signin'
              ? t('lede.signin')
              : t('lede.signup')

  return createPortal(
    <div
      className="sh-auth-overlay"
      // Kod beklenirken yanlışlıkla dışarı tıklamak kaydı yarıda bırakmasın.
      onClick={step === 'code' ? undefined : onClose}
    >
      <div className="sh-auth" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={e => e.stopPropagation()}>
        <div className="sh-auth-main">
          <button type="button" className="sh-auth-x" onClick={onClose} aria-label={common('close')}>
            <X size={18} />
          </button>

          {sent ? (
            <div className="sh-auth-sent">
              <span className="sh-auth-sent-ico">
                <MailCheck size={30} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <h2 id="auth-title">{t('checkEmail')}</h2>
              <p>{sent}</p>
              <button type="button" className="sh-auth-submit" onClick={onClose}>
                {t('ok')}
              </button>
            </div>
          ) : (
            <>
              {step !== 'reset' && step !== 'code' && (
                <div className="sh-auth-tabs" role="tablist" aria-label={t('tabs')}>
                  {(
                    [
                      ['signin', t('signIn')],
                      ['signup', t('signUp')],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={mode === key}
                      className={mode === key ? 'is-active' : undefined}
                      onClick={() => switchMode(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {step !== 'email' && (
                <button type="button" className="sh-auth-back" onClick={() => go(step === 'reset' ? 'signin' : 'email')} disabled={loading || verified}>
                  <ArrowLeft size={18} aria-hidden="true" /> {t('back')}
                </button>
              )}
              <h2 id="auth-title">{title}</h2>
              <p className="sh-auth-lede">{lede}</p>

              {step === 'email' && providers.length > 0 && (
                <>
                  <div className="sh-auth-social">
                    {providers.map(p => (
                      <button key={p} type="button" className="sh-auth-soc" onClick={() => oauth(p)}>
                        <ProviderIcon provider={p} />
                        {t(mode === 'signin' ? 'providerSignIn' : 'providerSignUp', { provider: PROVIDER_LABEL[p] })}
                      </button>
                    ))}
                  </div>
                  <p className="sh-auth-or">
                    <span>{t('or')}</span>
                  </p>
                </>
              )}

              <form onSubmit={submit} className="sh-auth-form" noValidate={false}>
                {step === 'email' ? (
                  <input
                    className="sh-auth-input"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    placeholder={t('email')}
                    aria-label={t('email')}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                ) : (
                  <p className="sh-auth-email">
                    <span>{email}</span>
                    <button type="button" onClick={() => go('email')} disabled={loading || verified}>
                      {t('change')}
                    </button>
                  </p>
                )}

                {(step === 'signin' || step === 'signup') && (
                  <div className="sh-auth-pw">
                    <input
                      className="sh-auth-input"
                      type={showPw ? 'text' : 'password'}
                      required
                      autoFocus
                      autoComplete={step === 'signin' ? 'current-password' : 'new-password'}
                      placeholder={step === 'signin' ? t('yourPassword') : t('newPassword')}
                      aria-label={t('password')}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                    />
                    <button type="button" onClick={() => setShowPw(v => !v)} aria-label={showPw ? t('hidePassword') : t('showPassword')}>
                      {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                )}

                {step === 'signup' && (
                  <p className="sh-auth-hint">
                    {PASSWORD_RULES.map(rule => (
                      <span key={rule.id} className={rule.test(password) ? 'is-ok' : undefined}>
                        {t(`passwordRules.${rule.id}`)}
                      </span>
                    ))}
                  </p>
                )}

                {step === 'code' && !verified && (
                  <>
                    <input
                      className="sh-auth-input sh-auth-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      autoFocus
                      pattern="[0-9]{6}"
                      readOnly={loading}
                      title={t('codeTitle')}
                      placeholder="000000"
                      aria-label={t('codeLabel')}
                      value={code}
                      onChange={e => {
                        const next = e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH)
                        if (next === code) return // 6 rakam doluyken fazladan yazılan
                        setCode(next)
                        if (next.length === CODE_LENGTH) void verifyCode(next)
                      }}
                    />
                    <button type="button" className="sh-auth-link sh-auth-forgot" onClick={() => void resendCode()} disabled={wait > 0 || loading}>
                      {wait > 0 ? t('resendWait', { seconds: wait }) : t('resend')}
                    </button>
                    <p className="sh-auth-hint">
                      {t('codeHint')}
                    </p>
                  </>
                )}

                {step === 'signin' && (
                  <button type="button" className="sh-auth-link sh-auth-forgot" onClick={() => go('reset')}>
                    {t('forgot')}
                  </button>
                )}

                {step !== 'email' && (step !== 'code' || wait === 0) && !verified && captcha.widget}

                {error && <p className="sh-auth-error">{error}</p>}

                <button type="submit" className="sh-auth-submit" disabled={loading}>
                  {loading ? (
                    <Loader2 size={18} className="sh-auth-spin" aria-hidden="true" />
                  ) : step === 'email' ? (
                    <>
                      {t('continue')} <ArrowRight size={18} aria-hidden="true" />
                    </>
                  ) : step === 'signin' ? (
                    t('signIn')
                  ) : step === 'signup' ? (
                    t('signUp')
                  ) : step === 'code' ? (
                    verified ? t('savePassword') : t('verify')
                  ) : (
                    t('sendReset')
                  )}
                </button>
              </form>

              <p className="sh-auth-terms">{t('terms')}</p>
            </>
          )}
        </div>

        <div className="sh-auth-media" aria-hidden="true">
          {/* Fotoğraf: ana sayfanın Deneyimler mobil kapağıyla aynı (home/hero-m-deneyim.webp); gökyüzünde maskot ve kısa balon */}
          <Image src="/home/hero-m-deneyim.webp" alt="" fill sizes="460px" />
          <div className="sh-auth-mascot">
            <DolphinMascot className="sh-auth-mascot-art" />
            <p className="sh-auth-bubble">{t('bubble')}</p>
          </div>
          <div className="sh-auth-perks">
            <p>
              <Gift size={20} strokeWidth={1.8} />
              <span>
                <b>{t('perks.cashback')}</b>
                <small>{t('perks.cashbackText')}</small>
              </span>
            </p>
            <p>
              <ShieldCheck size={20} strokeWidth={1.8} />
              <span>
                <b>{t('perks.captains')}</b>
                <small>{t('perks.captainsText')}</small>
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function ProviderIcon({ provider }: { provider: Provider }) {
  if (provider === 'apple') return <IconBrandAppleFilled size={22} aria-hidden="true" />
  if (provider === 'facebook')
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#1877F2" />
        <path d="M15.1 12.6l.4-2.7h-2.6V8.2c0-.7.4-1.5 1.5-1.5h1.2V4.4s-1.1-.2-2.1-.2c-2.1 0-3.5 1.3-3.5 3.6v2.1H7.7v2.7H10V19h2.9v-6.4h2.2z" fill="#fff" />
      </svg>
    )
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.6 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" fill="#4285F4" />
      <path d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8C3.9 20.5 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.8 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V7H2.1C1.4 8.5 1 10.2 1 12s.4 3.5 1.1 5l3.7-2.8z" fill="#FBBC05" />
      <path d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2C17.5 2.1 15 1 12 1 7.7 1 3.9 3.5 2.1 7l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" fill="#EA4335" />
    </svg>
  )
}

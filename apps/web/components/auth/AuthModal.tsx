'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Gift, Loader2, MailCheck, ShieldCheck, X } from 'lucide-react'
import { IconBrandAppleFilled } from '@tabler/icons-react'
import { PASSWORD_RULES, passwordSchema } from '@ahoy/shared'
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

function trError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-posta veya şifre hatalı. Bu e-postayla hesabın yoksa “Kayıt ol” sekmesine geç.'
  if (m.includes('token has expired') || m.includes('otp')) return 'Kod hatalı ya da süresi dolmuş. Kodu kontrol et ya da yeni kod iste.'
  if (m.includes('for security purposes')) return 'Yeni kod istemek için bir dakika bekle.'
  if (m.includes('already registered')) return 'Bu e-postayla zaten bir hesap var. “Giriş yap” sekmesine geç.'
  if (m.includes('password should')) return 'Şifre yeterince güçlü değil. Daha uzun ya da farklı bir şifre dene.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar dene.'
  if (m.includes('provider is not enabled')) return 'Bu giriş yöntemi şu an kullanılamıyor.'
  if (m.includes('captcha')) return 'Güvenlik doğrulaması geçmedi. Doğrulamayı tamamlayıp tekrar dene.'
  return message
}

export default function AuthModal({ initialMode = 'signin', reason, onClose, onSuccess }: Props) {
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
    setError(justSent ? null : 'E-posta adresin henüz doğrulanmadı. Yeni bir kod iste.')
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

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (step === 'email') {
      go(mode)
      return
    }

    if (step === 'code') {
      setLoading(true)
      const client = (detached.current ??= createDetachedClient())
      if (!verified) {
        const { error: err } = await client.auth.verifyOtp({ email, token: code, type: 'email' })
        if (err) {
          setLoading(false)
          setCode('')
          return setError(trError(err.message))
        }
        setVerified(true)
      }
      // Bu adresle daha önce doğrulanmamış bir kayıt başlatılmışsa hesapta o kaydın şifresi durur:
      // geçerli olan, kodu giren kişinin az önce yazdığı şifredir.
      const { error: pwErr } = await client.auth.updateUser({ password })
      if (pwErr && pwErr.code !== 'same_password') {
        setLoading(false)
        return setError('E-postan doğrulandı ama şifren kaydedilemedi. Tekrar dene ya da sonra “Şifremi unuttum” ile yeni şifre belirle.')
      }
      // Her şey tamam: oturum ancak şimdi siteye verilir.
      const { data } = await client.auth.getSession()
      const { error: sessionErr } = data.session ? await supabase.auth.setSession(data.session) : { error: new Error('no session') }
      setLoading(false)
      if (sessionErr) return setError('Hesabın açıldı ama giriş yapılamadı. Pencereyi kapatıp e-posta ve şifrenle giriş yap.')
      onSuccess?.()
      onClose()
      return
    }

    if (step === 'signup') {
      const strong = passwordSchema.safeParse(password)
      if (!strong.success) return setError(strong.error.issues[0]!.message)
    }

    if (!captcha.check()) return
    const captchaToken = captcha.token ?? undefined
    setLoading(true)
    if (step === 'reset') {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/hesabim`,
        captchaToken,
      })
      setLoading(false)
      captcha.reset() // anahtar tek kullanımlık
      if (err) return setError(trError(err.message))
      setSent(`${email} adresine bir şifre sıfırlama bağlantısı gönderdik. Bağlantıya tıklayıp yeni şifreni belirleyebilirsin.`)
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
      if (err) return setError(trError(err.message))
      goCode(true)
      return
    }

    const { error: err } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
    setLoading(false)
    captcha.reset()
    // Şifre doğru, e-posta doğrulanmamış: kayıt yarım kalmış, kod adımından sürer.
    if (err?.code === 'email_not_confirmed') return goCode(false)
    if (err) return setError(trError(err.message))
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
    if (err) return setError(trError(err.message))
    goCode(true)
  }

  async function oauth(provider: Provider) {
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.href } })
    if (err) setError(trError(err.message))
  }

  if (!mounted) return null

  const title = step === 'reset' ? 'Şifreni sıfırla' : step === 'code' ? 'E-postanı doğrula' : mode === 'signin' ? 'Hesabına giriş yap' : 'Yeni hesap oluştur'
  const lede =
    step === 'reset'
      ? 'E-posta adresine bir sıfırlama bağlantısı gönderelim.'
      : step === 'code'
        ? codeSent
          ? 'Adresine bir doğrulama kodu gönderdik. Hesabını açmak için kodu yaz.'
          : 'Hesabını açmak için e-postana gelen kodu yaz.'
      : step === 'signin'
        ? 'Hesabının şifresini yaz.'
        : step === 'signup'
          ? 'Yeni hesabın için bir şifre belirle.'
          : reason && mode === initialMode
            ? reason
            : mode === 'signin'
              ? 'Zaten üyeysen rezervasyonların, mesajların ve istek listen seni bekliyor.'
              : 'İlk kez mi geliyorsun? Üyelik ücretsiz, birkaç adımda tamam.'

  return createPortal(
    <div
      className="sh-auth-overlay"
      // Kod beklenirken yanlışlıkla dışarı tıklamak kaydı yarıda bırakmasın.
      onClick={step === 'code' ? undefined : onClose}
    >
      <div className="sh-auth" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={e => e.stopPropagation()}>
        <div className="sh-auth-main">
          <button type="button" className="sh-auth-x" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>

          {sent ? (
            <div className="sh-auth-sent">
              <span className="sh-auth-sent-ico">
                <MailCheck size={30} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <h2 id="auth-title">E-postanı kontrol et</h2>
              <p>{sent}</p>
              <button type="button" className="sh-auth-submit" onClick={onClose}>
                Tamam
              </button>
            </div>
          ) : (
            <>
              {step !== 'reset' && step !== 'code' && (
                <div className="sh-auth-tabs" role="tablist" aria-label="Giriş yap ya da kayıt ol">
                  {(
                    [
                      ['signin', 'Giriş yap'],
                      ['signup', 'Kayıt ol'],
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
                  <ArrowLeft size={18} aria-hidden="true" /> Geri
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
                        {PROVIDER_LABEL[p]} ile {mode === 'signin' ? 'giriş yap' : 'kayıt ol'}
                      </button>
                    ))}
                  </div>
                  <p className="sh-auth-or">
                    <span>veya</span>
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
                    placeholder="E-posta adresin"
                    aria-label="E-posta adresin"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                ) : (
                  <p className="sh-auth-email">
                    <span>{email}</span>
                    <button type="button" onClick={() => go('email')} disabled={loading || verified}>
                      Değiştir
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
                      placeholder={step === 'signin' ? 'Şifren' : 'Yeni şifre'}
                      aria-label="Şifre"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                    />
                    <button type="button" onClick={() => setShowPw(v => !v)} aria-label={showPw ? 'Şifreyi gizle' : 'Şifreyi göster'}>
                      {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                )}

                {step === 'signup' && (
                  <p className="sh-auth-hint">
                    {PASSWORD_RULES.map(rule => (
                      <span key={rule.id} className={rule.test(password) ? 'is-ok' : undefined}>
                        {rule.label}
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
                      pattern="[0-9]{6,10}"
                      title="E-postandaki kod"
                      placeholder="000000"
                      aria-label="Doğrulama kodu"
                      value={code}
                      onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    />
                    <button type="button" className="sh-auth-link sh-auth-forgot" onClick={() => void resendCode()} disabled={wait > 0 || loading}>
                      {wait > 0 ? `Yeni kod gönder (${wait} sn)` : 'Yeni kod gönder'}
                    </button>
                    <p className="sh-auth-hint">
                      Kod gelmediyse istenmeyen e-posta klasörüne bak. Bu adresle zaten hesabın varsa kod gelmez, giriş yapabilirsin.
                    </p>
                  </>
                )}

                {step === 'signin' && (
                  <button type="button" className="sh-auth-link sh-auth-forgot" onClick={() => go('reset')}>
                    Şifremi unuttum
                  </button>
                )}

                {step !== 'email' && (step !== 'code' || wait === 0) && !verified && captcha.widget}

                {error && <p className="sh-auth-error">{error}</p>}

                <button type="submit" className="sh-auth-submit" disabled={loading}>
                  {loading ? (
                    <Loader2 size={18} className="sh-auth-spin" aria-hidden="true" />
                  ) : step === 'email' ? (
                    <>
                      Devam et <ArrowRight size={18} aria-hidden="true" />
                    </>
                  ) : step === 'signin' ? (
                    'Giriş yap'
                  ) : step === 'signup' ? (
                    'Kayıt ol'
                  ) : step === 'code' ? (
                    verified ? 'Şifremi kaydet' : 'Doğrula ve hesabını aç'
                  ) : (
                    'Sıfırlama bağlantısı gönder'
                  )}
                </button>
              </form>

              <p className="sh-auth-terms">Devam ederek AhoyBoat Kullanım Koşulları’nı ve Gizlilik Politikası’nı kabul etmiş olursun.</p>
            </>
          )}
        </div>

        <div className="sh-auth-media" aria-hidden="true">
          {/* Fotoğraf: ana sayfanın Deneyimler mobil kapağıyla aynı (home/hero-m-deneyim.webp); gökyüzünde maskot ve kısa balon */}
          <Image src="/home/hero-m-deneyim.webp" alt="" fill sizes="460px" />
          <div className="sh-auth-mascot">
            <DolphinMascot className="sh-auth-mascot-art" />
            <p className="sh-auth-bubble">Ahoy! Bugün planın deniz mi?</p>
          </div>
          <div className="sh-auth-perks">
            <p>
              <Gift size={20} strokeWidth={1.8} />
              <span>
                <b>%10’a varan cashback</b>
                <small>Sonraki rezervasyonunda kullanman için</small>
              </span>
            </p>
            <p>
              <ShieldCheck size={20} strokeWidth={1.8} />
              <span>
                <b>Doğrulanmış kaptanlar</b>
                <small>Sigortalı tekneler ve 7/24 destek</small>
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

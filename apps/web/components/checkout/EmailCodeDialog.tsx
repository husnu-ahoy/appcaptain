'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, X } from 'lucide-react'
import { ApiError, verifyBookingEmail } from '@/lib/api'

const CODE_LENGTH = 6
const RESEND_WAIT = 60

/** API'nin hata kodu → dil dosyasındaki açıklama (checkout.verify.errors). */
const ERRORS = {
  EMAIL_CODE_WRONG: 'wrong',
  EMAIL_CODE_EXPIRED: 'expired',
  EMAIL_CODE_LOCKED: 'locked',
  RATE_LIMITED: 'rateLimit',
} as const

/** Hesabı olmayan misafir, talebi göndermeden önce e-postasına gelen kodu yazar. 6. rakamda kendiliğinden doğrulanır. */
export default function EmailCodeDialog({
  email,
  ticket,
  sending,
  resendError,
  captcha,
  onResend,
  onVerified,
  onChangeEmail,
  onClose,
}: {
  email: string
  ticket: string
  /** Kod doğrulandı, talep gönderiliyor. */
  sending: boolean
  resendError: string
  captcha: ReactNode
  onResend: () => void
  onVerified: (proof: string) => void
  onChangeEmail: () => void
  onClose: () => void
}) {
  const t = useTranslations('checkout.verify')
  const common = useTranslations('common')
  const locale = useLocale()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [wait, setWait] = useState(RESEND_WAIT)
  const input = useRef<HTMLInputElement>(null)
  const busy = checking || sending

  // Her yeni kodda baştan başla.
  useEffect(() => {
    setCode('')
    setError('')
    setWait(RESEND_WAIT)
    input.current?.focus()
  }, [ticket])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(s => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  const verify = async (value: string) => {
    setError('')
    setChecking(true)
    try {
      onVerified(await verifyBookingEmail(ticket, value))
    } catch (e) {
      setCode('')
      if (e instanceof ApiError && locale === 'tr' && e.message) setError(e.message)
      else setError(t(`errors.${(e instanceof ApiError && ERRORS[e.code as keyof typeof ERRORS]) || 'network'}`))
      requestAnimationFrame(() => input.current?.focus())
    } finally {
      setChecking(false)
    }
  }

  return createPortal(
    // Kod beklenirken yanlışlıkla dışarı tıklamak pencereyi kapatmaz.
    <div className="sh-modal-overlay">
      <div className="sh-modal sh-co-code" role="dialog" aria-modal="true" aria-label={t('title')} onKeyDown={e => e.key === 'Escape' && !busy && onClose()}>
        <div className="sh-modal-head">
          <button type="button" className="sh-icon-btn" onClick={onClose} disabled={busy} aria-label={common('close')}>
            <X size={18} />
          </button>
          <h2>{t('title')}</h2>
          <span />
        </div>
        <div className="sh-modal-body">
          <p>{t.rich('text', { email, b: text => <b>{text}</b> })}</p>
          <input
            ref={input}
            className="sh-auth-input sh-auth-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            aria-label={t('label')}
            aria-invalid={!!error}
            readOnly={busy}
            value={code}
            onChange={e => {
              const next = e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH)
              if (next === code) return // 6 rakam doluyken fazladan yazılan
              setCode(next)
              if (next.length === CODE_LENGTH) void verify(next)
            }}
          />
          {busy ? (
            <p className="sh-co-code-busy" role="status">
              <Loader2 size={18} className="sh-spin" aria-hidden="true" /> {t(sending ? 'sending' : 'checking')}
            </p>
          ) : (
            (error || resendError) && (
              <p className="sh-co-err" role="alert">
                {error || resendError}
              </p>
            )
          )}
          {captcha}
          <p className="sh-co-code-links">
            <button type="button" className="sh-co-link" onClick={onResend} disabled={wait > 0 || busy}>
              {wait > 0 ? t('resendWait', { seconds: wait }) : t('resend')}
            </button>
            <button type="button" className="sh-co-link" onClick={onChangeEmail} disabled={busy}>
              {t('changeEmail')}
            </button>
          </p>
          <p className="sh-co-fine">{t('hint')}</p>
        </div>
      </div>
    </div>,
    document.body,
  )
}

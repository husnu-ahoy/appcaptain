'use client'

import { useLocale } from 'next-intl'
import { useTranslations } from 'next-intl'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { Loader2, X } from 'lucide-react'
import PhoneInput from '@/components/sh/PhoneInput'
import { useTurnstile } from '@/components/sh/Turnstile'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { requestGiftCard } from '@/lib/api'
import { countryName, internationalPhone, phoneFromStored } from '@/lib/phone'
import { supabase } from '@/lib/supabase'
import { GIFT_DESIGNS, GiftDesignCard, type GiftDesignId } from './giftDesigns'

/** Tutar çipleri ve serbest tutar sınırları (API ile aynı: 250–50.000 TL, tam sayı). */
const AMOUNTS = [500, 1000, 1500, 2000, 2500]
const MIN = 250
const MAX = 50_000
const MESSAGE_MAX = 300

const money = (n: number, locale: Locale) => `${n.toLocaleString(INTL_LOCALE[locale])} TL`
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * /hediye-karti: kart tasarımı, tutar, alıcı, kişisel mesaj, gönderen; "Ön izleme" kartı pencerede gösterir,
 * "Talep gönder" Ahoy ekibine ulaşır. Ödeme sitede alınmaz; ekip ödeme adımını ve kodu e-postayla iletir.
 */
export default function GiftCardForm() {
  const t = useTranslations('giftCard')
  const phoneT = useTranslations('phone')
  const locale = useLocale()
  const tl = (n: number) => money(n, locale)
  const ids = useId()
  const [design, setDesign] = useState<GiftDesignId>(GIFT_DESIGNS[0].id)
  const [amount, setAmount] = useState<number | null>(500)
  const [custom, setCustom] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [recipientEmail, setRecipientEmail] = useState('')
  const [message, setMessage] = useState('')
  const [senderName, setSenderName] = useState('')
  const [senderEmail, setSenderEmail] = useState('')
  const [senderPhone, setSenderPhone] = useState(() => phoneFromStored(''))
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState('')
  const [preview, setPreview] = useState(false)
  const captcha = useTurnstile('gift_card')

  // Giriş yapmış müşteri: gönderen adı ve e-postası hazır gelsin (boşsa).
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user
      if (!u) return
      const meta = (u.user_metadata ?? {}) as { full_name?: string; name?: string }
      setSenderEmail(prev => prev || u.email || '')
      setSenderName(prev => prev || meta.full_name || meta.name || '')
    })
  }, [])

  // Kullanıcı bir alanı düzeltince eski hata mesajı kalmasın.
  useEffect(() => {
    setError(null)
  }, [amount, custom, recipientName, recipientEmail, message, senderName, senderEmail, senderPhone])

  const customValue = custom.trim() === '' ? null : Number(custom.replace(/\D/g, ''))
  const finalAmount = customValue ?? amount
  const amountError =
    customValue !== null && (customValue < MIN || customValue > MAX) ? t('amountMustBeBetween', { MIN: tl(MIN), MAX: tl(MAX) }) : null

  function pick(value: number) {
    setAmount(value)
    setCustom('')
  }

  function validate(): string | null {
    if (!finalAmount) return t('chooseEnterAmount')
    if (amountError) return amountError
    if (recipientName.trim().length < 2) return t('enterRecipientsName')
    if (recipientEmail.trim() && !EMAIL.test(recipientEmail.trim())) return t('checkRecipientsEmailAddress')
    if (senderName.trim().length < 2) return t('enterName')
    if (!EMAIL.test(senderEmail.trim())) return t('checkEmailAddressWe')
    if (senderPhone.national.trim() && !internationalPhone(senderPhone)) return phoneT('invalid', { country: countryName(senderPhone.country, locale) })
    return null
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (state === 'sending') return
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    if (!captcha.check()) return
    setState('sending')
    setError(null)
    try {
      const ref = await requestGiftCard(
        {
          amount: finalAmount!,
          design,
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim() || undefined,
          message: message.trim() || undefined,
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          senderPhone: internationalPhone(senderPhone) ?? undefined,
        },
        captcha.token,
      )
      setReference(ref)
      setState('done')
    } catch (err) {
      setState('idle')
      setError(locale === 'tr' && err instanceof Error ? err.message : t('requestCouldNotBe'))
    } finally {
      captcha.reset()
    }
  }

  if (state === 'done') {
    return (
      <div className="sh-gc-done" role="status">
        <h2>{t('weHaveReceivedRequest')}</h2>
        <p>
          {t.rich('done', {
            amount: tl(finalAmount!),
            reference: reference ? t('doneReference', { reference }) : '',
            email: senderEmail.trim(),
            strong: c => <strong>{c}</strong>,
          })}
        </p>
        <p className="sh-gc-done-note">{t('noCardCodeCreated')}</p>
        <button
          type="button"
          className="sh-btn--white sh-gc-btn"
          onClick={() => {
            setState('idle')
            setReference('')
            setRecipientName('')
            setRecipientEmail('')
            setMessage('')
          }}
        >
          {t('requestAnotherCard')}
        </button>
      </div>
    )
  }

  return (
    <form className="sh-gc-form" onSubmit={submit} noValidate>
      <div className="sh-gc-head">
        <p className="sh-gc-q" id={`${ids}-design-label`}>
          {t('whichDesignDoLike')}
        </p>
      </div>
      <div className="sh-gc-designs" role="radiogroup" aria-labelledby={`${ids}-design-label`}>
        {GIFT_DESIGNS.map(d => {
          const on = design === d.id
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={t(`designs.${d.id}`)}
              className={`sh-gc-design${on ? ' is-on' : ''}`}
              onClick={() => setDesign(d.id)}
            >
              <GiftDesignCard id={d.id} sizes="(max-width: 640px) 50vw, 440px" />
            </button>
          )
        })}
      </div>

      <p className="sh-gc-q" id={`${ids}-amount-label`}>
        {t('chooseGiftCardAmount')}
      </p>
      <div className="sh-gc-chips" role="radiogroup" aria-labelledby={`${ids}-amount-label`}>
        {AMOUNTS.map(v => {
          const on = customValue === null && amount === v
          return (
            <button key={v} type="button" role="radio" aria-checked={on} className={`sh-gc-chip${on ? ' is-on' : ''}`} onClick={() => pick(v)}>
              {tl(v)}
            </button>
          )
        })}
      </div>

      <div className="sh-gc-or" aria-hidden="true">
        <span>{t('n')}</span>
      </div>

      <label className={`sh-gc-amount${amountError ? ' is-bad' : ''}`} htmlFor={`${ids}-custom`}>
        <span aria-hidden="true">₺</span>
        <input
          id={`${ids}-custom`}
          inputMode="numeric"
          autoComplete="off"
          placeholder={t('chooseOwnAmount')}
          aria-label={t('enterAnotherAmountTl')}
          value={custom}
          aria-invalid={amountError ? true : undefined}
          aria-describedby={amountError ? `${ids}-amount-err` : undefined}
          onChange={e => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
            setCustom(digits ? Number(digits).toLocaleString(INTL_LOCALE[locale]) : '')
          }}
        />
      </label>
      {amountError && (
        <p id={`${ids}-amount-err`} className="sh-gc-err">
          {amountError}
        </p>
      )}

      <p className="sh-gc-q">{t('whoGift')}</p>
      <div className="sh-gc-row">
        <input className="sh-gc-input" placeholder={t('recipientsName')} aria-label={t('recipientsName')} value={recipientName} maxLength={80} autoComplete="off" onChange={e => setRecipientName(e.target.value)} />
        <input
          className="sh-gc-input"
          type="email"
          inputMode="email"
          placeholder={t('recipientsEmailOptional')}
          aria-label={t('recipientsEmailOptional')}
          value={recipientEmail}
          maxLength={254}
          autoComplete="off"
          onChange={e => setRecipientEmail(e.target.value)}
        />
      </div>
      <p className="sh-gc-hint">{t('ifLeaveRecipientsEmail')}</p>

      <label className="sh-gc-q" htmlFor={`${ids}-msg`}>
        {t('addPersonalMessageOptional')}
      </label>
      <textarea id={`${ids}-msg`} className="sh-gc-textarea" value={message} maxLength={MESSAGE_MAX} onChange={e => setMessage(e.target.value)} />
      <p className="sh-gc-count">
        {message.length}/{MESSAGE_MAX}
      </p>

      <p className="sh-gc-q">{t('details')}</p>
      <div className="sh-gc-row">
        <input className="sh-gc-input" placeholder={t('name')} aria-label={t('name')} value={senderName} maxLength={80} autoComplete="name" onChange={e => setSenderName(e.target.value)} />
        <input className="sh-gc-input" type="email" inputMode="email" placeholder={t('email')} aria-label={t('email')} value={senderEmail} maxLength={254} autoComplete="email" onChange={e => setSenderEmail(e.target.value)} />
      </div>
      <div className="sh-gc-row sh-gc-row--half">
        <div>
          <label className="sh-gc-phone-label" htmlFor={`${ids}-phone`}>
            {t('phoneOptional')}
          </label>
          <PhoneInput id={`${ids}-phone`} className="sh-ph--box" optional value={senderPhone} onChange={setSenderPhone} />
        </div>
      </div>

      {captcha.widget}
      {error && (
        <p className="sh-gc-err sh-gc-err--form" role="alert">
          {error}
        </p>
      )}

      <div className="sh-gc-actions">
        <button type="button" className="sh-btn--white sh-gc-btn" onClick={() => setPreview(true)}>
          {t('preview')}
        </button>
        <button type="submit" className="sh-btn--navy sh-gc-btn" disabled={state === 'sending'}>
          {state === 'sending' && <Loader2 size={18} className="sh-gc-spin" aria-hidden="true" />}
          <span>{t('sendRequest')}</span>
        </button>
      </div>
      <p className="sh-gc-legal">{t('noPaymentTakenSite')}</p>

      {preview && (
        <GiftCardPreview
          design={design}
          amount={finalAmount && !amountError ? finalAmount : null}
          to={recipientName.trim()}
          from={senderName.trim()}
          message={message.trim()}
          onClose={() => setPreview(false)}
        />
      )}
    </form>
  )
}

/** "Ön izleme": alıcının göreceği kartın sayfa biçiminde önizlemesi (pencere). */
function GiftCardPreview({
  design,
  amount,
  to,
  from,
  message,
  onClose,
}: {
  design: GiftDesignId
  amount: number | null
  to: string
  from: string
  message: string
  onClose: () => void
}) {
  const t = useTranslations('giftCard')
  const locale = useLocale()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return createPortal(
    <div className="sh-modal-overlay" onClick={onClose}>
      <div className="sh-modal sh-gc-pv" role="dialog" aria-modal="true" aria-labelledby="gc-pv-title" onClick={e => e.stopPropagation()}>
        <div className="sh-gc-pv-top">
          <span>{t('preview')}</span>
          <button type="button" className="sh-icon-btn" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>
        <div className="sh-gc-pv-sheet">
          <Image src="/brand/ahoy-boat-horizontal.png" alt="AhoyBoat" width={1894} height={469} className="sh-gc-pv-logo" />
          <p className="sh-gc-pv-kicker">{t('ahoyboatGiftCard')}</p>
          <h2 id="gc-pv-title">{t('daySeaWaiting')}</h2>
          <div className="sh-gc-pv-grid">
            <div className="sh-gc-pv-how">
              <p>
                {t.rich('thisCardValidBoat', { b: c => <b>{c}</b> })}
              </p>
              <p>{t('cardCodeTermsUse')}</p>
            </div>
            {/* seçilen tasarım: tutar sol üstte, kod sol altta */}
            <GiftDesignCard id={design} sizes="(max-width: 640px) 90vw, 440px">
              <span className="sh-gc-pv-on">
                <span>{t('cardValue')}</span>
                <b>{amount ? money(amount, locale) : '— TL'}</b>
                <em>XXXX-XXXX-XXXX</em>
              </span>
            </GiftDesignCard>
          </div>
          <p className="sh-gc-pv-note">{t('codeCreatedAfterPayment')}</p>
          <p className="sh-gc-pv-greet">{to ? t('lovelySurprise', { to }) : t('lovelySurprise2')}</p>
          <p className="sh-gc-pv-text">{t('canBookAnyBoat')}</p>
          {message && <p className="sh-gc-pv-msg">{message}</p>}
          {from && <p className="sh-gc-pv-from">— {from}</p>}
        </div>
      </div>
    </div>,
    document.body,
  )
}

'use client'

import { useLocale } from 'next-intl'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import DolphinMascot from '@/components/sh/DolphinMascot'
import PhoneInput from '@/components/sh/PhoneInput'
import { useTurnstile } from '@/components/sh/Turnstile'
import { sendSupportMessage } from '@/lib/api'
import { countryName, internationalPhone, phoneFromStored } from '@/lib/phone'
import { supabase } from '@/lib/supabase'

/** Talebin konusu ekibin panelinde hep Türkçe yazar; sayfadaki adlar dil dosyasından gelir. */
const TICKET_TOPICS: Record<string, string> = { rezervasyon: 'Rezervasyon', odeme: 'Ödeme ve iade', kaptan: 'Tekne sahibi / kaptan', hediye: 'Hediye kartı', diger: 'Diğer' }

const topics = (t: Translate<'contact'>) => [
  { value: 'rezervasyon', label: t('topics.booking.label') },
  { value: 'odeme', label: t('topics.paymentRefund.label') },
  { value: 'kaptan', label: t('topics.boatOwnerCaptain.label') },
  { value: 'hediye', label: t('topics.giftCard.label') },
  { value: 'diger', label: t('topics.other.label') },
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MESSAGE_MAX = 2000

/** /iletisim formu: destek talebi açar (API: POST /admin/support/tickets, bot koruması "support"). */
export default function ContactForm() {
  const t = useTranslations('contact')
  const phoneT = useTranslations('phone')
  const locale = useLocale()
  const ids = useId()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState(() => phoneFromStored(''))
  const [topic, setTopic] = useState<string>('')
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState('')
  const captcha = useTurnstile('support')

  // Giriş yapmış müşteri: ad ve e-posta hazır gelsin (boşsa).
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user
      if (!u) return
      const meta = (u.user_metadata ?? {}) as { full_name?: string; name?: string }
      setEmail(prev => prev || u.email || '')
      setName(prev => prev || meta.full_name || meta.name || '')
    })
  }, [])

  useEffect(() => {
    setError(null)
  }, [name, email, phone, topic, message])

  function validate(): string | null {
    if (name.trim().length < 2) return t('enterName')
    if (!EMAIL.test(email.trim())) return t('checkEmailAddressWe')
    if (phone.national.trim() && !internationalPhone(phone)) return phoneT('invalid', { country: countryName(phone.country, locale) })
    if (!topic) return t('chooseTopic')
    if (message.trim().length < 10) return t('writeMessageLittleMore')
    return null
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (state === 'sending') return
    const problem = validate()
    if (problem) return setError(problem)
    if (!captcha.check()) return
    setState('sending')
    setError(null)
    try {
      const ref = await sendSupportMessage(
        {
          name: name.trim(),
          email: email.trim(),
          phone: internationalPhone(phone) ?? undefined,
          subject: `${TICKET_TOPICS[topic]} · İletişim formu`,
          message: message.trim(),
        },
        captcha.token,
      )
      setReference(ref)
      setState('done')
    } catch (err) {
      setState('idle')
      setError(locale === 'tr' && err instanceof Error ? err.message : t('messageCouldNotBe'))
    } finally {
      captcha.reset()
    }
  }

  if (state === 'done') {
    return (
      <div className="sh-ct-done" role="status">
        <DolphinMascot mood="happy" className="sh-ct-done-mascot" />
        <h3>{t('weHaveReceivedMessage')}</h3>
        <p>
          {reference ? t('requestNumber', { reference }) : ''}{' '}
          {t.rich('weWillReplyAs', { email: email.trim(), strong: c => <strong>{c}</strong> })}
        </p>
        <button
          type="button"
          className="sh-btn--white sh-ct-btn"
          onClick={() => {
            setState('idle')
            setReference('')
            setTopic('')
            setMessage('')
          }}
        >
          {t('writeNewMessage')}
        </button>
      </div>
    )
  }

  return (
    <form className="sh-ct-form" onSubmit={submit} noValidate>
      <div className="sh-ct-grid">
        <label className="sh-ct-field">
          <span>{t('fullName')}</span>
          <input value={name} maxLength={200} autoComplete="name" onChange={e => setName(e.target.value)} />
        </label>
        <label className="sh-ct-field">
          <span>{t('email')}</span>
          <input type="email" inputMode="email" value={email} maxLength={254} autoComplete="email" onChange={e => setEmail(e.target.value)} />
        </label>
        <div className="sh-ct-field">
          <span>
            <label htmlFor={`${ids}-phone`}>{t.rich('phoneOptional', { em: c => <em>{c}</em> })}</label>
          </span>
          <PhoneInput id={`${ids}-phone`} className="sh-ph--box" optional value={phone} onChange={setPhone} />
        </div>
        <label className="sh-ct-field">
          <span>{t('topic')}</span>
          <select value={topic} onChange={e => setTopic(e.target.value)} aria-describedby={`${ids}-topic-hint`}>
            <option value="" disabled>
              {t('choose')}
            </option>
            {topics(t).map(t => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="sh-ct-field">
        <span>{t('message')}</span>
        <textarea
          rows={6}
          value={message}
          maxLength={MESSAGE_MAX}
          placeholder={t('ifAboutBookingInclude')}
          onChange={e => setMessage(e.target.value)}
        />
        <small className="sh-ct-count">
          {message.length}/{MESSAGE_MAX}
        </small>
      </label>
      <p id={`${ids}-topic-hint`} className="sh-ct-note">
        {t('receiveReplyByEmail')}
      </p>
      {captcha.widget}
      {error && (
        <p className="sh-ct-err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="sh-btn--navy sh-ct-btn sh-ct-send" disabled={state === 'sending'}>
        {state === 'sending' && <Loader2 size={18} className="sh-ct-spin" aria-hidden="true" />}
        <span>{t('send')}</span>
      </button>
    </form>
  )
}

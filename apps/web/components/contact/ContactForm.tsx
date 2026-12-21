'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { sendSupportMessage } from '@/lib/api'
import { supabase } from '@/lib/supabase'

export const CONTACT_TOPICS = [
  { value: 'rezervasyon', label: 'Rezervasyon' },
  { value: 'odeme', label: 'Ödeme ve iade' },
  { value: 'kaptan', label: 'Tekne sahibi / kaptan' },
  { value: 'hediye', label: 'Hediye kartı' },
  { value: 'diger', label: 'Diğer' },
] as const

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MESSAGE_MAX = 2000

/** /iletisim formu: destek talebi açar (API: POST /admin/support/tickets, bot koruması "support"). */
export default function ContactForm() {
  const ids = useId()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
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
    if (name.trim().length < 2) return 'Adını yaz.'
    if (!EMAIL.test(email.trim())) return 'E-posta adresini kontrol et; sana buradan döneceğiz.'
    if (!topic) return 'Bir konu seç.'
    if (message.trim().length < 10) return 'Mesajını biraz daha ayrıntılı yaz (en az 10 karakter).'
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
    const topicLabel = CONTACT_TOPICS.find(t => t.value === topic)?.label ?? 'Diğer'
    try {
      const ref = await sendSupportMessage(
        {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          subject: `${topicLabel} · İletişim formu`,
          message: message.trim(),
        },
        captcha.token,
      )
      setReference(ref)
      setState('done')
    } catch (err) {
      setState('idle')
      setError(err instanceof Error ? err.message : 'Mesajın gönderilemedi. Lütfen biraz sonra tekrar dene.')
    } finally {
      captcha.reset()
    }
  }

  if (state === 'done') {
    return (
      <div className="sh-ct-done" role="status">
        <span className="sh-ct-done-ico" aria-hidden="true">
          <Check size={24} strokeWidth={2.4} />
        </span>
        <h3>Mesajın bize ulaştı</h3>
        <p>
          {reference ? `Talep numaran ${reference}. ` : ''}
          <strong>{email.trim()}</strong> adresine en kısa sürede dönüş yapacağız.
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
          Yeni mesaj yaz
        </button>
      </div>
    )
  }

  return (
    <form className="sh-ct-form" onSubmit={submit} noValidate>
      <div className="sh-ct-grid">
        <label className="sh-ct-field">
          <span>Ad soyad</span>
          <input value={name} maxLength={200} autoComplete="name" onChange={e => setName(e.target.value)} />
        </label>
        <label className="sh-ct-field">
          <span>E-posta</span>
          <input type="email" inputMode="email" value={email} maxLength={254} autoComplete="email" onChange={e => setEmail(e.target.value)} />
        </label>
        <label className="sh-ct-field">
          <span>
            Telefon <em>(isteğe bağlı)</em>
          </span>
          <input type="tel" inputMode="tel" value={phone} maxLength={20} autoComplete="tel" onChange={e => setPhone(e.target.value)} />
        </label>
        <label className="sh-ct-field">
          <span>Konu</span>
          <select value={topic} onChange={e => setTopic(e.target.value)} aria-describedby={`${ids}-topic-hint`}>
            <option value="" disabled>
              Seç
            </option>
            {CONTACT_TOPICS.map(t => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="sh-ct-field">
        <span>Mesajın</span>
        <textarea
          rows={6}
          value={message}
          maxLength={MESSAGE_MAX}
          placeholder="Rezervasyonla ilgiliyse tekne adını ve tarihi de yazarsan daha hızlı yardımcı oluruz."
          onChange={e => setMessage(e.target.value)}
        />
        <small className="sh-ct-count">
          {message.length}/{MESSAGE_MAX}
        </small>
      </label>
      <p id={`${ids}-topic-hint`} className="sh-ct-note">
        Yanıtı e-postanla alırsın. Talebin ekibimizin önüne bir destek kaydı olarak düşer; telefon numaranı yazarsan gerekirse seni ararız.
      </p>
      {captcha.widget}
      {error && (
        <p className="sh-ct-err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="sh-btn--navy sh-ct-btn sh-ct-send" disabled={state === 'sending'}>
        {state === 'sending' && <Loader2 size={18} className="sh-ct-spin" aria-hidden="true" />}
        <span>Gönder</span>
      </button>
    </form>
  )
}

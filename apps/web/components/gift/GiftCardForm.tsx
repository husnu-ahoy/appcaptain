'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import Image from 'next/image'
import { Check, Gift, Loader2 } from 'lucide-react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { requestGiftCard } from '@/lib/api'
import { supabase } from '@/lib/supabase'

/** Tutar çipleri ve serbest tutar sınırları (API ile aynı: 250–50.000 TL, tam sayı). */
const AMOUNTS = [500, 1000, 1500, 2000, 2500]
const MIN = 250
const MAX = 50_000
const MESSAGE_MAX = 300

const tl = (n: number) => `${n.toLocaleString('tr-TR')} TL`
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * /hediye-karti: tutar seçimi, alıcı, kişisel mesaj, gönderen ve canlı kart önizlemesi.
 * "Talep gönder" Ahoy ekibine ulaşır; ödeme sitede alınmaz, ekip ödeme adımını ve kodu e-postayla iletir.
 */
export default function GiftCardForm() {
  const ids = useId()
  const [amount, setAmount] = useState<number | null>(1000)
  const [custom, setCustom] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [recipientEmail, setRecipientEmail] = useState('')
  const [message, setMessage] = useState('')
  const [senderName, setSenderName] = useState('')
  const [senderEmail, setSenderEmail] = useState('')
  const [senderPhone, setSenderPhone] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState('')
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
    customValue !== null && (customValue < MIN || customValue > MAX) ? `Tutar ${tl(MIN)} ile ${tl(MAX)} arasında olmalı.` : null

  function pick(value: number) {
    setAmount(value)
    setCustom('')
  }

  function validate(): string | null {
    if (!finalAmount) return 'Bir tutar seç ya da yaz.'
    if (amountError) return amountError
    if (recipientName.trim().length < 2) return 'Alıcının adını yaz.'
    if (recipientEmail.trim() && !EMAIL.test(recipientEmail.trim())) return 'Alıcının e-posta adresini kontrol et.'
    if (senderName.trim().length < 2) return 'Adını yaz.'
    if (!EMAIL.test(senderEmail.trim())) return 'E-posta adresini kontrol et; ödeme bilgilerini buraya göndereceğiz.'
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
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim() || undefined,
          message: message.trim() || undefined,
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          senderPhone: senderPhone.trim() || undefined,
        },
        captcha.token,
      )
      setReference(ref)
      setState('done')
    } catch (err) {
      setState('idle')
      setError(err instanceof Error ? err.message : 'Talebin gönderilemedi. Lütfen biraz sonra tekrar dene.')
    } finally {
      captcha.reset()
    }
  }

  const preview = (
    <GiftCardPreview amount={finalAmount && !amountError ? finalAmount : null} to={recipientName} from={senderName} message={message} />
  )

  if (state === 'done') {
    return (
      <div className="sh-gc-layout">
        <div className="sh-gc-done" role="status">
          <span className="sh-gc-done-ico" aria-hidden="true">
            <Check size={26} strokeWidth={2.2} />
          </span>
          <h2>Talebin bize ulaştı</h2>
          <p>
            {tl(finalAmount!)} tutarındaki hediye kartı talebini aldık{reference ? ` (talep no ${reference})` : ''}. Ödeme adımını ve kart
            kodunu <strong>{senderEmail.trim()}</strong> adresine e-postayla ileteceğiz.
          </p>
          <p className="sh-gc-done-note">Ödeme tamamlanmadan kart kodu oluşturulmaz. Siteden herhangi bir ödeme alınmadı.</p>
          <button
            type="button"
            className="sh-btn--white sh-gc-again"
            onClick={() => {
              setState('idle')
              setReference('')
              setRecipientName('')
              setRecipientEmail('')
              setMessage('')
            }}
          >
            Yeni bir kart iste
          </button>
        </div>
        <aside className="sh-gc-side">{preview}</aside>
      </div>
    )
  }

  return (
    <div className="sh-gc-layout">
      <form className="sh-gc-form" onSubmit={submit} noValidate>
        <fieldset className="sh-gc-block">
          <legend>Tutarı seç</legend>
          <div className="sh-gc-chips" role="radiogroup" aria-label="Hediye kartı tutarı">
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
            <span>veya</span>
          </div>
          <label className="sh-gc-field" htmlFor={`${ids}-custom`}>
            <span>Başka bir tutar</span>
            <div className={`sh-gc-amount${amountError ? ' is-bad' : ''}`}>
              <input
                id={`${ids}-custom`}
                inputMode="numeric"
                autoComplete="off"
                placeholder={`${MIN.toLocaleString('tr-TR')} – ${MAX.toLocaleString('tr-TR')}`}
                value={custom}
                aria-invalid={amountError ? true : undefined}
                aria-describedby={amountError ? `${ids}-amount-err` : undefined}
                onChange={e => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
                  setCustom(digits ? Number(digits).toLocaleString('tr-TR') : '')
                }}
              />
              <b>TL</b>
            </div>
            {amountError && (
              <small id={`${ids}-amount-err`} className="sh-gc-err">
                {amountError}
              </small>
            )}
          </label>
        </fieldset>

        <fieldset className="sh-gc-block">
          <legend>Kime?</legend>
          <div className="sh-gc-row">
            <label className="sh-gc-field">
              <span>Alıcının adı</span>
              <input value={recipientName} maxLength={80} autoComplete="off" onChange={e => setRecipientName(e.target.value)} />
            </label>
            <label className="sh-gc-field">
              <span>
                Alıcının e-postası <em>(isteğe bağlı)</em>
              </span>
              <input type="email" inputMode="email" value={recipientEmail} maxLength={254} autoComplete="off" onChange={e => setRecipientEmail(e.target.value)} />
            </label>
          </div>
          <p className="sh-gc-hint">Boş bırakırsan kart kodunu sana göndeririz; dilediğin gibi iletirsin.</p>
          <label className="sh-gc-field">
            <span>
              Kişisel mesaj <em>(isteğe bağlı)</em>
            </span>
            <textarea
              rows={3}
              value={message}
              maxLength={MESSAGE_MAX}
              placeholder="Örneğin: İyi ki doğdun! Bu yaz denizde görüşelim."
              onChange={e => setMessage(e.target.value)}
            />
            <small className="sh-gc-count">
              {message.length}/{MESSAGE_MAX}
            </small>
          </label>
        </fieldset>

        <fieldset className="sh-gc-block">
          <legend>Senin bilgilerin</legend>
          <div className="sh-gc-row">
            <label className="sh-gc-field">
              <span>Adın</span>
              <input value={senderName} maxLength={80} autoComplete="name" onChange={e => setSenderName(e.target.value)} />
            </label>
            <label className="sh-gc-field">
              <span>E-postan</span>
              <input type="email" inputMode="email" value={senderEmail} maxLength={254} autoComplete="email" onChange={e => setSenderEmail(e.target.value)} />
            </label>
          </div>
          <label className="sh-gc-field sh-gc-field--half">
            <span>
              Telefon <em>(isteğe bağlı)</em>
            </span>
            <input type="tel" inputMode="tel" value={senderPhone} maxLength={20} autoComplete="tel" onChange={e => setSenderPhone(e.target.value)} />
          </label>
        </fieldset>

        <div className="sh-gc-mobile-preview">{preview}</div>

        <div className="sh-gc-submit">
          {captcha.widget}
          {error && (
            <p className="sh-gc-err sh-gc-err--form" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="sh-btn--navy sh-gc-send" disabled={state === 'sending'}>
            {state === 'sending' ? <Loader2 size={18} className="sh-gc-spin" aria-hidden="true" /> : <Gift size={18} aria-hidden="true" />}
            <span>{finalAmount && !amountError ? `${tl(finalAmount)} için talep gönder` : 'Talep gönder'}</span>
          </button>
          <p className="sh-gc-legal">Şu an siteden ödeme alınmıyor. Talebinden sonra ödeme adımını ve kart kodunu Ahoy ekibi e-postayla iletir.</p>
        </div>
      </form>

      <aside className="sh-gc-side" aria-label="Kart önizlemesi">
        {preview}
      </aside>
    </div>
  )
}

/** Canlı kart önizlemesi: lacivert kart, Ahoy logosu, tutar, alıcı ve mesaj. */
function GiftCardPreview({ amount, to, from, message }: { amount: number | null; to: string; from: string; message: string }) {
  return (
    <figure className="sh-gc-preview">
      <div className="sh-gc-card">
        <svg className="sh-gc-card-waves" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 70 C 50 50, 100 90, 150 70 S 250 50, 300 70 S 375 90, 400 72 L400 120 L0 120 Z" />
          <path d="M0 92 C 60 76, 110 108, 170 92 S 280 76, 330 92 S 385 104, 400 96 L400 120 L0 120 Z" />
        </svg>
        <div className="sh-gc-card-top">
          <Image src="/brand/ahoy-boat-horizontal-light.png" alt="Ahoy Boat" width={1894} height={469} className="sh-gc-card-logo" />
          <span>Hediye kartı</span>
        </div>
        <p className="sh-gc-card-amount">{amount ? tl(amount) : '— TL'}</p>
        <p className="sh-gc-card-to">{to.trim() ? `${to.trim()} için` : 'Sevdiğin biri için'}</p>
      </div>
      {(message.trim() || from.trim()) && (
        <figcaption className="sh-gc-note">
          {message.trim() && <p>“{message.trim()}”</p>}
          {from.trim() && <span>— {from.trim()}</span>}
        </figcaption>
      )}
    </figure>
  )
}

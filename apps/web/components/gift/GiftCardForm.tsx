'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { Check, Loader2, X } from 'lucide-react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { requestGiftCard } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { GIFT_DESIGNS, GiftDesignCard, type GiftDesignId } from './giftDesigns'

/** Tutar çipleri ve serbest tutar sınırları (API ile aynı: 250–50.000 TL, tam sayı). */
const AMOUNTS = [500, 1000, 1500, 2000, 2500]
const MIN = 250
const MAX = 50_000
const MESSAGE_MAX = 300

const tl = (n: number) => `${n.toLocaleString('tr-TR')} TL`
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * /hediye-karti: kart tasarımı, tutar, alıcı, kişisel mesaj, gönderen; "Ön izleme" kartı pencerede gösterir,
 * "Talep gönder" Ahoy ekibine ulaşır. Ödeme sitede alınmaz; ekip ödeme adımını ve kodu e-postayla iletir.
 */
export default function GiftCardForm() {
  const ids = useId()
  const [design, setDesign] = useState<GiftDesignId>(GIFT_DESIGNS[0].id)
  const [amount, setAmount] = useState<number | null>(500)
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
          design,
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

  if (state === 'done') {
    return (
      <div className="sh-gc-done" role="status">
        <span className="sh-gc-done-ico" aria-hidden="true">
          <Check size={28} strokeWidth={2.4} />
        </span>
        <h2>Talebin bize ulaştı</h2>
        <p>
          {tl(finalAmount!)} tutarındaki hediye kartı talebini aldık{reference ? ` (talep no ${reference})` : ''}. Ödeme adımını ve kart kodunu{' '}
          <strong>{senderEmail.trim()}</strong> adresine e-postayla ileteceğiz.
        </p>
        <p className="sh-gc-done-note">Ödeme tamamlanmadan kart kodu oluşturulmaz. Siteden herhangi bir ödeme alınmadı.</p>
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
          Yeni bir kart iste
        </button>
      </div>
    )
  }

  return (
    <form className="sh-gc-form" onSubmit={submit} noValidate>
      <div className="sh-gc-head">
        <p className="sh-gc-q" id={`${ids}-design-label`}>
          Hangi tasarımı beğendin?
        </p>
        <DolphinMascot className="sh-gc-mascot" />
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
              aria-label={d.label}
              className={`sh-gc-design${on ? ' is-on' : ''}`}
              onClick={() => setDesign(d.id)}
            >
              <GiftDesignCard id={d.id} sizes="(max-width: 640px) 50vw, 440px" />
            </button>
          )
        })}
      </div>

      <p className="sh-gc-q" id={`${ids}-amount-label`}>
        Hediye kartının tutarını seç:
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
        <span>veya</span>
      </div>

      <label className={`sh-gc-amount${amountError ? ' is-bad' : ''}`} htmlFor={`${ids}-custom`}>
        <span aria-hidden="true">₺</span>
        <input
          id={`${ids}-custom`}
          inputMode="numeric"
          autoComplete="off"
          placeholder="TUTARI SEN BELİRLE…"
          aria-label="Başka bir tutar yaz (TL)"
          value={custom}
          aria-invalid={amountError ? true : undefined}
          aria-describedby={amountError ? `${ids}-amount-err` : undefined}
          onChange={e => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
            setCustom(digits ? Number(digits).toLocaleString('tr-TR') : '')
          }}
        />
      </label>
      {amountError && (
        <p id={`${ids}-amount-err`} className="sh-gc-err">
          {amountError}
        </p>
      )}

      <p className="sh-gc-q">Kime hediye ediyorsun?</p>
      <div className="sh-gc-row">
        <input className="sh-gc-input" placeholder="Alıcının adı" aria-label="Alıcının adı" value={recipientName} maxLength={80} autoComplete="off" onChange={e => setRecipientName(e.target.value)} />
        <input
          className="sh-gc-input"
          type="email"
          inputMode="email"
          placeholder="Alıcının e-postası (isteğe bağlı)"
          aria-label="Alıcının e-postası (isteğe bağlı)"
          value={recipientEmail}
          maxLength={254}
          autoComplete="off"
          onChange={e => setRecipientEmail(e.target.value)}
        />
      </div>
      <p className="sh-gc-hint">Alıcının e-postasını boş bırakırsan kart kodunu sana göndeririz; dilediğin gibi iletirsin.</p>

      <label className="sh-gc-q" htmlFor={`${ids}-msg`}>
        Kişisel bir mesaj ekle (isteğe bağlı)
      </label>
      <textarea id={`${ids}-msg`} className="sh-gc-textarea" value={message} maxLength={MESSAGE_MAX} onChange={e => setMessage(e.target.value)} />
      <p className="sh-gc-count">
        {message.length}/{MESSAGE_MAX}
      </p>

      <p className="sh-gc-q">Senin bilgilerin</p>
      <div className="sh-gc-row">
        <input className="sh-gc-input" placeholder="Adın" aria-label="Adın" value={senderName} maxLength={80} autoComplete="name" onChange={e => setSenderName(e.target.value)} />
        <input className="sh-gc-input" type="email" inputMode="email" placeholder="E-postan" aria-label="E-postan" value={senderEmail} maxLength={254} autoComplete="email" onChange={e => setSenderEmail(e.target.value)} />
      </div>
      <div className="sh-gc-row sh-gc-row--half">
        <input className="sh-gc-input" type="tel" inputMode="tel" placeholder="Telefon (isteğe bağlı)" aria-label="Telefon (isteğe bağlı)" value={senderPhone} maxLength={20} autoComplete="tel" onChange={e => setSenderPhone(e.target.value)} />
      </div>

      {captcha.widget}
      {error && (
        <p className="sh-gc-err sh-gc-err--form" role="alert">
          {error}
        </p>
      )}

      <div className="sh-gc-actions">
        <button type="button" className="sh-btn--white sh-gc-btn" onClick={() => setPreview(true)}>
          Ön izleme
        </button>
        <button type="submit" className="sh-btn--navy sh-gc-btn" disabled={state === 'sending'}>
          {state === 'sending' && <Loader2 size={18} className="sh-gc-spin" aria-hidden="true" />}
          <span>Talep gönder</span>
        </button>
      </div>
      <p className="sh-gc-legal">Şu an siteden ödeme alınmıyor. Talebinden sonra ödeme adımını ve kart kodunu AhoyBoat ekibi e-postayla iletir.</p>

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
          <span>Ön izleme</span>
          <button type="button" className="sh-icon-btn" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>
        <div className="sh-gc-pv-sheet">
          <Image src="/brand/ahoy-boat-horizontal.png" alt="AhoyBoat" width={1894} height={469} className="sh-gc-pv-logo" />
          <p className="sh-gc-pv-kicker">AhoyBoat Hediye Kartı</p>
          <h2 id="gc-pv-title">Denizde unutulmaz bir gün için yer ayırt</h2>
          <div className="sh-gc-pv-grid">
            <div className="sh-gc-pv-how">
              <p>
                Bu kart AhoyBoat’taki <b>tekne kiralamalarında ve deniz deneyimlerinde</b> geçerlidir.
              </p>
              <p>Kart kodu ve kullanım koşulları ödeme tamamlandığında e-postayla iletilir. İyi seyirler!</p>
            </div>
            {/* seçilen tasarım: tutar sol üstte, kod sol altta */}
            <GiftDesignCard id={design} sizes="(max-width: 640px) 90vw, 440px">
              <span className="sh-gc-pv-on">
                <span>Kart değeri</span>
                <b>{amount ? tl(amount) : '— TL'}</b>
                <em>XXXX-XXXX-XXXX</em>
              </span>
            </GiftDesignCard>
          </div>
          <p className="sh-gc-pv-note">Kod ödemeden sonra oluşturulur.</p>
          <p className="sh-gc-pv-greet">{to ? `${to}, güzel bir sürpriz!` : 'Güzel bir sürpriz!'}</p>
          <p className="sh-gc-pv-text">AhoyBoat’ta dilediğin tekne ya da deniz deneyimi için rezervasyon yapabilirsin.</p>
          {message && <p className="sh-gc-pv-msg">{message}</p>}
          {from && <p className="sh-gc-pv-from">— {from}</p>}
        </div>
      </div>
    </div>,
    document.body,
  )
}

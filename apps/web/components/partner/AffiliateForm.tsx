'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { useTurnstile } from '@/components/sh/Turnstile'
import { sendSupportMessage } from '@/lib/api'

const CHANNELS = ['Instagram', 'YouTube', 'TikTok', 'Blog ya da site', 'Şirket', 'Diğer'] as const
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NOTE_MAX = 1000

/**
 * Tanıtım ortaklığı kaydı. Ayrı bir ortak hesabı ya da bağlantı takibi henüz yok: kayıt, yönetim panelindeki
 * destek taleplerine "Tanıtım ortağı kaydı" konusuyla düşer, kaydolana onay e-postası gider (iletişim formuyla aynı uç).
 */
export default function AffiliateForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [channel, setChannel] = useState<string>('')
  const [link, setLink] = useState('')
  const [note, setNote] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState('')
  const captcha = useTurnstile('support')

  useEffect(() => {
    setError(null)
  }, [name, email, channel, link, note])

  function validate(): string | null {
    if (name.trim().length < 2) return 'Adını yaz.'
    if (!EMAIL.test(email.trim())) return 'E-posta adresini kontrol et; sana buradan döneceğiz.'
    if (!channel) return 'Nerede paylaşım yaptığını seç.'
    if (link.trim().length < 3) return 'Profilinin ya da sitenin adresini yaz.'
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
          subject: `Tanıtım ortağı kaydı · ${channel}`,
          message: [`Kanal: ${channel}`, `Adres: ${link.trim()}`, `Not: ${note.trim() || 'yok'}`].join('\n'),
        },
        captcha.token,
      )
      setReference(ref)
      setState('done')
    } catch (err) {
      setState('idle')
      setError(err instanceof Error ? err.message : 'Kaydın gönderilemedi. Lütfen biraz sonra tekrar dene.')
    } finally {
      captcha.reset()
    }
  }

  if (state === 'done') {
    return (
      <div className="sh-af-done" role="status">
        <DolphinMascot mood="happy" className="sh-af-done-dolphin" />
        <h2>Ahoy! Kaydın bize ulaştı</h2>
        <p>
          {reference ? `Kayıt numaran ${reference}. ` : ''}Ekibimiz kanalına bakıp çalışma koşullarını <strong>{email.trim()}</strong> adresine yazacak.
        </p>
      </div>
    )
  }

  return (
    <form className="sh-af-form" onSubmit={submit} noValidate>
      <h2>Kaydol</h2>
      <p className="sh-af-form-sub">Ücretsiz. Koşulları görmeden hiçbir şeye söz vermiş olmazsın.</p>
      <label className="sh-ct-field">
        <span>Ad soyad</span>
        <input value={name} maxLength={200} autoComplete="name" onChange={e => setName(e.target.value)} />
      </label>
      <label className="sh-ct-field">
        <span>E-posta</span>
        <input type="email" inputMode="email" value={email} maxLength={254} autoComplete="email" onChange={e => setEmail(e.target.value)} />
      </label>
      <fieldset className="sh-af-channels">
        <legend>Nerede paylaşıyorsun?</legend>
        <div>
          {CHANNELS.map(c => (
            <label key={c}>
              <input type="radio" name="kanal" value={c} checked={channel === c} onChange={() => setChannel(c)} />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="sh-ct-field">
        <span>Profil ya da site adresi</span>
        <input value={link} maxLength={300} autoCapitalize="none" spellCheck={false} placeholder="@kullaniciadi ya da siteadresi.com" onChange={e => setLink(e.target.value)} />
      </label>
      <label className="sh-ct-field">
        <span>
          Kendinden bahset <em>(isteğe bağlı)</em>
        </span>
        <textarea rows={2} value={note} maxLength={NOTE_MAX} onChange={e => setNote(e.target.value)} />
      </label>
      {captcha.widget}
      {error && (
        <p className="sh-ct-err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="sh-btn--navy sh-ct-btn sh-af-send" disabled={state === 'sending'}>
        {state === 'sending' && <Loader2 size={18} className="sh-ct-spin" aria-hidden="true" />}
        <span>Tanıtım ortağı ol</span>
      </button>
      <p className="sh-af-legal">
        Bilgilerini yalnızca başvurunu değerlendirmek için kullanırız. <Link href="/gizlilik">Gizlilik ve KVKK</Link>
      </p>
    </form>
  )
}

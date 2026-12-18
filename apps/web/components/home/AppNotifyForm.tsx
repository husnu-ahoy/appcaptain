'use client'

import { useState, type FormEvent } from 'react'
import { BellRing, Loader2, MailCheck, Send } from 'lucide-react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { subscribeEmail } from '@/lib/api'

/**
 * /uygulama: "Uygulama çıkınca haber ver" — e-posta adresi alınır (API: /public/subscribe, liste "app").
 * Otomatik e-posta gönderilmez; liste uygulama çıkınca elle kullanılır.
 */
export default function AppNotifyForm() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const captcha = useTurnstile('subscribe', { appearance: 'interaction-only' })

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (state === 'sending' || !captcha.check()) return
    setState('sending')
    setError(null)
    try {
      await subscribeEmail(email, 'app', captcha.token)
      setState('done')
      setEmail('')
    } catch (err) {
      setState('idle')
      setError(err instanceof Error ? err.message : 'Kayıt alınamadı. Lütfen biraz sonra tekrar dene.')
    } finally {
      captcha.reset()
    }
  }

  return (
    <section className="sh-ap-notify" aria-labelledby="ap-notify-title">
      <div className="sh-container">
        <div className="sh-ap-notify-box">
          <span className="sh-ap-notify-ico" aria-hidden="true">
            {state === 'done' ? <MailCheck size={26} strokeWidth={1.8} /> : <BellRing size={26} strokeWidth={1.8} />}
          </span>
          <div className="sh-ap-notify-copy">
            <h2 id="ap-notify-title">{state === 'done' ? 'Teşekkürler, haber vereceğiz.' : 'Uygulama çıkınca haber verelim'}</h2>
            <p>
              {state === 'done'
                ? 'Uygulama App Store ve Google Play’de yayınlandığında e-postanla ilk sen öğreneceksin.'
                : 'E-posta adresini bırak; uygulama yayınlanınca tek bir e-postayla haber verelim. Spam yok.'}
            </p>
          </div>
          {state !== 'done' && (
            <form className="sh-ap-notify-form" onSubmit={submit} noValidate={false}>
              <input
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="E-posta adresin"
                aria-label="E-posta adresin"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
              <button type="submit" disabled={state === 'sending'} aria-label="Haber ver">
                {state === 'sending' ? <Loader2 size={20} className="sh-ap-spin" aria-hidden="true" /> : <Send size={20} aria-hidden="true" />}
                <span>Haber ver</span>
              </button>
              {captcha.widget}
              {error && (
                <p className="sh-ap-notify-error" role="alert">
                  {error}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

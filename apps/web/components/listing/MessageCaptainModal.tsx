'use client'

import Link from '@/i18n/Link'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleCheck, Loader2, ShieldCheck, X } from 'lucide-react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { sendBoatMessage } from '@/lib/api'
import LeakNote, { leakCodeOf, useLeakWarning } from '@/components/inbox/LeakNote'
import HostAvatar from './HostAvatar'

const MAX = 2000

const PROMPTS = ['available', 'included', 'route', 'pets'] as const

interface Props {
  boatId: string
  boatTitle: string
  hostName: string
  hostAvatar: string | null
  onClose: () => void
  /** Oturum düşmüşse giriş penceresini açmak için. */
  onAuthRequired: () => void
}

/** İlan sayfasından kaptana ilk mesaj. Yanıtlar /mesajlarim sayfasında görünür. */
export default function MessageCaptainModal({ boatId, boatTitle, hostName, hostAvatar, onClose, onAuthRequired }: Props) {
  const t = useTranslations('listing.message')
  const common = useTranslations('common')
  const leakT = useTranslations('leak')
  const locale = useLocale()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentId, setSentId] = useState<string | null>(null)
  // İlk mesaj yeni bir konuşma açar; API'de TURNSTILE_SECRET_KEY varsa anahtarsız mesaj reddedilir.
  const captcha = useTurnstile('captain_message')
  const leak = useLeakWarning(text)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const send = async () => {
    const content = text.trim()
    if (!content || sending) return
    if (!captcha.check()) return
    setSending(true)
    setError(null)
    try {
      const { conversationId } = await sendBoatMessage(boatId, content, captcha.token)
      setSentId(conversationId)
    } catch (e) {
      if (e instanceof Error && e.message === 'AUTH') {
        onAuthRequired()
        return
      }
      // API'nin açıklaması Türkçedir; öteki dilde genel mesaj gösterilir.
      const leak = leakCodeOf(e)
      setError(leak ? leakT(leak) : locale === 'tr' && e instanceof Error ? e.message : t('error'))
    } finally {
      setSending(false)
      captcha.reset() // anahtar tek kullanımlık
    }
  }

  const addPrompt = (p: string) => setText(old => (old.trim() ? `${old.trim()}\n${p}` : p))

  return createPortal(
    <div className="sh-modal-overlay" onClick={onClose}>
      <div className="sh-modal sh-msg" role="dialog" aria-modal="true" aria-labelledby="msg-title" onClick={e => e.stopPropagation()}>
        <div className="sh-share-top">
          <button type="button" className="sh-icon-btn" onClick={onClose} aria-label={common('close')}>
            <X size={18} />
          </button>
        </div>

        {sentId ? (
          <div className="sh-msg-body sh-msg-done">
            <span className="sh-msg-done-ico">
              <CircleCheck size={30} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <h2 id="msg-title">{t('sent', { name: hostName })}</h2>
            <p>{t('sentText')}</p>
            <div className="sh-msg-actions">
              <Link href={`/mesajlarim?c=${sentId}`} className="sh-btn sh-btn--navy">
                {t('goMessages')}
              </Link>
              <button type="button" className="sh-ld-outline" onClick={onClose}>
                {common('close')}
              </button>
            </div>
          </div>
        ) : (
          <form
            className="sh-msg-body"
            onSubmit={e => {
              e.preventDefault()
              void send()
            }}
          >
            <div className="sh-msg-host">
              <HostAvatar name={hostName} src={hostAvatar} size={56} />
              <span>
                <h2 id="msg-title">{t('title', { name: hostName })}</h2>
                <small>{boatTitle}</small>
              </span>
            </div>

            <p className="sh-msg-label">{t('quick')}</p>
            <div className="sh-msg-prompts">
              {PROMPTS.map(key => (
                <button key={key} type="button" onClick={() => addPrompt(t(`prompts.${key}`))}>
                  {t(`prompts.${key}`)}
                </button>
              ))}
            </div>

            <label className="sh-msg-field">
              <span className="sr-only">{t('field')}</span>
              <textarea
                value={text}
                onChange={e => {
                  setText(e.target.value.slice(0, MAX))
                  setError(null)
                }}
                rows={6}
                autoFocus
                placeholder={t('placeholder', { name: hostName })}
              />
              <small>
                {text.length}/{MAX}
              </small>
            </label>

            {captcha.widget}

            {error && <p className="sh-auth-error">{error}</p>}
            {!error && <LeakNote code={leak} />}

            <p className="sh-msg-safe">
              <ShieldCheck size={18} strokeWidth={1.8} aria-hidden="true" />
              {t('safe')}
            </p>

            <button type="submit" className="sh-btn sh-btn--navy sh-msg-send" disabled={!text.trim() || sending}>
              {sending ? <Loader2 size={18} className="sh-auth-spin" aria-hidden="true" /> : t('send')}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  )
}

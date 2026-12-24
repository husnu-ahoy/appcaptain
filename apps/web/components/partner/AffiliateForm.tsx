'use client'

import { useLocale } from 'next-intl'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import Link from '@/i18n/Link'
import { useEffect, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { useTurnstile } from '@/components/sh/Turnstile'
import { requestAffiliate } from '@/lib/api'

/** value: ekibe giden kayıt, her dilde Türkçe. */
const channels = (t: Translate<'affiliate'>) => [
  { value: 'Instagram', label: 'Instagram' },
  { value: 'YouTube', label: 'YouTube' },
  { value: 'TikTok', label: 'TikTok' },
  { value: 'Blog ya da site', label: t('channels.blogWebsite.label') },
  { value: 'Şirket', label: t('channels.company.label') },
  { value: 'Diğer', label: t('channels.other.label') },
]
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NOTE_MAX = 1000

/**
 * Tanıtım ortaklığı kaydı. Ayrı bir ortak hesabı ya da bağlantı takibi henüz yok: kayıt, yönetim panelinde
 * "Yeni kayıtlar" sayfasına düşer, ekibe ve kaydolana e-posta gider.
 */
export default function AffiliateForm() {
  const t = useTranslations('affiliate')
  const locale = useLocale()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [channel, setChannel] = useState<string>('')
  const [link, setLink] = useState('')
  const [note, setNote] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState('')
  const captcha = useTurnstile('affiliate')

  useEffect(() => {
    setError(null)
  }, [name, email, channel, link, note])

  function validate(): string | null {
    if (name.trim().length < 2) return t('enterName')
    if (!EMAIL.test(email.trim())) return t('checkEmailAddressWe')
    if (!channel) return t('chooseWhereShareContent')
    if (link.trim().length < 3) return t('enterAddressProfileWebsite')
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
      const ref = await requestAffiliate(
        { name: name.trim(), email: email.trim(), channel, link: link.trim(), note: note.trim() },
        captcha.token,
      )
      setReference(ref)
      setState('done')
    } catch (err) {
      setState('idle')
      setError(locale === 'tr' && err instanceof Error ? err.message : t('signUpCouldNot'))
    } finally {
      captcha.reset()
    }
  }

  if (state === 'done') {
    return (
      <div className="sh-af-done" role="status">
        <DolphinMascot mood="happy" className="sh-af-done-dolphin" />
        <h2>{t('ahoyWeHaveReceived')}</h2>
        <p>
          {reference ? t('signUpNumber', { reference }) : ''}{' '}
          {t.rich('ourTeamWillLook', { email: email.trim(), strong: c => <strong>{c}</strong> })}
        </p>
      </div>
    )
  }

  return (
    <form className="sh-af-form" onSubmit={submit} noValidate>
      <h2>{t('signUp')}</h2>
      <p className="sh-af-form-sub">{t('freeCommitNothingBefore')}</p>
      <label className="sh-ct-field">
        <span>{t('fullName')}</span>
        <input value={name} maxLength={200} autoComplete="name" onChange={e => setName(e.target.value)} />
      </label>
      <label className="sh-ct-field">
        <span>{t('email')}</span>
        <input type="email" inputMode="email" value={email} maxLength={254} autoComplete="email" onChange={e => setEmail(e.target.value)} />
      </label>
      <fieldset className="sh-af-channels">
        <legend>{t('whereDoShareContent')}</legend>
        <div>
          {channels(t).map(c => (
            <label key={c.value}>
              <input type="radio" name="kanal" value={c.value} checked={channel === c.value} onChange={() => setChannel(c.value)} />
              <span>{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="sh-ct-field">
        <span>{t('profileWebsiteAddress')}</span>
        <input value={link} maxLength={300} autoCapitalize="none" spellCheck={false} placeholder={t('usernameYourwebsiteCom')} onChange={e => setLink(e.target.value)} />
      </label>
      <label className="sh-ct-field">
        <span>
          {t.rich('tellUsAboutYourself', { em: c => <em>{c}</em> })}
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
        <span>{t('becomeAffiliate')}</span>
      </button>
      <p className="sh-af-legal">
        {t.rich('weUseDetailsOnly', { link: c => <Link href="/gizlilik">{c}</Link> })}
      </p>
    </form>
  )
}

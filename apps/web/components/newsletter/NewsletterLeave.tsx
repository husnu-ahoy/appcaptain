'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import Link from '@/i18n/Link'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { leaveNewsletter } from '@/lib/api'

type State = 'ask' | 'sending' | 'done' | 'invalid' | 'error'

/** Ayrılma düğmeyle olur: e-posta programlarının bağlantıyı önceden açması kimseyi listeden çıkarmasın. */
export default function NewsletterLeave({ code }: { code: string }) {
  const t = useTranslations('newsletterLeave')
  const [state, setState] = useState<State>('ask')

  async function leave() {
    setState('sending')
    try {
      setState((await leaveNewsletter(code)) ? 'done' : 'invalid')
    } catch {
      setState('error')
    }
  }

  const view = state === 'done' || state === 'invalid' ? state : 'ask'
  return (
    <section className="sh-nlx" aria-labelledby="nlx-title">
      <DolphinMascot mood={view === 'ask' ? 'wave' : 'sad'} className="sh-nlx-art" />
      <div role="status">
        <h1 id="nlx-title">{t(`${view}.title`)}</h1>
        <p>{t(`${view}.text`)}</p>
      </div>
      {view === 'ask' ? (
        <button type="button" className="sh-btn sh-btn--navy" onClick={() => void leave()} disabled={state === 'sending'}>
          {t('ask.button')}
        </button>
      ) : (
        <Link href="/" className="sh-btn sh-btn--navy">
          {t('home')}
        </Link>
      )}
      {state === 'error' && (
        <p className="sh-nlx-error" role="alert">
          {t('error')}
        </p>
      )}
    </section>
  )
}

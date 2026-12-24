'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useState, type ReactNode } from 'react'
import AuthModal from '@/components/auth/AuthModal'
import DolphinMascot from '@/components/sh/DolphinMascot'

/** Hesap sayfalarında oturum yokken gösterilen giriş çağrısı. */
export default function AccountGate({ art, title, text }: { art: ReactNode; title: string; text: string }) {
  const t = useTranslations('account')
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  return (
    <div className="sh-acc-empty sh-acc-empty--page">
      <div className="sh-acc-art" aria-hidden="true">
        {art}
      </div>
      <h1>{title}</h1>
      <p>{text}</p>
      <button type="button" className="sh-acc-cta" onClick={() => setOpen(true)}>
        {t('signIn')}
      </button>
      {open && <AuthModal reason={text} onClose={close} />}
    </div>
  )
}

/** Oturum okunurken: sayfa zıplamasın diye yer tutar; dümen çeviren yunus kısa bir gecikmeyle belirir. */
export function AccountLoading() {
  const t = useTranslations('account')
  return (
    <div className="sh-acc-loading" role="status" aria-label={t('loading')}>
      <DolphinMascot mood="loading" className="sh-acc-mascot" />
    </div>
  )
}

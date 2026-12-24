'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import Link from '@/i18n/Link'
import { ArrowRight } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import AuthModal from '@/components/auth/AuthModal'
import { supabase } from '@/lib/supabase'

/**
 * Keşfet bandındaki "Hemen aramıza katıl": müşteri kayıt penceresini (AuthModal, kayıt) açar.
 * Zaten giriş yapmış üyeyi hesabına götürür. Oturum yerel oturumdan okunur (ek istek yok).
 */
export default function JoinButton() {
  const t = useTranslations('home.discover')
  const [user, setUser] = useState<User | null>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const label = (
    <>
      {t('join')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
    </>
  )

  if (user) {
    return (
      <Link href="/hesabim" className="sh-btn sh-btn--white">
        {label}
      </Link>
    )
  }

  return (
    <>
      <button type="button" className="sh-btn sh-btn--white" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && <AuthModal initialMode="signup" onClose={close} />}
    </>
  )
}

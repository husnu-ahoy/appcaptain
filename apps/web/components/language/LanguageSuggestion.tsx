'use client'

import { X } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { usePathname } from '@/i18n/navigation'
import { counterpart } from '@/i18n/routes'

const DISMISSED = 'ahoy-lang-suggestion'

/** Tarayıcı dili Türkçe değilse Türkçe sayfada küçük bir İngilizce önerisi. Yönlendirmez; kapatınca bir daha çıkmaz. */
export default function LanguageSuggestion() {
  const t = useTranslations('language')
  const locale = useLocale()
  const english = counterpart(usePathname(), 'en')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let dismissed = false
    try {
      dismissed = localStorage.getItem(DISMISSED) === '1'
    } catch {
      /* depolama kapalı: öneri bu ziyarette gösterilir */
    }
    setOpen(!dismissed && !navigator.language.toLowerCase().startsWith('tr'))
  }, [])

  const dismiss = () => {
    setOpen(false)
    try {
      localStorage.setItem(DISMISSED, '1')
    } catch {
      /* yok say */
    }
  }

  if (!open || locale !== 'tr' || !english) return null
  return (
    <aside className="sh-lang-tip" lang="en" aria-label={t('suggestion')}>
      <a
        href={english}
        onClick={e => {
          e.currentTarget.href = english + window.location.search
        }}
      >
        {t('suggestion')}
      </a>
      <button type="button" onClick={dismiss} aria-label={t('dismiss')}>
        <X size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </aside>
  )
}

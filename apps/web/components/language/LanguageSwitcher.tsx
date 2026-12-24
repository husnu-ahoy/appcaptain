'use client'

import { useLocale, useTranslations } from 'next-intl'
import type { MouseEvent, ReactNode } from 'react'
import { LOCALES, type Locale } from '@/i18n/config'
import { usePathname } from '@/i18n/navigation'
import { counterpart, localizePath } from '@/i18n/routes'

/**
 * TR / EN seçici (menü ve alt bilgi): aynı sayfanın öteki dildeki adresi, karşılığı yoksa o dilin ana sayfası.
 * Tam sayfa geçişi: <html lang> ve bütün metinler birlikte değişir. Sorgu (tarih, filtre) tıklama anında
 * eklenir, böylece sayfalar önceden çizilebilir kalır.
 */
export default function LanguageSwitcher({ className = '', icon }: { className?: string; icon?: ReactNode }) {
  const t = useTranslations('language')
  const current = useLocale()
  const pathname = usePathname()
  const keepQuery = (to: Locale) => (e: MouseEvent<HTMLAnchorElement>) => {
    const same = counterpart(pathname, to)
    if (same) e.currentTarget.href = same + window.location.search
  }
  return (
    <div className={`sh-lang ${className}`} role="group" aria-label={t('label')}>
      {icon}
      {LOCALES.map(id => (
        <a key={id} href={counterpart(pathname, id) ?? localizePath('/', id)} lang={id} aria-label={t(id)} aria-current={id === current ? 'true' : undefined} onClick={keepQuery(id)}>
          {id.toUpperCase()}
        </a>
      ))}
    </div>
  )
}

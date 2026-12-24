'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState, type MouseEvent, type ReactNode } from 'react'
import { LOCALES, type Locale } from '@/i18n/config'
import { usePathname } from '@/i18n/navigation'
import { counterpart, localizePath } from '@/i18n/routes'

/**
 * Dil bağlantısı: aynı sayfanın öteki dildeki adresi, karşılığı yoksa o dilin ana sayfası.
 * Tam sayfa geçişi: <html lang> ve bütün metinler birlikte değişir. Sorgu (tarih, filtre) tıklama anında
 * eklenir, böylece sayfalar önceden çizilebilir kalır.
 */
function useLanguageLink() {
  const pathname = usePathname()
  return (to: Locale) => {
    const same = counterpart(pathname, to)
    return {
      href: same ?? localizePath('/', to),
      lang: to,
      onClick: (e: MouseEvent<HTMLAnchorElement>) => {
        if (same) e.currentTarget.href = same + window.location.search
      },
    }
  }
}

/** Alt bilgideki TR / EN seçici. */
export default function LanguageSwitcher({ className = '', icon }: { className?: string; icon?: ReactNode }) {
  const t = useTranslations('language')
  const current = useLocale()
  const linkTo = useLanguageLink()
  return (
    <div className={`sh-lang ${className}`} role="group" aria-label={t('label')}>
      {icon}
      {LOCALES.map(id => (
        <a key={id} {...linkTo(id)} aria-label={t(id)} aria-current={id === current ? 'true' : undefined}>
          {id.toUpperCase()}
        </a>
      ))}
    </div>
  )
}

/** Hamburger menünün dil satırı: öteki satırlar gibi solda ikon ve yazı, sağda geçerli dil; basınca diller açılır. */
export function MenuLanguage() {
  const t = useTranslations('language')
  const current = useLocale()
  const linkTo = useLanguageLink()
  const [open, setOpen] = useState(false)
  return (
    <div className="nav-ud-section">
      <button type="button" className="nav-ud-item nav-ud-item--button" role="menuitem" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M10.5 2.1v8.3H6.7L6 16.5H3.1M16 2.9l-.9 6.7h6.6M21.9 12.7h-8.2v1.6c0 1.6 1.1 2.8 2.9 2.8v3.7" />
        </svg>
        <span className="nav-ud-label">{t('label')}</span>
        <span className="nav-ud-value">{current.toUpperCase()}</span>
      </button>
      {open && (
        <div className="nav-ud-langs" role="group" aria-label={t('label')}>
          {LOCALES.map(id => (
            <a key={id} {...linkTo(id)} className={`nav-ud-item${id === current ? ' is-current' : ''}`} role="menuitemradio" aria-checked={id === current}>
              {t(id)}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

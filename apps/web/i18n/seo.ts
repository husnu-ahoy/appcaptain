import type { Metadata } from 'next'
import { ENGLISH_PUBLIC, READY_IN_ENGLISH } from './config'
import { localizePath, matchRoute } from './routes'

/** Sayfanın İngilizcesi arama motorlarına açık mı? path: Türkçe (kod içi) yol. */
export function isEnglishIndexed(path: string): boolean {
  if (!ENGLISH_PUBLIC) return false
  const match = matchRoute(path, 'tr')
  return match !== null && READY_IN_ENGLISH.includes(match.template)
}

/**
 * Karşılıklı hreflang (tr, en, x-default = tr): yalnız iki dilde de yayında olan sayfa için, yoksa undefined.
 * İki dilin sayfası da aynı listeyi verir: `alternates: { canonical, languages: languageAlternates('/rotalar') }`.
 */
export function languageAlternates(path: string): NonNullable<Metadata['alternates']>['languages'] {
  return isEnglishIndexed(path) ? { tr: path, en: localizePath(path, 'en'), 'x-default': path } : undefined
}

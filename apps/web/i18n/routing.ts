import { defineRouting } from 'next-intl/routing'
import { DEFAULT_LOCALE, LOCALES } from './config'
import { ROUTES } from './routes'

/** next-intl yönlendirme ayarı. Adres listesi: i18n/routes.ts. */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'as-needed',
  // Dil yalnız adresten okunur: tarayıcı diline göre yönlendirme yok, çerez de yazılmaz.
  localeDetection: false,
  localeCookie: false,
  // hreflang sayfa bazında üretilir (i18n/seo.ts).
  alternateLinks: false,
  pathnames: Object.fromEntries(Object.entries(ROUTES).flatMap(([tr, en]) => (en === null ? [] : [[tr, { tr, en }]]))),
})

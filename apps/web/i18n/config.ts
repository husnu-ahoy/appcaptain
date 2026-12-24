/** Sitenin dilleri. Türkçe varsayılandır ve adresinde önek yoktur; İngilizce /en altındadır. */
export const LOCALES = ['tr', 'en'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'tr'

/** Dil dışında adres değişkeni olmayan sayfaların özellikleri. */
export interface LocaleProps {
  params: Promise<{ locale: Locale }>
}

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale)

/** Tarih, sayı ve fiyat biçimi. Para birimi dilden bağımsızdır: yalnız yazılışı değişir, kur çevrilmez. */
export const INTL_LOCALE = { tr: 'tr-TR', en: 'en-GB' } as const satisfies Record<Locale, string>
export const OG_LOCALE = { tr: 'tr_TR', en: 'en_GB' } as const satisfies Record<Locale, string>

/** Alt bilgideki TR / EN seçicisi ve "View in English?" önerisi (menüdeki dil düğmesi hep görünür): NEXT_PUBLIC_LANGUAGE_SWITCHER=on olmadıkça görünmez. */
export const SHOW_LANGUAGE_SWITCHER = process.env.NEXT_PUBLIC_LANGUAGE_SWITCHER === 'on'

/**
 * İngilizce sayfaların arama motorlarına açılması. Bir sayfa ancak burada true VE READY_IN_ENGLISH
 * listesindeyse indekslenir, sitemap'e girer ve iki dilde karşılıklı hreflang alır (i18n/seo.ts).
 * Sahibin onayı olmadan açılmaz.
 */
export const ENGLISH_PUBLIC = false

/** İngilizcesi yayına hazır sayfalar, Türkçe adres kalıbıyla (i18n/routes.ts), ör. '/', '/tekne-kiralama/[slug]'. */
export const READY_IN_ENGLISH: readonly string[] = []

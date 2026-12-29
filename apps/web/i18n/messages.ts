import type trMessages from '../messages/tr.json'
import type { useTranslations } from 'next-intl'
import type { Locale } from './config'

export type Messages = typeof trMessages
export type Namespace = keyof Messages
/** Bir bölümün çeviri fonksiyonu: bileşen dışındaki listeler `(t: Translate<'cashback'>) => [...]` diye yazılır. */
export type Translate<N extends Namespace> = ReturnType<typeof useTranslations<N>>

/** Dil dosyası. en.json'un anahtarları tr.json ile aynıdır (scripts/check-messages.mjs build'de denetler). */
export async function loadMessages(locale: Locale): Promise<Messages> {
  return locale === 'en' ? ((await import('../messages/en.json')).default as Messages) : (await import('../messages/tr.json')).default
}

/** Her sayfada tarayıcıya giden bölümler: menü, giriş penceresi, takvim gibi her yerde kullanılanlar. */
export const SHARED_NAMESPACES = ['common', 'nav', 'auth', 'calendar', 'turnstile', 'notFound', 'language', 'share', 'leak'] as const satisfies readonly Namespace[]

/** Tekne listesinin (RentalClient) ve ilan sayfasının (ListingDetail) tarayıcıda kullandığı bölümler. */
export const RENTAL_NAMESPACES = ['boat', 'filters', 'rental'] as const satisfies readonly Namespace[]
export const LISTING_NAMESPACES = ['assistant', 'boat', 'listing', 'trip'] as const satisfies readonly Namespace[]

export const pickMessages = (messages: Messages, names: readonly Namespace[]): Partial<Messages> =>
  Object.fromEntries(names.map(name => [name, messages[name]]))

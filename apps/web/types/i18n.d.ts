import type { Locale } from '@/i18n/config'
import type { Messages } from '@/i18n/messages'

/** useTranslations / getTranslations anahtarları ve dil adları TypeScript ile denetlenir. */
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale
    Messages: Messages
  }
}

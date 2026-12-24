import type { ReactNode } from 'react'
import type { Locale } from './config'
import MessagesLayer from './MessagesLayer'
import { loadMessages, pickMessages, type Namespace } from './messages'

/**
 * Sayfaya özel metinleri tarayıcı bileşenlerine verir. Ortak metinler (SHARED_NAMESPACES) her sayfada
 * vardır; gerisi yalnız kullanan sayfada gönderilir ki öteki sayfalar ağırlaşmasın.
 */
export default async function PageMessages({ locale, names, children }: { locale: Locale; names: readonly Namespace[]; children: ReactNode }) {
  return <MessagesLayer messages={pickMessages(await loadMessages(locale), names)}>{children}</MessagesLayer>
}

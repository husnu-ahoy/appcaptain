import { turkishCase } from '@ahoy/shared'
import { INTL_LOCALE, type Locale } from './config'

/** Aramada karşılaştırma için sade yazılış. Türkçede büyük/küçük harf kuralı; İngilizcede "istanbul" da "İstanbul"u bulur. */
export function foldText(text: string, locale: Locale): string {
  const lower = text.trim().toLocaleLowerCase('tr')
  return locale === 'tr' ? lower : lower.replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/** Yer adları her dilde aynıdır; İngilizcede yalnız "İ" harfi sadeleşir (Istanbul, Izmir). */
export const placeName = (name: string, locale: Locale) => (locale === 'tr' ? name : name.replace(/İ/g, 'I'))

/** "Bodrum'da" / "in Bodrum": Türkçede ek sese göre değiştiği için dil dosyasında yazılamaz. */
export const inPlace = (name: string, locale: Locale) => (locale === 'tr' ? turkishCase(name, 'locative') : `in ${placeName(name, locale)}`)

/** Cümle içinde küçük harfle: "motor yacht"; "RIB" gibi kısaltmalar değişmez. */
export const inSentence = (text: string, locale: Locale) => (locale === 'tr' ? text.toLocaleLowerCase('tr') : /^[A-Z]{2}/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1))

/** Yıl sonrasındaki "-den/-dan/-ten/-tan" eki: son okunan kelimeye göre. */
function ablative(n: number): string {
  const ones = ['', 'den', 'den', 'ten', 'ten', 'ten', 'dan', 'den', 'den', 'dan']
  const tens = ['', 'dan', 'den', 'dan', 'tan', 'den', 'tan', 'ten', 'den', 'dan']
  if (n % 10) return ones[n % 10] ?? 'den'
  if (Math.floor(n / 10) % 10) return tens[Math.floor(n / 10) % 10] ?? 'den'
  return 'den' // yüz, bin
}

/** "Kasım 2026’dan" / "November 2026": Türkçede ek yıla göre değiştiği için dil dosyasında yazılamaz. */
export function sinceMonth(d: Date, locale: Locale): string {
  const month = d.toLocaleDateString(INTL_LOCALE[locale], { month: 'long' })
  const text = `${month.charAt(0).toLocaleUpperCase(locale)}${month.slice(1)} ${d.getFullYear()}`
  return locale === 'tr' ? `${text}’${ablative(d.getFullYear())}` : text
}

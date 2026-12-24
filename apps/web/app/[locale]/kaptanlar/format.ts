import { INTL_LOCALE, type Locale } from '@/i18n/config'

/** Kaptan sayfaları için gösterim yardımcıları (veriyi değiştirmez). */

/** "Kaptan Mehmet Yılmaz" / "Captain Mehmet Yılmaz" → "Mehmet Yılmaz"; unvan sayfada ayrıca yazılıyor. */
export const displayName = (name: string) => name.replace(/^(Kaptan|Captain)\s+/i, '')

/** 4.97 → "4,97" */
export const fmtRating = (n: number, locale: Locale) =>
  n.toLocaleString(INTL_LOCALE[locale], { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })

/** 28500 → "28.500 TL" */
export const fmtPrice = (n: number, locale: Locale) => `${new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 0 }).format(n)} TL`

/** Türkçe bulunma eki: Bodrum’da, Göcek’te, Kaş’ta, Fethiye’de. */
export function locative(word: string) {
  const w = word.toLocaleLowerCase('tr')
  const vowels = w.match(/[aıoueiöü]/g)
  const back = 'aıou'.includes(vowels?.at(-1) ?? 'a')
  const hard = /[fstkçşhp]$/.test(w)
  return `${word}’${hard ? 't' : 'd'}${back ? 'a' : 'e'}`
}

/** Unsplash görsellerini gösterilecek boyuta yakın genişlikte iste (kaynak 200px olduğu için büyük portre bulanıklaşıyordu). */
export const photo = (url: string, w: number) =>
  url.includes('images.unsplash.com') ? url.replace(/([?&])w=\d+/, `$1w=${w}`) : url

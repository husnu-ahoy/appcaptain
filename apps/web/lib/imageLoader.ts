/**
 * next/image'ın adres üreticisi (next.config: images.loaderFile). Vercel'in görsel küçültme servisi
 * kullanılmaz: ücretsiz kotası dolunca 402 dönüyor, yeni görseller kırık çıkıyordu (2026-12-24).
 *
 * - Sitenin kendi görselleri: boyları derlemede hazırlanır (scripts/build-images.mjs → public/boylar/<en>/…).
 *   Adresin sonundaki "?v=" fotoğrafların içerik sürümüdür: aynı adla yeni fotoğraf konunca adres değişir,
 *   ziyaretçinin tarayıcısı sakladığı eski fotoğrafı göstermez (boylar bir gün önbellekte kalır).
 * - Kaptanların Supabase'deki fotoğrafları: /api/foto küçültür, sonucu Vercel'in önbelleği saklar.
 * - Kalan her şey (svg, içe aktarılan dosya, dış adres): olduğu gibi.
 */
export const IMAGE_WIDTHS = [256, 384, 640, 828, 1080, 1920, 2560]

/** Derlemede hazır boylar üretildiyse "1"; üretilmediyse (yerel geliştirme) özgün dosya kullanılır. */
const READY = process.env.NEXT_PUBLIC_IMAGE_SIZES === '1'
const VERSION = process.env.NEXT_PUBLIC_IMAGE_VERSION ? `?v=${process.env.NEXT_PUBLIC_IMAGE_VERSION}` : ''
const SITE = 'https://www.ahoyboat.com/'
const FALLBACK_SUPABASE_HOST = 'jihihjaamotedaizksdy.supabase.co'
export const PHOTO_PATH = '/storage/v1/object/public/'
/**
 * Küçültülebilen dosya: <kova>/<klasör>/<ad>. Eski fotoğrafların adında boşluk (%20) ve parantez olabilir;
 * parça "." ya da "%" ile başlayamaz, gizli "/" ve "\\" (%2F, %5C) taşıyamaz.
 */
export const PHOTO_FILE = /^(?!.*%(?:2f|5c|00))[a-z0-9-]+(?:\/[a-z0-9_-](?:[a-z0-9._~()!',+@-]|%[0-9a-f]{2})*)+\.(?:webp|jpe?g|png)$/i

export function photoHost(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').host || FALLBACK_SUPABASE_HOST
  } catch {
    return FALLBACK_SUPABASE_HOST
  }
}

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  const w = IMAGE_WIDTHS.find(x => x >= width) ?? IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1]!
  // Örnek ilanlar sitenin kendi görsellerini tam adresle kullanır.
  const own = src.startsWith(SITE) ? src.slice(SITE.length - 1) : src
  if (/^\/(?!\/|_next\/|api\/|boylar\/)[^?#]+\.(webp|jpe?g|png)$/i.test(own)) return READY ? `/boylar/${w}${own}.webp${VERSION}` : src
  if (/^https?:\/\//.test(src) && /\.(webp|jpe?g|png)$/i.test(src)) {
    const at = src.indexOf(PHOTO_PATH)
    const file = src.slice(at + PHOTO_PATH.length)
    if (at > 0 && src.slice(0, at).replace(/^https?:\/\//, '') === photoHost() && PHOTO_FILE.test(file))
      return `/api/foto?p=${encodeURIComponent(file)}&w=${w}`
  }
  // Örnek içerikteki Unsplash fotoğrafları: en, Unsplash'in kendi adresinde istenir.
  if (src.startsWith('https://images.unsplash.com/')) return src.replace(/([?&]w=)\d+/, `$1${w}`)
  return src
}

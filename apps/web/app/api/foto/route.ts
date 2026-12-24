import { IMAGE_WIDTHS, PHOTO_PATH, photoHost } from '@/lib/imageLoader'

/**
 * Kaptan fotoğrafını istenen ene küçültür: /api/foto?p=<kova>/<dosya>&w=640.
 * Yalnız bu projenin Supabase'indeki herkese açık dosyalar ve sabit enler (lib/imageLoader).
 * Dosya adları her yüklemede yenidir; sonuç bir yıl önbellekte kalır. Küçültülemezse özgün dosyaya gider.
 */
export const runtime = 'nodejs'

const MAX_BYTES = 20 * 1024 * 1024
const PATH = /^[a-z0-9-]+(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+\.(?:webp|jpe?g|png)$/i

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams
  const path = query.get('p') ?? ''
  const width = Number(query.get('w'))
  if (path.length > 300 || !PATH.test(path) || !IMAGE_WIDTHS.includes(width)) return new Response(null, { status: 400 })

  const host = photoHost()
  const local = process.env.NODE_ENV !== 'production' || /^(127\.0\.0\.1|localhost)(:|$)/.test(host)
  const original = `${local && /^(127\.0\.0\.1|localhost)(:|$)/.test(host) ? 'http' : 'https'}://${host}${PHOTO_PATH}${path}`
  try {
    // İçeride yüklenir: sunucuda açılamazsa da fotoğraf kırılmaz, özgün dosyaya gidilir.
    const { default: sharp } = await import('sharp')
    const res = await fetch(original, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) })
    if (res.status === 400 || res.status === 404) return new Response(null, { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } })
    if (!res.ok || Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('unavailable')
    const body = await sharp(await res.arrayBuffer(), { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer()
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      },
    })
  } catch {
    return new Response(null, { status: 302, headers: { Location: original, 'Cache-Control': 'public, max-age=60' } })
  }
}

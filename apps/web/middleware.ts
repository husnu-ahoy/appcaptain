import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextRequest } from 'next/server'
import { internalPath, matchRoute, ROUTES } from './i18n/routes'
import { routing } from './i18n/routing'
import { isEnglishIndexed } from './i18n/seo'

/**
 * Partner alt alan adı: partner.<alan-adı>/ → /partner (tekne sahipleri tanıtım sayfası).
 * Bu alan adında sitenin diğer sayfaları (ör. alt bilgideki bağlantılar) ana alan adına yönlendirilir.
 * Ana alan adında /partner doğrudan da açılır; diğer alan adlarında yalnız dil kuralı (localized) çalışır.
 */
const PARTNER_PREFIX = 'partner.'

/** next-intl'in aktif dili sunucuya taşıdığı istek başlığı. */
const HEADER_LOCALE_NAME = 'X-NEXT-INTL-LOCALE'

const intl = createMiddleware(routing)

/** İngilizce 404 sayfası; dili next-intl'in okuduğu başlıkla bildirir. */
function englishNotFound(req: NextRequest) {
  const headers = new Headers(req.headers)
  headers.set(HEADER_LOCALE_NAME, 'en')
  return NextResponse.rewrite(new URL('/en/not-found', req.url), { request: { headers } })
}

/** Dil: önek yoksa Türkçe, /en altında İngilizce. Sayfalar app/[locale] altındadır; API uçları dışarıda. */
function localized(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (pathname === '/mcp' || pathname === '/api' || pathname.startsWith('/api/')) return NextResponse.next()

  if (!/^\/en(?=\/|$)/.test(pathname)) return intl(req)

  const page = internalPath(pathname)
  // Yalnızca Türkçe olan sayfanın /en adresi yoktur.
  const turkishOnly = ROUTES[matchRoute(page, 'tr')?.template ?? ''] === null
  const res = turkishOnly ? englishNotFound(req) : intl(req)
  if (!isEnglishIndexed(page)) res.headers.set('X-Robots-Tag', 'noindex')
  return res
}

export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').toLowerCase()
  if (!host.startsWith(PARTNER_PREFIX)) return localized(req)

  const { pathname, search } = req.nextUrl
  if (pathname === '/') return NextResponse.rewrite(new URL(`/${routing.defaultLocale}/partner${search}`, req.url))
  // partner.<alan-adı>/partner → kök adres (tek, temiz adres)
  if (pathname === '/partner') return NextResponse.redirect(new URL(`/${search}`, req.url))

  // Geliştirmede istek adresi her zaman localhost:3000 kurulduğu için ana alan adına yönlendirme
  // göreli adrese dönüşüp döngüye girer; yerelde diğer sayfalar partner alan adında doğrudan açılır.
  if (process.env.NODE_ENV !== 'production') return localized(req)

  const main = new URL(`${pathname}${search}`, req.url)
  main.host = host.slice(PARTNER_PREFIX.length)
  return NextResponse.redirect(main)
}

export const config = {
  // Next iç yolları ve uzantılı statik dosyalar (görseller, ikonlar) hariç tüm sayfalar
  matcher: ['/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)'],
}

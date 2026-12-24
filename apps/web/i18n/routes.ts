import type { Locale } from './config'

/**
 * Her sayfanın adresi: Türkçe kalıp (app/[locale] altındaki klasörle aynı) → İngilizce karşılığı.
 * null: sayfa yalnızca Türkçedir, /en altında yoktur. Kodda bağlantılar hep Türkçe adresle yazılır;
 * i18n/Link ve i18n/navigation aktif dilin adresine çevirir.
 */

/** Tekne tipi adresleri (lib/listingUrl RENTAL_KINDS + ALL_BOATS_SLUG). */
const KIND_SLUGS = {
  'tekne-kiralama': 'boat-rental',
  'motoryat-kiralama': 'motor-yacht-rental',
  'gulet-kiralama': 'gulet-rental',
  'yelkenli-kiralama': 'sailboat-rental',
  'katamaran-kiralama': 'catamaran-rental',
  'surat-teknesi-kiralama': 'speedboat-rental',
  'sisme-bot-kiralama': 'rib-rental',
  'gezi-teknesi-kiralama': 'tour-boat-rental',
  'motorbot-kiralama': 'motorboat-rental',
  'luks-yat-kiralama': 'luxury-yacht-rental',
  'balikci-teknesi-kiralama': 'fishing-boat-rental',
  'trawler-kiralama': 'trawler-rental',
} as const

const kindRoutes = Object.fromEntries(
  Object.entries(KIND_SLUGS).flatMap(([tr, en]) => [
    [`/${tr}`, `/${en}`],
    [`/${tr}/[slug]`, `/${en}/[slug]`],
    [`/${tr}/[slug]/[listing]`, `/${en}/[slug]/[listing]`],
    [`/${tr}/[slug]/[listing]/rezervasyon`, `/${en}/[slug]/[listing]/booking`],
  ]),
)

/** Kaptanlara yönelik yardım yazıları (lib/helpArticles.ts → audience 'kaptan'); listeyi scripts/check-messages.mjs denetler. */
const CAPTAIN_HELP = ['ilan-nasil-verilir', 'ilanim-ne-zaman-yayinlanir', 'talepleri-yanitlama', 'takvim-ve-fiyat', 'indirim-tanimlama', 'iptal-politikasi-secimi', 'komisyon-ve-kaptan-odemeleri']

export const ROUTES: Record<string, string | null> = {
  '/': '/',
  ...kindRoutes,
  '/listing': '/listing',
  '/listing/[id]': '/listing/[id]',
  '/listing/[id]/rezervasyon': '/listing/[id]/booking',
  '/deneyimler': '/experiences',
  '/deneyimler/[slug]': '/experiences/[slug]',
  '/lokasyonlar': '/destinations',
  '/rotalar': '/routes',
  '/rotalar/[slug]': '/routes/[slug]',
  '/kaptanlar': '/captains',
  '/kaptanlar/[slug]': '/captains/[slug]',
  '/tekne-sahipleri': '/boat-owners',
  '/tekne-sahipleri/profiller': '/boat-owners/profiles',
  '/tekne-sahipleri/[slug]': '/boat-owners/[slug]',
  '/tanitim-ortagi': '/affiliates',
  '/partner': '/partner',
  '/neden-ahoy': '/why-ahoy',
  '/hakkimizda': '/about',
  '/iletisim': '/contact',
  '/yardim-merkezi': '/help',
  ...Object.fromEntries(CAPTAIN_HELP.map(slug => [`/yardim-merkezi/${slug}`, null])),
  '/yardim-merkezi/[slug]': '/help/[slug]',
  '/cashback': '/cashback',
  '/hediye-karti': '/gift-card',
  '/davet': '/invite',
  '/uygulama': '/app',
  '/bulten/ayril/[code]': '/newsletter/unsubscribe/[code]',
  '/gizlilik': '/privacy',
  '/site-haritasi': '/sitemap',
  '/hesabim': '/account',
  '/hesabim/bildirimler': '/account/notifications',
  '/hesabim/giris-ve-guvenlik': '/account/security',
  '/mesajlarim': '/messages',
  '/rezervasyonlarim': '/bookings',
  '/rezervasyon/[code]': '/booking/[code]',
  '/favorilerim': '/wishlist',
  '/blog': '/blog',
  '/blog/ara': '/blog/search',
  '/blog/[slug]': '/blog/[slug]',
  '/blog/kategori/[slug]': '/blog/category/[slug]',
  '/forum': null,
  '/kariyer': null,
  '/kariyer/[slug]': null,
  '/onizleme': null,
}

/** Adresi dile göre değişen yazılar: aynı yazının öteki dildeki adresi buradan bilinemez. */
const OWN_ADDRESS_PER_LANGUAGE = new Set(['/blog/[slug]', '/blog/kategori/[slug]'])

interface Match {
  /** Türkçe kalıp. */
  template: string
  values: Record<string, string>
}

/** Sabit parçalı kalıplar değişkenlilerden önce denenir ('/tekne-sahipleri/profiller' < '/tekne-sahipleri/[slug]'). */
const dynamicParts = (template: string) => template.split('[').length
const byLanguage = (language: Locale) =>
  Object.entries(ROUTES)
    .flatMap(([tr, en]) => {
      const pattern = language === 'tr' ? tr : en
      return pattern === null ? [] : [{ template: tr, parts: pattern.split('/') }]
    })
    .sort((a, b) => dynamicParts(a.parts.join('/')) - dynamicParts(b.parts.join('/')))
const PATTERNS = { tr: byLanguage('tr'), en: byLanguage('en') }

/** Yolun (öneksiz) hangi sayfaya ait olduğu; tanınmıyorsa null. */
export function matchRoute(path: string, language: Locale): Match | null {
  const parts = path.replace(/(.)\/+$/, '$1').split('/')
  for (const { template, parts: pattern } of PATTERNS[language]) {
    if (pattern.length !== parts.length) continue
    const values: Record<string, string> = {}
    const same = pattern.every((p, i) => {
      if (!p.startsWith('[')) return p === parts[i]
      values[p.slice(1, -1)] = parts[i]!
      return parts[i] !== ''
    })
    if (same) return { template, values }
  }
  return null
}

const fill = (pattern: string, values: Record<string, string>) => pattern.replace(/\[(\w+)\]/g, (_, key: string) => values[key] ?? '')

/** İlan adresinin son parçası tekne tipiyle başlar: motoryat-kiralama-azimut-55-uv2ebgel ↔ motor-yacht-rental-azimut-55-uv2ebgel */
function listingSegment(match: Match, to: Locale): Record<string, string> {
  const listing = match.values.listing
  const tr = match.template.split('/')[1]!
  const en = KIND_SLUGS[tr as keyof typeof KIND_SLUGS]
  if (!listing || !en) return match.values
  const [from, target] = to === 'en' ? [tr, en] : [en, tr]
  return listing.startsWith(`${from}-`) ? { ...match.values, listing: target + listing.slice(from.length) } : match.values
}

/**
 * Türkçe yazılmış site içi adres → verilen dildeki adres (sorgu ve #bölüm korunur). Türkçede adres aynen
 * döner. Dış adresler, dosyalar, /api, zaten /en ile başlayanlar ve yalnızca Türkçe sayfalar değişmez.
 */
export function localizePath(href: string, locale: Locale): string {
  if (locale === 'tr' || !/^\/(?!\/)/.test(href) || /^\/en(?=[/?#]|$)/.test(href)) return href
  const at = href.search(/[?#]/)
  const path = at === -1 ? href : href.slice(0, at)
  const rest = at === -1 ? '' : href.slice(at)
  const match = matchRoute(path, 'tr')
  const pattern = match && ROUTES[match.template]
  if (!match || !pattern) return href
  const english = fill(pattern, listingSegment(match, 'en'))
  return `/en${english === '/' ? '' : english}${rest}`
}

/** Tarayıcıdaki yol → sayfanın Türkçe (kod içi) yolu: /en/boat-rental/bodrum → /tekne-kiralama/bodrum */
export function internalPath(pathname: string): string {
  // Önceden çizilen sayfada yol /tr/… görünür; tarayıcıda önek yoktur.
  const prefix = /^\/(tr|en)(?=\/|$)/.exec(pathname)
  if (!prefix) return pathname
  const path = pathname.slice(prefix[0].length) || '/'
  if (prefix[1] === 'tr') return path
  const match = matchRoute(path, 'en')
  return match ? fill(match.template, listingSegment(match, 'tr')) : path
}

/** Bu sayfanın öteki dildeki adresi; karşılığı yoksa null. path: Türkçe (kod içi) yol. */
export function counterpart(path: string, to: Locale): string | null {
  const match = matchRoute(path, 'tr')
  if (!match || ROUTES[match.template] === null || OWN_ADDRESS_PER_LANGUAGE.has(match.template)) return null
  return localizePath(path, to)
}

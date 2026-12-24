import type { Locale } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import en from '@/messages/routes/en.json'
import tr from '@/messages/routes/tr.json'
import maps from './routeMaps.json'
import type { SeaRoute } from './routes'

/**
 * Rota haritaları (/rotalar). Rotalar öneridir, satılan bir paket değildir; puan ya da yorum gösterilmez.
 * Harita çizimleri: public/rotalar/{slug}-harita.webp (ana sayfa haritasıyla aynı stil, OpenStreetMap verisi) ve
 * routeMaps.json (800x600 üzerinde deniz yolu, durakların yeri, etiket yönleri, yaklaşık deniz mili). İkisi aynı
 * betikten çıkar (docs/rotalar-2026-12-22); durak eklenince ya da adı değişince yeniden çalıştırılmalı.
 * Metinler (başlık, duraklar, ipucu) messages/routes/ altındadır; duraklar iki dosyada aynı sıradadır.
 */
interface RouteInfo {
  slug: keyof typeof tr.routes
  region: keyof typeof tr.regions
  days: number
  tags: (keyof typeof tr.tags)[]
  loop: boolean
  /** Çok günlük rotalarda her durağın kaçıncı gün olduğu. */
  stopDays?: number[]
  place: { slug: string; name: string }
}

const TEXTS = { tr, en: en as typeof tr }

/* Fotoğraflar Unsplash; kimlikleri rota başına yorumda. */
const ROUTES: RouteInfo[] = [
  {
    slug: 'gocek-koylari', // O_dhaF9b_YI, uB1FrFKCZdY
    region: 'gocek',
    days: 1,
    tags: ['swim', 'bays'],
    loop: true,
    place: { slug: 'gocek', name: 'Göcek' },
  },
  {
    slug: 'istanbul-bogaz-turu', // um_LYM56oDg, Srp8pIro8BA
    region: 'istanbul',
    days: 0,
    tags: ['city', 'history'],
    loop: true,
    place: { slug: 'istanbul', name: 'İstanbul' },
  },
  {
    slug: 'bodrum-gokova-mavi-tur', // 6B3UMRDzQ9A, 3LHbb1Kr-GM
    region: 'bodrum',
    days: 7,
    tags: ['bays', 'nature', 'swim'],
    loop: true,
    stopDays: [1, 1, 2, 2, 3, 4, 5, 6],
    place: { slug: 'bodrum', name: 'Bodrum' },
  },
  {
    slug: 'oludeniz-kelebekler-vadisi', // tvGtwGDglT8, eyVcvwszby8
    region: 'gocek',
    days: 1,
    tags: ['nature', 'swim', 'history'],
    loop: true,
    place: { slug: 'fethiye', name: 'Fethiye' },
  },
  {
    slug: 'kekova-batik-kent', // cx1b8v62bUk, lYtRA6Xk_Qo
    region: 'kas',
    days: 1,
    tags: ['history', 'bays'],
    loop: true,
    place: { slug: 'kas', name: 'Kaş' },
  },
  {
    slug: 'fethiye-demre-mavi-tur', // 45Mid-5L_Gw, ha1uMWqW6UA
    region: 'gocek',
    days: 4,
    tags: ['nature', 'history', 'swim'],
    loop: false,
    stopDays: [1, 1, 1, 1, 2, 3, 3, 4],
    place: { slug: 'fethiye', name: 'Fethiye' },
  },
  {
    slug: 'istanbul-adalar-turu', // p8uR-e-Ho5Y, fjIpVDfpjB4
    region: 'istanbul',
    days: 1,
    tags: ['swim', 'city'],
    loop: true,
    place: { slug: 'istanbul', name: 'İstanbul' },
  },
  {
    slug: 'marmaris-fethiye-mavi-tur', // dwybKMUK1R0, GlicMDQiVzo
    region: 'marmaris',
    days: 7,
    tags: ['bays', 'swim', 'nature'],
    loop: false,
    stopDays: [1, 1, 2, 3, 4, 5, 6, 7],
    place: { slug: 'marmaris', name: 'Marmaris' },
  },
  {
    slug: 'hisaronu-bozburun', // cHyFZQzlsLw, EOkcvEcfndI
    region: 'marmaris',
    days: 4,
    tags: ['bays', 'nature'],
    loop: false,
    stopDays: [1, 1, 2, 3, 4, 4],
    place: { slug: 'marmaris', name: 'Marmaris' },
  },
]

export const ROUTE_SLUGS: readonly string[] = ROUTES.map(r => r.slug)

export function seaRoutes(locale: Locale): SeaRoute[] {
  const { routes, regions, tags } = TEXTS[locale]
  return ROUTES.map(({ stopDays, ...r }) => {
    const text = routes[r.slug]
    const m = maps[r.slug]
    return {
      ...r,
      ...text,
      region: regions[r.region],
      tags: r.tags.map(tag => tags[tag]),
      stops: text.stops.map((s, i) => ({ ...s, day: stopDays?.[i] })),
      photos: text.photos.map(alt => ({ alt })),
      place: { slug: r.place.slug, name: placeName(r.place.name, locale) },
      miles: m.nm,
      path: m.path,
      points: m.points,
      legs: m.legs,
      wide: m.wide as SeaRoute['wide'],
      small: m.small as SeaRoute['small'],
    }
  })
}

export const routeBySlug = (slug: string, locale: Locale) => seaRoutes(locale).find(r => r.slug === slug)

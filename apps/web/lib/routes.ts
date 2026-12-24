/** Rotaların türleri ve adresleri. Rotaların kendisi lib/seaRoutes.ts'te (yalnız sunucuda). */
export interface RouteStop {
  name: string
  text: string
  /** Çok günlük rotalarda kaçıncı gün. */
  day?: number
}

interface RouteBase {
  slug: string
  title: string
  /** Bölge ve ilgi alanı adları sayfanın dilindedir. */
  region: string
  /** 0: birkaç saat, 1: günübirlik, >1: gün sayısı */
  days: number
  duration: string
  airport: string
  summary: string
  tags: string[]
  /** Başladığı yere dönen rota. */
  loop: boolean
  stops: RouteStop[]
  /** Teknelere giden sayfa: /tekne-kiralama/{slug} */
  place: { slug: string; name: string }
  photos: { alt: string }[]
  tip: string
}

export interface SeaRoute extends RouteBase {
  miles: number
  path: string
  points: number[][]
  /** Duraklar arası yaklaşık deniz mili; dönüş ayağı sonda. */
  legs: number[]
  /** Etiket yönleri: geniş ve küçük harita; null = yalnız nokta. */
  wide: (LabelSide | null)[]
  small: (LabelSide | null)[]
}

export type LabelSide = 'left' | 'right' | 'top' | 'bottom'

export const routeHref = (slug: string) => `/rotalar/${slug}`
export const routePhoto = (slug: string, n: 1 | 2) => `/rotalar/${slug}-${n}.webp`

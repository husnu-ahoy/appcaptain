import type { Locale } from '@/i18n/config'
import en from '@/messages/profiles/en.json'
import tr from '@/messages/profiles/tr.json'

/** Tekne sahibi / filo. Kayıtlar elle yazılmış örneklerdir, gerçek bir hesaba bağlı değildir (kartta "Örnek profil" yazar). */
export type Owner = {
  id: string
  slug: string
  name: string
  countryId: keyof typeof tr.countries
  countryLabel: string
  city: string
  /** Kart ve kapak fotoğrafı (temsili). */
  photo: string
  logoText: string
  logoTone: 'blue' | 'teal' | 'navy' | 'gold' | 'coral'
  summary: string
  luggagePolicy: string
  /** from: tekne aramasındaki şehir (Türkçe yazılışıyla); label: sayfada yazan ad. */
  routes: Array<{ from: string; label: { from: string; to: string } }>
  discounts: string[]
  fleetHighlights: string[]
}

const COUNTRIES = [
  'tr',
  'gr',
  'it',
  'hr',
  'es',
  'fr',
  'me',
  'ae',
] as const

type OwnerInfo = Omit<Owner, 'slug' | 'countryLabel' | 'summary' | 'luggagePolicy' | 'discounts' | 'fleetHighlights' | 'routes'> & {
  slug: keyof typeof tr.owners
  routes: { from: string }[]
}

/** Metinleri messages/profiles/ altındadır; rotalar iki dosyada aynı sıradadır. */
const OWNERS: OwnerInfo[] = [
  {
    id: 'f1',
    slug: 'blue-horizon-charter',
    name: 'Blue Horizon Charter',
    countryId: 'tr',
    city: 'Bodrum',
    photo: '/home/tip-motoryat.webp',
    logoText: 'BHC',
    logoTone: 'blue',
    routes: [
      { from: 'Bodrum' },
      { from: 'Marmaris' },
    ],
  },
  {
    id: 'f2',
    slug: 'mavi-rota-yachting',
    name: 'Mavi Rota Yachting',
    countryId: 'tr',
    city: 'Bodrum',
    photo: '/home/tip-katamaran.webp',
    logoText: 'MR',
    logoTone: 'teal',
    routes: [
      { from: 'Göcek' },
      { from: 'Fethiye' },
    ],
  },
  {
    id: 'f3',
    slug: 'aegean-sky-boats',
    name: 'Aegean Sky Boats',
    countryId: 'gr',
    city: 'Mykonos',
    photo: '/home/tip-yelkenli.webp',
    logoText: 'AS',
    logoTone: 'navy',
    routes: [
      { from: 'Mykonos' },
      { from: 'Santorini' },
    ],
  },
  {
    id: 'f4',
    slug: 'cyclades-charter-co',
    name: 'Cyclades Charter Co.',
    countryId: 'gr',
    city: 'Paros',
    photo: '/home/tip-gulet.webp',
    logoText: 'CC',
    logoTone: 'blue',
    routes: [
      { from: 'Paros' },
      { from: 'Atina' },
    ],
  },
]

const TEXTS = { tr, en: en as typeof tr }

export const owners = (locale: Locale): Owner[] =>
  OWNERS.map(o => {
    const { routes, ...text } = TEXTS[locale].owners[o.slug]
    return { ...o, ...text, countryLabel: TEXTS[locale].countries[o.countryId], routes: o.routes.map((r, i) => ({ ...r, label: routes[i]! })) }
  })

/** Süzgeçteki sırayla, yalnızca kaydı olan ülkeler. */
export const ownerCountries = (locale: Locale) =>
  COUNTRIES.filter(id => OWNERS.some(o => o.countryId === id)).map(id => ({ id, label: TEXTS[locale].countries[id] }))

export const OWNER_SLUGS: readonly string[] = OWNERS.map(o => o.slug)

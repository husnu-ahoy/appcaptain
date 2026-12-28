import { slugifyDestination, type ListingTranslations, type SerializedBoatDTO } from '@ahoy/shared'
import { boatText, type BoatText } from '@/lib/boatFormat'
import type { Locale } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'

/**
 * Search-friendly listing addresses, built like the boat-type pages they sit under:
 *
 *   /motoryat-kiralama/istanbul/motoryat-kiralama-azimut-55-uv2ebgel
 *    └ boat type        └ city   └ type + title           └ listing reference
 *
 * Only the reference (last 8 characters of the id; not the "İlan no", so addresses never change) finds the boat; the
 * rest is for people and search engines. An address with an old title, city or type
 * redirects to the current one, and /listing/{id} keeps working as a redirect.
 */

export interface RentalKind {
  /** Address segment: "gulet-kiralama". */
  slug: string
  /** Boat type keys shown on the kind's pages. */
  keys: string[]
}

/** Every boat type with its own address; types without one use "tekne-kiralama". Names: messages boat.kinds. */
export const RENTAL_KINDS: RentalKind[] = [
  { slug: 'motoryat-kiralama', keys: ['motoryacht', 'motor_yacht'] },
  { slug: 'gulet-kiralama', keys: ['gulet'] },
  { slug: 'yelkenli-kiralama', keys: ['sailboat', 'sailing_yacht'] },
  { slug: 'katamaran-kiralama', keys: ['catamaran'] },
  { slug: 'surat-teknesi-kiralama', keys: ['speedboat', 'speed_boat'] },
  { slug: 'sisme-bot-kiralama', keys: ['rib'] },
  { slug: 'gezi-teknesi-kiralama', keys: ['tour_boat'] },
  { slug: 'motorbot-kiralama', keys: ['motorboat'] },
  { slug: 'luks-yat-kiralama', keys: ['luxury_yacht'] },
  { slug: 'balikci-teknesi-kiralama', keys: ['fishing_boat'] },
  { slug: 'trawler-kiralama', keys: ['trawler'] },
]

/** All boat types: the existing /tekne-kiralama pages. */
export const ALL_BOATS_SLUG = 'tekne-kiralama'

const BY_SLUG = new Map(RENTAL_KINDS.map(k => [k.slug, k]))
const BY_TYPE = new Map(RENTAL_KINDS.flatMap(k => k.keys.map(key => [key, k] as const)))

export const kindBySlug = (slug: string): RentalKind | null => BY_SLUG.get(slug) ?? null
export const kindOfType = (typeKey: string | null | undefined): RentalKind | null => (typeKey ? (BY_TYPE.get(typeKey) ?? null) : null)

/** "Gulet", "Sürat teknesi" (sentence case); "Tekne" for other types. */
export const kindLabel = (kind: RentalKind | null, t: BoatText): string => boatText(t, `kinds.${kind?.slug ?? ALL_BOATS_SLUG}`) ?? t('boat')

/** City in an address: "İstanbul" → "istanbul" (same rule as destination slugs, so they line up). */
export const placeSlug = (city: string | null | undefined) => slugifyDestination(city ?? '') || 'turkiye'

/** The listing reference: last 8 characters of the id, lower case in addresses. */
export const listingRefOf = (id: string) => id.slice(-8).toLowerCase()

const REF_RE = /^[a-z0-9]{8}$/

/** "motoryat-kiralama-azimut-55-uv2ebgel" → "uv2ebgel"; null when the segment has no reference. */
export function refFromSegment(segment: string): string | null {
  const ref = segment.toLowerCase().split('-').pop() ?? ''
  return REF_RE.test(ref) ? ref : null
}

/** Up to 60 characters of the title, cut between words, without repeating the type word of its language. */
function titlePart(title: string | null | undefined, kindSlug: string, language: Locale = 'tr'): string {
  // "Bebek'ten" → "bebekten", not "bebek-ten".
  let slug = slugifyDestination((title ?? '').replace(/['’`´]/g, ''))
  // English titles: "Motor yacht rental in Göcek" → "in-gocek", since the address already starts with the type.
  const words = language === 'tr' ? [kindSlug.replace(/-kiralama$/, '')] : typeWords(kindSlug, language)
  for (const word of words) {
    if (slug === word) return ''
    if (slug.startsWith(`${word}-`)) {
      slug = slug.slice(word.length + 1)
      break
    }
  }
  if (slug.length > 60) slug = slug.slice(0, 61).replace(/-[^-]*$/, '')
  return slug
}

/** ["motor-yacht-rental", "motor-yacht"]: how a title in this language may repeat the type. */
function typeWords(kindSlug: string, language: Locale): string[] {
  const own = localizePath(`/${kindSlug}`, language).split('/').pop()!
  return [own, own.replace(/-rental$/, '')]
}

export interface ListingUrlFields {
  id: string
  title: string | null | undefined
  city: string | null | undefined
  boatTypeKey: string | null | undefined
  /** Language of the title; Turkish when the listing is not translated. */
  language?: Locale
}

/** Site path of a listing, e.g. /gulet-kiralama/bodrum/gulet-kiralama-mavi-ruya-uv2ebgel. */
export function listingPath(boat: ListingUrlFields): string {
  const kind = kindOfType(boat.boatTypeKey)?.slug ?? ALL_BOATS_SLUG
  const name = [kind, titlePart(boat.title, kind, boat.language), listingRefOf(boat.id)].filter(Boolean).join('-')
  return `/${kind}/${placeSlug(boat.city)}/${name}`
}

/** Listing path from a list card (PublicBoatSummary and the like). */
export const listingPathOf = (b: { id: string; title: string | null; city?: string | null; boatType?: { key: string } | null; language?: Locale }) =>
  listingPath({ id: b.id, title: b.title, city: b.city ?? null, boatTypeKey: b.boatType?.key ?? null, language: b.language })

type ListingDetailFields = SerializedBoatDTO & { language?: Locale; originalTitle?: string | null; translations?: ListingTranslations }

/** Listing path from the full listing. */
export const listingPathOfDetail = (boat: ListingDetailFields, title = boat.title, language = boat.language) =>
  listingPath({
    id: boat.id,
    title,
    language,
    city: boat.features.find(f => f.key === 'city')?.value ?? null,
    boatTypeKey: boat.boatType?.key ?? null,
  })

/** The listing's path with its title in this language, whatever language it was loaded in; null when it has none. */
export function listingPathIn(boat: ListingDetailFields, language: Locale): string | null {
  if (language === 'tr') return listingPathOfDetail(boat, boat.originalTitle ?? (boat.language ? null : boat.title), undefined)
  const title = boat.translations?.[language]?.title
  return title ? listingPathOfDetail(boat, title, language) : null
}

/** Boat-type page of a place: /gulet-kiralama/bodrum; /tekne-kiralama/bodrum for every type. */
export const kindPlacePath = (kind: RentalKind | null, place: string) => `/${kind?.slug ?? ALL_BOATS_SLUG}/${place}`

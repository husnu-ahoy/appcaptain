import { slugifyDestination, type SerializedBoatDTO } from '@ahoy/shared'

/**
 * Search-friendly listing addresses, built like the boat-type pages they sit under:
 *
 *   /motoryat-kiralama/istanbul/motoryat-kiralama-azimut-55-uv2ebgel
 *    └ boat type        └ city   └ type + title           └ listing reference
 *
 * Only the reference (last 8 characters of the id, the "İlan no") finds the boat; the
 * rest is for people and search engines. An address with an old title, city or type
 * redirects to the current one, and /listing/{id} keeps working as a redirect.
 */

export interface RentalKind {
  /** Address segment: "gulet-kiralama". */
  slug: string
  /** "Gulet", "Sürat teknesi" (sentence case, for "Bodrum gulet kiralama"). */
  label: string
  /** Boat type keys shown on the kind's pages. */
  keys: string[]
}

/** Every boat type with its own address; types without one use "tekne-kiralama". */
export const RENTAL_KINDS: RentalKind[] = [
  { slug: 'motoryat-kiralama', label: 'Motoryat', keys: ['motoryacht', 'motor_yacht'] },
  { slug: 'gulet-kiralama', label: 'Gulet', keys: ['gulet'] },
  { slug: 'yelkenli-kiralama', label: 'Yelkenli', keys: ['sailboat', 'sailing_yacht'] },
  { slug: 'katamaran-kiralama', label: 'Katamaran', keys: ['catamaran'] },
  { slug: 'surat-teknesi-kiralama', label: 'Sürat teknesi', keys: ['speedboat', 'speed_boat'] },
  { slug: 'sisme-bot-kiralama', label: 'Şişme bot', keys: ['rib'] },
  { slug: 'gezi-teknesi-kiralama', label: 'Gezi teknesi', keys: ['tour_boat'] },
  { slug: 'motorbot-kiralama', label: 'Motorbot', keys: ['motorboat'] },
  { slug: 'luks-yat-kiralama', label: 'Lüks yat', keys: ['luxury_yacht'] },
  { slug: 'balikci-teknesi-kiralama', label: 'Balıkçı teknesi', keys: ['fishing_boat'] },
  { slug: 'trawler-kiralama', label: 'Trawler', keys: ['trawler'] },
]

/** All boat types: the existing /tekne-kiralama pages. */
export const ALL_BOATS_SLUG = 'tekne-kiralama'

const BY_SLUG = new Map(RENTAL_KINDS.map(k => [k.slug, k]))
const BY_TYPE = new Map(RENTAL_KINDS.flatMap(k => k.keys.map(key => [key, k] as const)))

export const kindBySlug = (slug: string): RentalKind | null => BY_SLUG.get(slug) ?? null
export const kindOfType = (typeKey: string | null | undefined): RentalKind | null => (typeKey ? (BY_TYPE.get(typeKey) ?? null) : null)

/** "Gulet kiralama", "Sürat teknesi kiralama"; "Tekne kiralama" for other types. */
export const kindTitle = (kind: RentalKind | null) => `${kind?.label ?? 'Tekne'} kiralama`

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

/** Up to 60 characters of the title, cut between words, without repeating the type word. */
function titlePart(title: string | null | undefined, kindSlug: string): string {
  // "Bebek'ten" → "bebekten", not "bebek-ten".
  let slug = slugifyDestination((title ?? '').replace(/['’`´]/g, ''))
  const word = kindSlug.replace(/-kiralama$/, '')
  if (slug === word) return ''
  if (slug.startsWith(`${word}-`)) slug = slug.slice(word.length + 1)
  if (slug.length > 60) slug = slug.slice(0, 61).replace(/-[^-]*$/, '')
  return slug
}

export interface ListingUrlFields {
  id: string
  title: string | null | undefined
  city: string | null | undefined
  boatTypeKey: string | null | undefined
}

/** Site path of a listing, e.g. /gulet-kiralama/bodrum/gulet-kiralama-mavi-ruya-uv2ebgel. */
export function listingPath(boat: ListingUrlFields): string {
  const kind = kindOfType(boat.boatTypeKey)?.slug ?? ALL_BOATS_SLUG
  const name = [kind, titlePart(boat.title, kind), listingRefOf(boat.id)].filter(Boolean).join('-')
  return `/${kind}/${placeSlug(boat.city)}/${name}`
}

/** Listing path from a list card (PublicBoatSummary and the like). */
export const listingPathOf = (b: { id: string; title: string | null; city?: string | null; boatType?: { key: string } | null }) =>
  listingPath({ id: b.id, title: b.title, city: b.city ?? null, boatTypeKey: b.boatType?.key ?? null })

/** Listing path from the full listing. */
export const listingPathOfDetail = (boat: SerializedBoatDTO) =>
  listingPath({
    id: boat.id,
    title: boat.title,
    city: boat.features.find(f => f.key === 'city')?.value ?? null,
    boatTypeKey: boat.boatType?.key ?? null,
  })

/** Boat-type page of a place: /gulet-kiralama/bodrum; /tekne-kiralama/bodrum for every type. */
export const kindPlacePath = (kind: RentalKind | null, place: string) => `/${kind?.slug ?? ALL_BOATS_SLUG}/${place}`

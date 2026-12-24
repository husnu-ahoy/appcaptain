import type { DestinationKind, DestinationTexts, ListingTranslations } from '@ahoy/shared'
import type { Locale } from '@/i18n/config'
import type { PublicBoatSummary } from './api'
import { MAP_RESULT_LIMIT } from './api'

/**
 * Destinations from the API, for their pages, the homepage lists and sitemap.xml.
 * Cached for five minutes under one tag; the API clears the tag right after an
 * admin publishes or edits a destination (app/api/revalidate). Preview links
 * (drafts) always read fresh.
 */

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://appcaptain-api.vercel.app/api/v1'
export const DESTINATIONS_TAG = 'destinations'
const REVALIDATE_SECONDS = 300

export interface DestinationCard {
  slug: string
  kind: DestinationKind
  name: string
  subtitle: string | null
  coverImageUrl: string | null
  /** Older API versions do not send it. */
  center?: { lat: number; lng: number }
  boatCount: number
  parent: { slug: string; name: string } | null
}

export interface DestinationBox {
  west: number
  south: number
  east: number
  north: number
}

export interface DestinationPageData {
  slug: string
  kind: DestinationKind
  status: 'DRAFT' | 'PUBLISHED'
  preview: boolean
  texts: DestinationTexts
  coverImageUrl: string | null
  center: { lat: number; lng: number }
  area: { bbox: DestinationBox; geojson: unknown } | null
  boatCount: number
  parent: { slug: string; name: string } | null
  children: DestinationCard[]
  nearby: DestinationCard[]
  updatedAt: string
  indexable: boolean
}

const cacheFor = (preview?: string): RequestInit =>
  preview ? { cache: 'no-store' } : { next: { revalidate: REVALIDATE_SECONDS, tags: [DESTINATIONS_TAG] } }

/** null for 404; throws on anything else, so an API outage never turns into "page not found". */
async function getJson<T>(path: string, preview?: string): Promise<T | null> {
  const res = await fetch(`${BASE}${path}`, cacheFor(preview))
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`)
  return (await res.json()) as T
}

/** Published homepage destinations in the admin's order; null when the API cannot answer. */
export async function fetchHomepageDestinations(): Promise<DestinationCard[] | null> {
  try {
    const data = await getJson<{ items: DestinationCard[] }>('/public/destinations?homepage=1')
    return data?.items ?? []
  } catch (err) {
    console.error('homepage destinations:', err)
    return null
  }
}

/** All published destinations (hero search links, site map page). */
export async function fetchPublishedDestinations(): Promise<DestinationCard[]> {
  try {
    const data = await getJson<{ items: DestinationCard[] }>('/public/destinations')
    return data?.items ?? []
  } catch (err) {
    console.error('destinations:', err)
    return []
  }
}

export async function fetchDestinationPage(slug: string, preview?: string): Promise<DestinationPageData | null> {
  const qs = preview ? `?preview=${encodeURIComponent(preview)}` : ''
  return getJson<DestinationPageData>(`/public/destinations/${encodeURIComponent(slug)}${qs}`, preview)
}

/** The destination's boats: every boat whose departure point lies in its area (PostGIS). */
export async function fetchDestinationBoats(slug: string, locale: Locale, preview?: string): Promise<PublicBoatSummary[]> {
  const qs = new URLSearchParams({ destination: slug, limit: String(MAP_RESULT_LIMIT) })
  if (preview) qs.set('preview', preview)
  if (locale !== 'tr') qs.set('locale', locale)
  const data = await getJson<{ items: PublicBoatSummary[] }>(`/public/boats?${qs}`, preview)
  return data?.items ?? []
}

/**
 * The links under a destination's title: the places in it or, for a small place, the
 * ones around it. Places with boats come first; the API's own order otherwise.
 */
export function placeLinks(page: DestinationPageData | null) {
  const inside = !!page && page.children.length > 0
  const list = inside ? page.children : (page?.nearby ?? [])
  return {
    placesInside: inside,
    places: list
      .map(({ slug, name, boatCount }) => ({ slug, name, boatCount }))
      .sort((a, b) => Number(b.boatCount > 0) - Number(a.boatCount > 0)),
  }
}

/** The admin's page title, or null when it only says "Bodrum tekne kiralama" (the page writes that itself). */
export function ownTitle(page: DestinationPageData): string | null {
  const { title, name } = page.texts
  const lower = (s: string) => s.trim().toLocaleLowerCase('tr')
  return lower(title) === lower(`${name} tekne kiralama`) ? null : title
}

export interface SitemapData {
  destinations: Array<{ slug: string; updatedAt: string; boatCount: number }>
  /** title, city and boatTypeKey build the listing address; older API versions send only id and date. */
  boats: Array<{ id: string; updatedAt: string; title?: string | null; city?: string | null; boatTypeKey?: string | null; translations?: ListingTranslations }>
}

export async function fetchSitemapData(): Promise<SitemapData> {
  try {
    return (await getJson<SitemapData>('/public/sitemap')) ?? { destinations: [], boats: [] }
  } catch (err) {
    console.error('sitemap data:', err)
    return { destinations: [], boats: [] }
  }
}

/** Turkish-insensitive name match ("bodrum", "BODRUM", "Bodrum ") for search shortcuts. */
export function destinationByName<T extends { name: string }>(list: T[], name: string): T | undefined {
  const key = name.trim().toLocaleLowerCase('tr')
  return key ? list.find(d => d.name.toLocaleLowerCase('tr') === key) : undefined
}

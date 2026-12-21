import { isSampleListing, type SerializedBoatDTO } from '@ahoy/shared'
import type { BlockedRange, PublicBoatSummary } from '@/lib/api'
import type { DestinationCard } from '@/lib/destinations'

/**
 * Read-only access to the public Ahoy API for the MCP tools. Same base URL as lib/api.ts;
 * that module is not imported because it pulls in the browser Supabase client.
 */
const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://appcaptain-api.vercel.app/api/v1'

/** Lists and listings change rarely; five minutes keeps AI traffic off the API. */
const REVALIDATE_SECONDS = 300
/** A tool call makes at most two rounds of requests, so it still answers well within the function limit. */
const TIMEOUT_MS = 6000

/** The search reads one page this size and filters it (guest count) before cutting to the tool's limit. */
export const SEARCH_POOL = 100

export type Upstream<T> = { ok: true; data: T } | { ok: false; notFound: boolean }

export interface BlockedRangeWithStatus extends BlockedRange {
  status?: string
}

async function getJson<T>(path: string, init: RequestInit): Promise<Upstream<T>> {
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) {
      if (res.status !== 404) console.error(`MCP: GET ${path} failed: ${res.status}`)
      return { ok: false, notFound: res.status === 404 }
    }
    return { ok: true, data: (await res.json()) as T }
  } catch (err) {
    console.error(`MCP: GET ${path} threw:`, err)
    return { ok: false, notFound: false }
  }
}

const cached: RequestInit = { next: { revalidate: REVALIDATE_SECONDS } }

export interface BoatSearchQuery {
  city?: string
  destination?: string
  boatType?: string
  listingModel?: string
}

export async function fetchBoatList(query: BoatSearchQuery): Promise<Upstream<{ items: PublicBoatSummary[]; total: number }>> {
  // Fixed key order and limit, so the same search hits the same cache entry.
  const qs = new URLSearchParams()
  if (query.destination) qs.set('destination', query.destination)
  if (query.city) qs.set('city', query.city)
  if (query.boatType) qs.set('boatType', query.boatType)
  if (query.listingModel) qs.set('listingModel', query.listingModel)
  qs.set('limit', String(SEARCH_POOL))
  const res = await getJson<{ items?: unknown; total?: unknown }>(`/public/boats?${qs}`, cached)
  if (!res.ok) return res
  if (!Array.isArray(res.data.items)) return { ok: false, notFound: false }
  const all = res.data.items as PublicBoatSummary[]
  // Örnek ilanlar (Ahoy Boat'ın eklediği, rezervasyon almayan) yapay zekâ araçlarına verilmez.
  const items = all.filter(b => !b.isSample)
  const total = typeof res.data.total === 'number' ? res.data.total - (all.length - items.length) : items.length
  return { ok: true, data: { items, total } }
}

export async function fetchBoatDetail(id: string): Promise<Upstream<SerializedBoatDTO>> {
  const res = await getJson<SerializedBoatDTO>(`/public/boats/${encodeURIComponent(id)}`, cached)
  if (res.ok && (!res.data || res.data.id !== id)) return { ok: false, notFound: false }
  if (res.ok && isSampleListing(res.data.structuredRules)) return { ok: false, notFound: true }
  return res
}

/** Always fresh: a cached calendar could call a just-booked date free. */
export async function fetchBlockedRanges(id: string): Promise<Upstream<BlockedRangeWithStatus[]>> {
  const res = await getJson<{ blockedRanges?: unknown }>(`/bookings/boat/${encodeURIComponent(id)}/availability`, { cache: 'no-store' })
  if (!res.ok) return res
  if (!Array.isArray(res.data.blockedRanges)) return { ok: false, notFound: false }
  return { ok: true, data: res.data.blockedRanges as BlockedRangeWithStatus[] }
}

export async function fetchDestinationList(): Promise<Upstream<DestinationCard[]>> {
  const res = await getJson<{ items?: unknown }>('/public/destinations', cached)
  if (!res.ok) return res
  if (!Array.isArray(res.data.items)) return { ok: false, notFound: false }
  return { ok: true, data: res.data.items as DestinationCard[] }
}

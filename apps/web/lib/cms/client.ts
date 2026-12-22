import 'server-only'
import { CMS_API_VERSION, CMS_DATASET, CMS_PROJECT_ID, cmsConfigured } from './config'

/**
 * Reads from Sanity for server components: one function for every content type.
 *
 * Published content is read without a token and kept in Next's cache under `tags`; the
 * webhook (app/api/revalidate/sanity) clears the tag when an editor publishes, so the hour
 * is only the safety net for a lost webhook. Because of that cache we ask the live API
 * rather than Sanity's CDN, which could still hold the old version right after a publish.
 * `preview` reads drafts with the server's read token and is never cached.
 */
const REVALIDATE_SECONDS = 3600
const TIMEOUT_MS = 8000

/** SANITY_API_HOST is for tests only (a local stand-in for api.sanity.io). */
const apiBase = () => process.env.SANITY_API_HOST?.trim() || `https://${CMS_PROJECT_ID}.api.sanity.io`

export interface CmsFetchOptions {
  tags: string[]
  preview?: boolean
}

export const previewToken = () => process.env.SANITY_API_READ_TOKEN?.trim() || ''

export async function cmsFetch<T>(query: string, params: Record<string, unknown>, { tags, preview = false }: CmsFetchOptions): Promise<T> {
  if (!cmsConfigured) throw new Error('Sanity is not configured')
  const search = new URLSearchParams({ query, perspective: preview ? 'drafts' : 'published' })
  for (const [name, value] of Object.entries(params)) search.set(`$${name}`, JSON.stringify(value))
  const token = preview ? previewToken() : ''
  if (preview && !token) throw new Error('SANITY_API_READ_TOKEN is not set')

  const res = await fetch(`${apiBase()}/v${CMS_API_VERSION}/data/query/${CMS_DATASET}?${search}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...(preview
      ? { cache: 'no-store' as const, headers: { authorization: `Bearer ${token}` } }
      : { next: { revalidate: REVALIDATE_SECONDS, tags } }),
  })
  // The answer's text can quote the query; the status is enough for the log.
  if (!res.ok) throw new Error(`Sanity query failed: ${res.status}`)
  return ((await res.json()) as { result: T }).result
}

import {
  BLOG_CACHE_TAG,
  BLOG_CATEGORIES,
  BLOG_SLUG_RE,
  blogPlainText,
  isBlogCategory,
  type BlogCategoryInfo,
  type BlogCategorySlug,
  type BlogListResponse,
  type BlogPostCard,
  type BlogPostPublic,
} from '@ahoy/shared'
import { LEGACY_BLOG_POSTS } from '@/lib/content/legacyBlog'

/**
 * Deniz Rehberi (blog) posts from the API, for the blog pages, the homepage rail,
 * sitemap.xml, the site map page and llms.txt. Cached for five minutes under one tag;
 * the API clears the tag right after an admin publishes or edits a post
 * (app/api/revalidate). Preview links (drafts) always read fresh.
 *
 * Lists never throw: when the API is down, or has no blog yet, they hold only the
 * old static post (lib/content/legacyBlog), which the API's own post replaces once
 * it has one with the same slug.
 */

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://appcaptain-api.vercel.app/api/v1'
const REVALIDATE_SECONDS = 300
/** The API's page size limit. */
const MAX_LIMIT = 50
export const BLOG_PAGE_SIZE = 12

export interface BlogListQuery {
  category?: BlogCategorySlug
  q?: string
  featured?: boolean
  /** A slug to leave out (related posts). */
  exclude?: string
  limit?: number
  offset?: number
}

const cacheFor = (preview?: string): RequestInit =>
  preview ? { cache: 'no-store' } : { next: { revalidate: REVALIDATE_SECONDS, tags: [BLOG_CACHE_TAG] } }

/** null for 404; throws on anything else, so an outage never turns into "page not found". */
async function getJson<T>(path: string, preview?: string): Promise<T | null> {
  const res = await fetch(`${BASE}${path}`, cacheFor(preview))
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`)
  return (await res.json()) as T
}

const toCard = (post: BlogPostPublic): BlogPostCard => ({
  id: post.id,
  slug: post.slug,
  title: post.title,
  excerpt: post.excerpt,
  category: post.category,
  coverImageUrl: post.coverImageUrl,
  coverImageAlt: post.coverImageAlt,
  authorName: post.authorName,
  featured: post.featured,
  readingMinutes: post.readingMinutes,
  publishedAt: post.publishedAt,
})

const fold = (text: string) => text.toLocaleLowerCase('tr')

function legacyMatches(post: BlogPostPublic, query: BlogListQuery): boolean {
  if (query.category && post.category !== query.category) return false
  if (query.featured && !post.featured) return false
  if (query.exclude && post.slug === query.exclude) return false
  const q = query.q?.trim()
  if (q) return fold(`${post.title} ${post.excerpt} ${blogPlainText(post.body)}`).includes(fold(q))
  return true
}

/** The published API post with this slug; null when there is none or the API cannot answer. */
async function apiPost(slug: string): Promise<BlogPostPublic | null> {
  try {
    return await getJson<BlogPostPublic>(`/public/blog/${encodeURIComponent(slug)}`)
  } catch {
    return null
  }
}

/** Old posts that fit the query and that the API does not publish itself. */
async function legacyFor(query: BlogListQuery): Promise<BlogPostPublic[]> {
  const matches = LEGACY_BLOG_POSTS.filter(p => legacyMatches(p, query))
  if (matches.length === 0) return []
  const inApi = await Promise.all(matches.map(p => apiPost(p.slug)))
  return matches.filter((_, i) => !inApi[i])
}

/** Keeps only well-formed rows, so one odd row cannot break a page. */
function cleanList(data: unknown): BlogListResponse {
  const raw = data as Partial<BlogListResponse> | null
  const items = Array.isArray(raw?.items)
    ? raw.items.filter((p): p is BlogPostCard => !!p && typeof p.slug === 'string' && typeof p.title === 'string')
    : []
  const total = typeof raw?.total === 'number' && raw.total >= items.length ? raw.total : items.length
  return { items, total }
}

/**
 * Published posts, newest first, with the old static post merged in. It counts as the last
 * one, so only the last page shows it; there it takes its place by date, because the admin
 * can give a post an earlier date.
 */
export async function fetchBlogList(query: BlogListQuery = {}): Promise<BlogListResponse> {
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(query.limit ?? BLOG_PAGE_SIZE)))
  const offset = Math.max(0, Math.floor(query.offset ?? 0))
  const params = new URLSearchParams()
  if (query.category) params.set('category', query.category)
  if (query.q?.trim()) params.set('q', query.q.trim())
  if (query.featured) params.set('featured', 'true')
  if (query.exclude) params.set('exclude', query.exclude)
  params.set('limit', String(limit))
  if (offset) params.set('offset', String(offset))

  let api: BlogListResponse = { items: [], total: 0 }
  try {
    api = cleanList(await getJson<BlogListResponse>(`/public/blog?${params}`))
  } catch (err) {
    console.error('blog list:', err)
  }
  const legacy = await legacyFor(query)
  const known = new Set(api.items.map(p => p.slug))
  const extra = legacy.filter((p, i) => {
    const position = api.total + i
    return !known.has(p.slug) && position >= offset && position < offset + limit
  })
  const items = [...api.items, ...extra.map(toCard)].slice(0, limit)
  if (extra.length > 0) items.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  return { items, total: api.total + legacy.length }
}

/**
 * One post for its page; `preview` is the admin preview token (?onizleme=), read fresh.
 * null when there is no such post; throws when the API cannot answer (the page shows its
 * error state), except for the old static post, which is always there.
 */
export async function fetchBlogPost(slug: string, preview?: string): Promise<BlogPostPublic | null> {
  if (!BLOG_SLUG_RE.test(slug)) return null
  const legacy = LEGACY_BLOG_POSTS.find(p => p.slug === slug) ?? null
  const qs = preview ? `?preview=${encodeURIComponent(preview)}` : ''
  try {
    const post = await getJson<BlogPostPublic>(`/public/blog/${encodeURIComponent(slug)}${qs}`, preview)
    return post && typeof post.body === 'string' ? post : legacy
  } catch (err) {
    if (legacy) return legacy
    throw err
  }
}

/** The newest posts of each category (for the blog home), in nav order; empty ones included. */
export async function fetchCategoryShelves(perCategory = 4): Promise<{ category: BlogCategoryInfo; items: BlogPostCard[]; total: number }[]> {
  return Promise.all(
    BLOG_CATEGORIES.map(async category => ({ category, ...(await fetchBlogList({ category: category.slug, limit: perCategory })) })),
  )
}

/** Categories that have at least one post, in nav order. */
export async function fetchCategoriesWithPosts(): Promise<BlogCategoryInfo[]> {
  const shelves = await fetchCategoryShelves()
  return shelves.filter(s => s.total > 0).map(s => s.category)
}

/** Every published post (sitemap.xml, site map page, llms.txt), newest first. */
export async function fetchAllBlogPosts(max = 500): Promise<BlogPostCard[]> {
  const all: BlogPostCard[] = []
  for (let offset = 0; offset < max; offset += MAX_LIMIT) {
    const page = await fetchBlogList({ limit: MAX_LIMIT, offset })
    all.push(...page.items)
    if (page.items.length === 0 || all.length >= page.total) break
  }
  return all.slice(0, max)
}

/** Three posts to read next: the same category first, then the newest. */
export async function fetchRelatedPosts(post: { slug: string; category: string }, count = 3): Promise<BlogPostCard[]> {
  const same = isBlogCategory(post.category) ? (await fetchBlogList({ category: post.category, exclude: post.slug, limit: count })).items : []
  if (same.length >= count) return same.slice(0, count)
  const newest = await fetchBlogList({ exclude: post.slug, limit: count * 2 })
  const picked = [...same]
  for (const p of newest.items) if (picked.length < count && !picked.some(x => x.slug === p.slug)) picked.push(p)
  return picked
}

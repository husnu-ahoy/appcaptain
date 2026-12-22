import {
  BLOG_CACHE_TAG,
  BLOG_CATEGORIES,
  BLOG_SLUG_RE,
  blogCategory,
  blogPlainText,
  parseBlogMarkdown,
  type BlogListResponse,
  type BlogPostPublic,
  type BlogPostCard,
  type CmsLanguage,
} from '@ahoy/shared'
import type { BlogCategoryView, BlogPostPage, BlogPostSummary } from '@/lib/blogTypes'
import { blogFromSanity, sanityCategories, sanityPost, sanityPosts, sanitySearch } from '@/lib/cms/blogSource'
import { LEGACY_BLOG_POSTS } from '@/lib/content/legacyBlog'

/**
 * Deniz Rehberi (blog) posts for the blog pages, the homepage rail, sitemap.xml, the site
 * map page and llms.txt. They come from Sanity when BLOG_SOURCE=sanity (lib/cms), else from
 * our own API; the pages see the same shapes either way.
 *
 * Both are cached under one tag, cleared as soon as an editor publishes (app/api/revalidate
 * and app/api/revalidate/sanity). Previews always read fresh.
 *
 * Lists never throw: during an outage they are empty (or hold the old static post), so the
 * homepage and the sitemap keep working. One post does throw, so an outage never turns into
 * "page not found".
 */

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://appcaptain-api.vercel.app/api/v1'
const REVALIDATE_SECONDS = 300
/** The API's page size limit. */
const MAX_LIMIT = 50
export const BLOG_PAGE_SIZE = 12

export interface BlogListQuery {
  language?: CmsLanguage
  category?: string
  q?: string
  featured?: boolean
  /** A slug to leave out (related posts). */
  exclude?: string
  limit?: number
  offset?: number
}
export interface BlogList {
  items: BlogPostSummary[]
  total: number
}

/* -------------------------------- our API -------------------------------- */

const cacheFor = (preview?: string): RequestInit =>
  preview ? { cache: 'no-store' } : { next: { revalidate: REVALIDATE_SECONDS, tags: [BLOG_CACHE_TAG] } }

/** null for 404; throws on anything else, so an outage never turns into "page not found". */
async function getJson<T>(path: string, preview?: string): Promise<T | null> {
  const res = await fetch(`${BASE}${path}`, cacheFor(preview))
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`)
  return (await res.json()) as T
}

const toSummary = (post: BlogPostCard): BlogPostSummary => ({
  id: post.id,
  slug: post.slug,
  title: post.title,
  excerpt: post.excerpt,
  category: post.category,
  categoryLabel: blogCategory(post.category)?.name ?? '',
  coverImageUrl: post.coverImageUrl,
  coverImageAlt: post.coverImageAlt,
  authorName: post.authorName,
  featured: post.featured,
  readingMinutes: post.readingMinutes,
  publishedAt: post.publishedAt,
})

const toPage = (post: BlogPostPublic): BlogPostPage => ({
  ...toSummary(post),
  blocks: parseBlogMarkdown(post.body),
  seoTitle: post.seoTitle,
  seoDescription: post.seoDescription,
  shareImageUrl: null,
  updatedAt: post.updatedAt,
  preview: post.preview,
  translations: {},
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
 * The API's list with the old static post merged in. It counts as the last one, so only the
 * last page shows it; there it takes its place by date, because the admin can give a post an
 * earlier date.
 */
async function apiList(query: BlogListQuery, limit: number, offset: number): Promise<BlogList> {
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
  const items = [...api.items, ...extra].slice(0, limit)
  if (extra.length > 0) items.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  return { items: items.map(toSummary), total: api.total + legacy.length }
}

/* --------------------------------- Sanity -------------------------------- */

/** One cached list per language; categories, pages and the lead story are picked from it here. */
async function sanityList(query: BlogListQuery, limit: number, offset: number): Promise<BlogList> {
  const language = query.language ?? 'tr'
  const q = query.q?.trim()
  let all: BlogPostSummary[] = []
  try {
    all = q ? await sanitySearch(language, q) : await sanityPosts(language)
  } catch (err) {
    console.error('blog list:', err)
  }
  const matches = all.filter(
    p => (!query.category || p.category === query.category) && (!query.featured || p.featured) && (!query.exclude || p.slug !== query.exclude),
  )
  return { items: matches.slice(offset, offset + limit), total: matches.length }
}

/* ------------------------------ for the pages ----------------------------- */

/** Published posts, newest first. Our API has Turkish posts only. */
export async function fetchBlogList(query: BlogListQuery = {}): Promise<BlogList> {
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(query.limit ?? BLOG_PAGE_SIZE)))
  const offset = Math.max(0, Math.floor(query.offset ?? 0))
  if (blogFromSanity()) return sanityList(query, limit, offset)
  if ((query.language ?? 'tr') !== 'tr') return { items: [], total: 0 }
  return apiList(query, limit, offset)
}

/**
 * One post for its page; null when there is none, throws when the source cannot answer.
 * `token` is the old admin's preview link (?onizleme=), `draft` Sanity's preview mode.
 */
export async function fetchBlogPost(slug: string, { language = 'tr', token, draft = false }: { language?: CmsLanguage; token?: string; draft?: boolean } = {}): Promise<BlogPostPage | null> {
  if (!BLOG_SLUG_RE.test(slug)) return null
  if (blogFromSanity()) return sanityPost(language, slug, draft)
  if (language !== 'tr') return null
  const legacy = LEGACY_BLOG_POSTS.find(p => p.slug === slug) ?? null
  const qs = token ? `?preview=${encodeURIComponent(token)}` : ''
  try {
    const post = await getJson<BlogPostPublic>(`/public/blog/${encodeURIComponent(slug)}${qs}`, token)
    const found = post && typeof post.body === 'string' ? post : legacy
    return found && toPage(found)
  } catch (err) {
    if (legacy) return toPage(legacy)
    throw err
  }
}

/** Every category in menu order, also the ones without posts. */
export async function fetchBlogCategories(language: CmsLanguage = 'tr'): Promise<BlogCategoryView[]> {
  if (blogFromSanity()) {
    try {
      return await sanityCategories(language)
    } catch (err) {
      console.error('blog categories:', err)
      return []
    }
  }
  return language === 'tr' ? BLOG_CATEGORIES.map(({ slug, name, description }) => ({ slug, name, description })) : []
}

/** The newest posts of each category (for the blog home), in nav order; empty ones included. */
export async function fetchCategoryShelves(language: CmsLanguage = 'tr', perCategory = 4): Promise<({ category: BlogCategoryView } & BlogList)[]> {
  const categories = await fetchBlogCategories(language)
  return Promise.all(categories.map(async category => ({ category, ...(await fetchBlogList({ language, category: category.slug, limit: perCategory })) })))
}

/** Categories that have at least one post, in nav order. */
export async function fetchCategoriesWithPosts(language: CmsLanguage = 'tr'): Promise<BlogCategoryView[]> {
  const shelves = await fetchCategoryShelves(language)
  return shelves.filter(s => s.total > 0).map(s => s.category)
}

/** Every published post (sitemap.xml, site map page, llms.txt), newest first. */
export async function fetchAllBlogPosts(language: CmsLanguage = 'tr', max = 500): Promise<BlogPostSummary[]> {
  const all: BlogPostSummary[] = []
  for (let offset = 0; offset < max; offset += MAX_LIMIT) {
    const page = await fetchBlogList({ language, limit: MAX_LIMIT, offset })
    all.push(...page.items)
    if (page.items.length === 0 || all.length >= page.total) break
  }
  return all.slice(0, max)
}

/** Three posts to read next: the same category first, then the newest. */
export async function fetchRelatedPosts(post: { slug: string; category: string }, language: CmsLanguage = 'tr', count = 3): Promise<BlogPostSummary[]> {
  const same = post.category ? (await fetchBlogList({ language, category: post.category, exclude: post.slug, limit: count })).items : []
  if (same.length >= count) return same.slice(0, count)
  const newest = await fetchBlogList({ language, exclude: post.slug, limit: count * 2 })
  const picked = [...same]
  for (const p of newest.items) if (picked.length < count && !picked.some(x => x.slug === p.slug)) picked.push(p)
  return picked
}

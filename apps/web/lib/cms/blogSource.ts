import 'server-only'
import {
  BLOG_CACHE_TAG,
  BLOG_DEFAULT_AUTHOR,
  cmsObjectPosition,
  cmsShareImageUrl,
  portableTextToBlog,
  readCmsImage,
  type CmsImageValue,
  type CmsLanguage,
  type CmsLocalized,
} from '@ahoy/shared'
import type { BlogCategoryView, BlogPostPage, BlogPostSummary } from '@/lib/blogTypes'
import { cmsFetch } from './client'
import { cmsConfigured } from './config'

/**
 * Deniz Rehberi posts and categories from Sanity (schemas: apps/studio/schemas).
 * On only with BLOG_SOURCE=sanity; without it the blog keeps reading our own API, so the
 * switch (and the way back) is one setting, not a release.
 */
export const blogFromSanity = () => process.env.BLOG_SOURCE?.trim() === 'sanity' && cmsConfigured

const MAX_POSTS = 1000
const WORDS_PER_MINUTE = 200

const IMAGE = `{ alt, caption, crop, hotspot, "asset": asset->{ url, "width": metadata.dimensions.width, "height": metadata.dimensions.height } }`
const CARD = `
  "id": _id,
  "slug": slug.current,
  title,
  excerpt,
  "category": category->{ slug, name },
  "cover": coverImage${IMAGE},
  authorName,
  featured,
  "noIndex": seo.noIndex,
  publishedAt,
  "createdAt": _createdAt,
  "words": count(string::split(pt::text(body), " "))
`
const POSTS = `_type == "blogPost" && language == $language && defined(slug.current)`

const LIST_QUERY = `*[${POSTS}] | order(coalesce(publishedAt, _createdAt) desc) [0...${MAX_POSTS}] {${CARD}}`

const SEARCH_QUERY = `*[${POSTS} && (title match $terms || excerpt match $terms || pt::text(body) match $terms)]
  | order(coalesce(publishedAt, _createdAt) desc) [0...${MAX_POSTS}] {${CARD}}`

const POST_QUERY = `*[${POSTS} && slug.current == $slug] | order(_updatedAt desc) [0] {${CARD},
  "updatedAt": _updatedAt,
  "body": body[]{ ..., _type == "contentImage" => ${IMAGE} },
  "seo": seo{ title, description, "image": image${IMAGE} },
  "translations": *[_type == "translation.metadata" && references(^._id)][0].translations[]{ "language": value->language, "slug": value->slug.current }
}`

const CATEGORY_QUERY = `*[_type == "blogCategory"] | order(order asc, name.tr asc) { slug, name, description }`

interface RawCard {
  id: string
  slug: string
  title: string | null
  excerpt: string | null
  category: { slug: CmsLocalized<{ current?: string }> | null; name: CmsLocalized | null } | null
  cover: CmsImageValue | null
  authorName: string | null
  featured: boolean | null
  noIndex: boolean | null
  publishedAt: string | null
  createdAt: string
  words: number | null
}
interface RawPost extends RawCard {
  updatedAt: string
  body: unknown
  seo: { title: string | null; description: string | null; image: CmsImageValue | null } | null
  translations: { language: string | null; slug: string | null }[] | null
}
interface RawCategory {
  slug: CmsLocalized<{ current?: string }> | null
  name: CmsLocalized | null
  description: CmsLocalized | null
}

const minutes = (words: number | null) => Math.max(1, Math.round((words ?? 0) / WORDS_PER_MINUTE))

function toSummary(raw: RawCard, language: CmsLanguage): BlogPostSummary {
  const cover = readCmsImage(raw.cover)
  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title ?? '',
    excerpt: raw.excerpt ?? '',
    category: raw.category?.slug?.[language]?.current ?? '',
    categoryLabel: raw.category?.name?.[language] ?? '',
    coverImageUrl: cover?.src ?? null,
    coverImageAlt: cover?.alt || null,
    coverPosition: cmsObjectPosition(cover?.focus),
    authorName: raw.authorName?.trim() || BLOG_DEFAULT_AUTHOR,
    featured: raw.featured === true,
    noIndex: raw.noIndex === true,
    readingMinutes: minutes(raw.words),
    publishedAt: raw.publishedAt ?? raw.createdAt,
  }
}

const options = (preview = false) => ({ tags: [BLOG_CACHE_TAG], preview })

export async function sanityPosts(language: CmsLanguage): Promise<BlogPostSummary[]> {
  const rows = await cmsFetch<RawCard[]>(LIST_QUERY, { language }, options())
  return rows.filter(r => r.slug && r.title).map(r => toSummary(r, language))
}

export async function sanitySearch(language: CmsLanguage, text: string): Promise<BlogPostSummary[]> {
  // Every word has to be in the post, also as the start of a longer word ("demir" finds "demirleme").
  const terms = text
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 8)
    .map(w => `${w}*`)
  if (terms.length === 0) return []
  const rows = await cmsFetch<RawCard[]>(SEARCH_QUERY, { language, terms }, options())
  return rows.filter(r => r.slug && r.title).map(r => toSummary(r, language))
}

export async function sanityPost(language: CmsLanguage, slug: string, preview: boolean): Promise<BlogPostPage | null> {
  const raw = await cmsFetch<RawPost | null>(POST_QUERY, { language, slug }, options(preview))
  if (!raw || (!raw.title && !preview)) return null
  const share = readCmsImage(raw.seo?.image) ?? readCmsImage(raw.cover)
  const translations: BlogPostPage['translations'] = {}
  for (const t of raw.translations ?? []) {
    if ((t.language === 'tr' || t.language === 'en') && t.language !== language && t.slug) translations[t.language] = t.slug
  }
  return {
    ...toSummary(raw, language),
    blocks: portableTextToBlog(raw.body),
    seoTitle: raw.seo?.title?.trim() || null,
    seoDescription: raw.seo?.description?.trim() || null,
    shareImageUrl: share ? cmsShareImageUrl(share) : null,
    updatedAt: raw.updatedAt,
    preview,
    translations,
  }
}

export async function sanityCategories(language: CmsLanguage): Promise<BlogCategoryView[]> {
  const rows = await cmsFetch<RawCategory[]>(CATEGORY_QUERY, {}, options())
  return rows.flatMap(r => {
    const slug = r.slug?.[language]?.current
    const name = r.name?.[language]?.trim()
    return slug && name ? [{ slug, name, description: r.description?.[language]?.trim() ?? '' }] : []
  })
}

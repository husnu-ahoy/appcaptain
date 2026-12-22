import type { BlogBlock, BlogPostCard, CmsLanguage } from '@ahoy/shared'

/**
 * What the blog pages draw, whichever place it came from (our API or Sanity).
 * `category` is any slug here: in Sanity the categories are content, not a fixed list.
 */
export interface BlogPostSummary extends Omit<BlogPostCard, 'category'> {
  category: string
  categoryLabel: string
  /** CSS object-position from the editor's focus point. */
  coverPosition?: string
  /** Kept out of search engines (and the sitemap) by its editor. */
  noIndex?: boolean
}

export interface BlogPostPage extends BlogPostSummary {
  blocks: BlogBlock[]
  seoTitle: string | null
  seoDescription: string | null
  /** 1200×630 for link previews; null uses the cover as it is. */
  shareImageUrl: string | null
  updatedAt: string
  /** A draft shown to an editor. */
  preview: boolean
  /** Slugs of the published translations of this post. */
  translations: Partial<Record<CmsLanguage, string>>
}

export interface BlogCategoryView {
  slug: string
  name: string
  description: string
}

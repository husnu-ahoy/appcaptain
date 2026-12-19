import { blogCategory } from '@ahoy/shared'

/**
 * Small helpers for blog cards and pages that also run in the browser (the homepage
 * rail), so they stay apart from lib/blog.ts and its fetches.
 */

export const postHref = (slug: string) => `/blog/${slug}`
export const categoryHref = (slug: string) => `/blog/kategori/${slug}`

/** The category's name, or nothing for a slug this build does not know yet. */
export const categoryName = (slug: string) => blogCategory(slug)?.name ?? ''

const DATE = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })

/** "24 Nisan 2026"; empty for a missing or broken date. */
export function formatBlogDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : DATE.format(date)
}

/** Same rule as images.remotePatterns in next.config.mjs. */
const FALLBACK_SUPABASE_HOST = 'jihihjaamotedaizksdy.supabase.co'
const SUPABASE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname || FALLBACK_SUPABASE_HOST
  } catch {
    return FALLBACK_SUPABASE_HOST
  }
})()

/**
 * Whether next/image may optimise this URL. A cover on any other host is shown as it is
 * (`unoptimized`), because next/image throws on hosts next.config does not allow.
 */
export function canOptimizeImage(src: string): boolean {
  if (/^\/(?![/\\])/.test(src)) return true
  try {
    const url = new URL(src)
    if (url.protocol !== 'https:') return false
    if (url.hostname === 'images.unsplash.com') return true
    return url.hostname === SUPABASE_HOST && url.pathname.startsWith('/storage/v1/object/public/')
  } catch {
    return false
  }
}

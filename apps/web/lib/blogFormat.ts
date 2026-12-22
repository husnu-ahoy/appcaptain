import type { CmsLanguage } from '@ahoy/shared'
import { BLOG_TEXT, blogHome } from '@/lib/blogText'

/**
 * Small helpers for blog cards and pages that also run in the browser (the homepage
 * rail), so they stay apart from lib/blog.ts and its fetches.
 */

export const postHref = (slug: string, language: CmsLanguage = 'tr') => `${blogHome(language)}/${slug}`
export const categoryHref = (slug: string, language: CmsLanguage = 'tr') => `${blogHome(language)}/${language === 'tr' ? 'kategori' : 'category'}/${slug}`

const dateFormat = (language: CmsLanguage) =>
  new Intl.DateTimeFormat(BLOG_TEXT[language].dateLocale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
const DATES = { tr: dateFormat('tr'), en: dateFormat('en') }

/** "24 Nisan 2026"; empty for a missing or broken date. */
export function formatBlogDate(iso: string | null | undefined, language: CmsLanguage = 'tr'): string {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : DATES[language].format(date)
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

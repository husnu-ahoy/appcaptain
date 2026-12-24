import Link from '@/i18n/Link'
import { Search } from 'lucide-react'
import type { CmsLanguage } from '@ahoy/shared'
import { fetchBlogCategories } from '@/lib/blog'
import { categoryHref } from '@/lib/blogFormat'
import { BLOG_TEXT, blogHome, blogSearchHref } from '@/lib/blogText'
import BlogNavScroll from './BlogNavScroll'

/**
 * Deniz Rehberi's category bar under the site header, on every blog page: the blog's
 * home, the categories and a search box. On phones the links scroll sideways and
 * the search box becomes a button to /blog/ara, pinned on the right.
 *
 * `active`: "home", a category slug, or nothing. `inSection`: the page is inside that
 * category (a post) rather than the category page itself.
 */
export default async function BlogNav({
  active,
  inSection = false,
  query = '',
  language = 'tr',
}: {
  active?: string
  inSection?: boolean
  query?: string
  language?: CmsLanguage
}) {
  const t = BLOG_TEXT[language]
  const categories = await fetchBlogCategories(language)
  const current = (key: string) => (active === key ? (inSection ? 'true' : 'page') : undefined)
  const items = [{ key: 'home', href: blogHome(language), label: t.name as string }, ...categories.map(c => ({ key: c.slug, href: categoryHref(c.slug, language), label: c.name }))]

  return (
    <div className="sh-mag-nav">
      <div className="sh-container sh-mag-nav-inner">
        <BlogNavScroll>
          <nav aria-label={t.navLabel}>
            <ul className="sh-mag-nav-list">
              {items.map(item => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className={[item.key === 'home' && 'sh-mag-nav-home', active === item.key && 'is-active'].filter(Boolean).join(' ') || undefined}
                    aria-current={current(item.key)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </BlogNavScroll>
        <form className="sh-mag-search" action={blogSearchHref(language)} method="get" role="search">
          <label htmlFor="sh-mag-nav-q" className="sr-only">
            {t.searchIn}
          </label>
          <input id="sh-mag-nav-q" name="q" type="search" defaultValue={query} placeholder={t.searchPlaceholder} maxLength={100} autoComplete="off" />
          <button type="submit" aria-label={t.search}>
            <Search size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </form>
        <Link href={blogSearchHref(language)} className="sh-mag-search-link" aria-label={t.searchIn}>
          <Search size={20} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

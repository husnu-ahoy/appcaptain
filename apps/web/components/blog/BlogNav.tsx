import Link from 'next/link'
import { Search } from 'lucide-react'
import { BLOG_CATEGORIES } from '@ahoy/shared'
import { categoryHref } from '@/lib/blogFormat'
import BlogNavScroll from './BlogNavScroll'

/**
 * Deniz Rehberi's category bar under the site header, on every blog page: the blog's
 * home, the seven categories and a search box. On phones the links scroll sideways and
 * the search box becomes a button to /blog/ara, pinned on the right.
 *
 * `active`: "home", a category slug, or nothing. `inSection`: the page is inside that
 * category (a post) rather than the category page itself.
 */
export default function BlogNav({ active, inSection = false, query = '' }: { active?: string; inSection?: boolean; query?: string }) {
  const current = (key: string) => (active === key ? (inSection ? 'true' : 'page') : undefined)
  const items = [{ key: 'home', href: '/blog', label: 'Deniz Rehberi' }, ...BLOG_CATEGORIES.map(c => ({ key: c.slug, href: categoryHref(c.slug), label: c.name }))]

  return (
    <div className="sh-mag-nav">
      <div className="sh-container sh-mag-nav-inner">
        <BlogNavScroll>
          <nav aria-label="Deniz Rehberi bölümleri">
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
        <form className="sh-mag-search" action="/blog/ara" method="get" role="search">
          <label htmlFor="sh-mag-nav-q" className="sr-only">
            Deniz Rehberi&apos;nde ara
          </label>
          <input id="sh-mag-nav-q" name="q" type="search" defaultValue={query} placeholder="Rehberde ara" maxLength={100} autoComplete="off" />
          <button type="submit" aria-label="Ara">
            <Search size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </form>
        <Link href="/blog/ara" className="sh-mag-search-link" aria-label="Deniz Rehberi'nde ara">
          <Search size={20} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

import type { Metadata } from 'next'
import Link from '@/i18n/Link'
import { notFound } from 'next/navigation'
import { Search } from 'lucide-react'
import type { CmsLanguage } from '@ahoy/shared'
import BlogLanguage from '@/components/blog/BlogLanguage'
import BlogNav from '@/components/blog/BlogNav'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogPagination, { readPage } from '@/components/blog/BlogPagination'
import { PostGrid } from '@/components/blog/PostCard'
import { BLOG_PAGE_SIZE, fetchBlogList, fetchCategoriesWithPosts } from '@/lib/blog'
import { categoryHref } from '@/lib/blogFormat'
import { BLOG_TEXT, blogHome, blogSearchHref } from '@/lib/blogText'

/** Search in Deniz Rehberi (/blog/ara?q=). Result pages stay out of search engines. */

export interface BlogSearchProps {
  searchParams: Promise<{ q?: string | string[]; sayfa?: string | string[] }>
}

const readQuery = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) ?? ''

export async function blogSearchMetadata(language: CmsLanguage, { searchParams }: BlogSearchProps): Promise<Metadata> {
  const q = readQuery((await searchParams).q)
  return {
    title: `${BLOG_TEXT[language].searchTitle(q)} — ${BLOG_TEXT[language].name} | AhoyBoat`,
    robots: { index: false, follow: true },
  }
}

export default async function BlogSearch({ language, searchParams }: BlogSearchProps & { language: CmsLanguage }) {
  const t = BLOG_TEXT[language]
  const sp = await searchParams
  const q = readQuery(sp.q)
  const page = readPage(sp.sayfa)
  const [results, categories] = await Promise.all([
    q ? fetchBlogList({ language, q, limit: BLOG_PAGE_SIZE, offset: (page - 1) * BLOG_PAGE_SIZE }) : null,
    fetchCategoriesWithPosts(language),
  ])
  const pages = results ? Math.max(1, Math.ceil(results.total / BLOG_PAGE_SIZE)) : 1
  if (page > pages) notFound()
  const hrefFor = (n: number) => `${blogSearchHref(language)}?${new URLSearchParams({ q, ...(n > 1 ? { sayfa: String(n) } : {}) })}`

  return (
    <BlogLanguage language={language} className="sh-mag">
      <BlogNav query={q} language={language} />
      <div className="sh-container">
        <BlogCrumbs
          items={[
            { name: 'AhoyBoat', path: '/' },
            { name: t.name, path: blogHome(language) },
            { name: t.searchCrumb, path: blogSearchHref(language) },
          ]}
          label={t.crumbs}
        />
        <header className="sh-mag-head">
          <h1 className="sh-mag-h1">{q ? t.searchResults : t.searchIn}</h1>
          <form className="sh-mag-bigsearch" action={blogSearchHref(language)} method="get" role="search">
            <label htmlFor="sh-mag-page-q" className="sr-only">
              {t.searchWord}
            </label>
            <input id="sh-mag-page-q" name="q" type="search" defaultValue={q} placeholder={t.searchExample} maxLength={100} autoComplete="off" />
            <button type="submit">
              <Search size={18} strokeWidth={2} aria-hidden="true" /> {t.search}
            </button>
          </form>
          {results && results.total > 0 && (
            <p className="sh-mag-desc" role="status">
              {t.found(q, results.total)}
            </p>
          )}
        </header>

        {results && results.items.length > 0 ? (
          <>
            <PostGrid posts={results.items} heading="h2" language={language} />
            <BlogPagination t={t} page={page} pages={pages} hrefFor={hrefFor} />
          </>
        ) : (
          <div className="sh-mag-empty">
            {q ? (
              <>
                <p className="sh-mag-empty-title" role="status">
                  {t.notFound(q)}
                </p>
                <p>{t.tryOther}</p>
              </>
            ) : (
              <p>{t.searchHint}</p>
            )}
            <ul className="sh-mag-empty-links">
              {categories.map(c => (
                <li key={c.slug}>
                  <Link href={categoryHref(c.slug, language)}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </BlogLanguage>
  )
}

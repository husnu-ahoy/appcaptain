import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Search } from 'lucide-react'
import BlogNav from '@/components/blog/BlogNav'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogPagination, { readPage } from '@/components/blog/BlogPagination'
import { PostGrid } from '@/components/blog/PostCard'
import { BLOG_PAGE_SIZE, fetchBlogList, fetchCategoriesWithPosts } from '@/lib/blog'
import { categoryHref } from '@/lib/blogFormat'

/** Search in Deniz Rehberi (/blog/ara?q=). Result pages stay out of search engines. */

interface Props {
  searchParams: Promise<{ q?: string | string[]; sayfa?: string | string[] }>
}

const readQuery = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) ?? ''

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = readQuery((await searchParams).q)
  return {
    title: q ? `“${q}” araması — Deniz Rehberi | Ahoy Boat` : 'Arama — Deniz Rehberi | Ahoy Boat',
    robots: { index: false, follow: true },
  }
}

export default async function BlogSearchPage({ searchParams }: Props) {
  const sp = await searchParams
  const q = readQuery(sp.q)
  const page = readPage(sp.sayfa)
  const [results, categories] = await Promise.all([
    q ? fetchBlogList({ q, limit: BLOG_PAGE_SIZE, offset: (page - 1) * BLOG_PAGE_SIZE }) : null,
    fetchCategoriesWithPosts(),
  ])
  const pages = results ? Math.max(1, Math.ceil(results.total / BLOG_PAGE_SIZE)) : 1
  if (page > pages) notFound()
  const hrefFor = (n: number) => `/blog/ara?${new URLSearchParams({ q, ...(n > 1 ? { sayfa: String(n) } : {}) })}`

  return (
    <div className="sh-mag">
      <BlogNav query={q} />
      <div className="sh-container">
        <BlogCrumbs
          items={[
            { name: 'Ahoy Boat', path: '/' },
            { name: 'Deniz Rehberi', path: '/blog' },
            { name: 'Arama', path: '/blog/ara' },
          ]}
        />
        <header className="sh-mag-head">
          <h1 className="sh-mag-h1">{q ? 'Arama sonuçları' : 'Deniz Rehberi’nde ara'}</h1>
          <form className="sh-mag-bigsearch" action="/blog/ara" method="get" role="search">
            <label htmlFor="sh-mag-page-q" className="sr-only">
              Aranacak kelime
            </label>
            <input id="sh-mag-page-q" name="q" type="search" defaultValue={q} placeholder="Örneğin: Göcek, demirleme, katamaran" maxLength={100} autoComplete="off" />
            <button type="submit">
              <Search size={18} strokeWidth={2} aria-hidden="true" /> Ara
            </button>
          </form>
          {results && results.total > 0 && (
            <p className="sh-mag-desc" role="status">
              “{q}” için {results.total} yazı bulundu.
            </p>
          )}
        </header>

        {results && results.items.length > 0 ? (
          <>
            <PostGrid posts={results.items} heading="h2" />
            <BlogPagination page={page} pages={pages} hrefFor={hrefFor} />
          </>
        ) : (
          <div className="sh-mag-empty">
            {q ? (
              <>
                <p className="sh-mag-empty-title" role="status">
                  “{q}” için yazı bulamadık
                </p>
                <p>Başka bir kelimeyle dene ya da kategorilere göz at:</p>
              </>
            ) : (
              <p>Bir yer adı, tekne tipi ya da konu yaz. Kategorilere de göz atabilirsin:</p>
            )}
            <ul className="sh-mag-empty-links">
              {categories.map(c => (
                <li key={c.slug}>
                  <Link href={categoryHref(c.slug)}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

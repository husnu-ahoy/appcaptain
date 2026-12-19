import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { blogCategory } from '@ahoy/shared'
import BlogNav from '@/components/blog/BlogNav'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogPagination, { readPage } from '@/components/blog/BlogPagination'
import { PostGrid } from '@/components/blog/PostCard'
import { BLOG_PAGE_SIZE, fetchBlogList, fetchCategoriesWithPosts } from '@/lib/blog'
import { categoryHref } from '@/lib/blogFormat'
import { breadcrumbLd, ldJson } from '@/lib/structuredData'

/** One Deniz Rehberi category: its posts, twelve to a page (?sayfa=N). */

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ sayfa?: string | string[] }>
}

const pageHref = (slug: string, n: number) => (n > 1 ? `${categoryHref(slug)}?sayfa=${n}` : categoryHref(slug))

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params
  const category = blogCategory(slug)
  if (!category) return { title: 'Sayfa bulunamadı | Ahoy Boat', robots: { index: false, follow: false } }
  const page = readPage((await searchParams).sayfa)
  const list = await fetchBlogList({ category: category.slug, limit: 1 })
  const title = `${category.name} — Deniz Rehberi${page > 1 ? ` (sayfa ${page})` : ''} | Ahoy Boat`
  const url = pageHref(category.slug, page)
  return {
    title,
    description: category.description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      url,
      siteName: 'Ahoy Boat',
      locale: 'tr_TR',
      title,
      description: category.description,
      images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: 'Ahoy Boat: Türkiye\'de tekne kiralama' }],
    },
    // An empty category is not worth a search result yet.
    ...(list.total === 0 ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function BlogCategoryPage({ params, searchParams }: Props) {
  const { slug } = await params
  const category = blogCategory(slug)
  if (!category) notFound()
  const page = readPage((await searchParams).sayfa)

  const list = await fetchBlogList({ category: category.slug, limit: BLOG_PAGE_SIZE, offset: (page - 1) * BLOG_PAGE_SIZE })
  const pages = Math.max(1, Math.ceil(list.total / BLOG_PAGE_SIZE))
  if (page > pages) notFound()
  const others = list.total === 0 ? (await fetchCategoriesWithPosts()).filter(c => c.slug !== category.slug) : []

  const crumbs = [
    { name: 'Ahoy Boat', path: '/' },
    { name: 'Deniz Rehberi', path: '/blog' },
    { name: category.name, path: categoryHref(category.slug) },
  ]

  return (
    <div className="sh-mag">
      <BlogNav active={category.slug} />
      <div className="sh-container">
        <BlogCrumbs items={crumbs} linkLast={page > 1} />
        <header className="sh-mag-head">
          <h1 className="sh-mag-h1">{category.name}</h1>
          <p className="sh-mag-desc">{category.description}</p>
        </header>

        {list.items.length > 0 ? (
          <>
            <PostGrid posts={list.items} heading="h2" />
            <BlogPagination page={page} pages={pages} hrefFor={n => pageHref(category.slug, n)} />
          </>
        ) : (
          <div className="sh-mag-empty">
            <p className="sh-mag-empty-title">Bu kategoride henüz yazı yok</p>
            {others.length > 0 ? (
              <>
                <p>Diğer kategorilerdeki yazılara göz atabilirsin:</p>
                <ul className="sh-mag-empty-links">
                  {others.map(c => (
                    <li key={c.slug}>
                      <Link href={categoryHref(c.slug)}>{c.name}</Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                <Link href="/blog">Deniz Rehberi ana sayfasına dön</Link>
              </p>
            )}
          </div>
        )}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd(crumbs)) }} />
    </div>
  )
}

import type { Metadata } from 'next'
import Link from '@/i18n/Link'
import { notFound } from 'next/navigation'
import type { CmsLanguage } from '@ahoy/shared'
import BlogLanguage from '@/components/blog/BlogLanguage'
import BlogNav from '@/components/blog/BlogNav'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogPagination, { readPage } from '@/components/blog/BlogPagination'
import { PostGrid } from '@/components/blog/PostCard'
import { BLOG_PAGE_SIZE, fetchBlogCategories, fetchBlogList, fetchCategoriesWithPosts } from '@/lib/blog'
import { categoryHref } from '@/lib/blogFormat'
import { BLOG_TEXT, blogHome } from '@/lib/blogText'
import { breadcrumbLd, ldJson } from '@/lib/structuredData'

/** One Deniz Rehberi category: its posts, twelve to a page (?sayfa=N). */

export interface BlogCategoryProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ sayfa?: string | string[] }>
}

const pageHref = (slug: string, n: number, language: CmsLanguage) => `${categoryHref(slug, language)}${n > 1 ? `?sayfa=${n}` : ''}`
const findCategory = async (slug: string, language: CmsLanguage) => (await fetchBlogCategories(language)).find(c => c.slug === slug)

export async function blogCategoryMetadata(language: CmsLanguage, { params, searchParams }: BlogCategoryProps): Promise<Metadata> {
  const t = BLOG_TEXT[language]
  const { slug } = await params
  const category = await findCategory(slug, language)
  if (!category) return { title: `${t.notFoundPage} | AhoyBoat`, robots: { index: false, follow: false } }
  const page = readPage((await searchParams).sayfa)
  const list = await fetchBlogList({ language, category: category.slug, limit: 1 })
  const title = `${category.name} — ${t.name}${page > 1 ? t.pageSuffix(page) : ''} | AhoyBoat`
  const url = pageHref(category.slug, page, language)
  return {
    title,
    description: category.description || t.description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      url,
      siteName: 'AhoyBoat',
      locale: t.ogLocale,
      title,
      description: category.description || t.description,
      images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: t.ogAlt }],
    },
    // An empty category is not worth a search result yet.
    ...(list.total === 0 ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function BlogCategory({ language, params, searchParams }: BlogCategoryProps & { language: CmsLanguage }) {
  const t = BLOG_TEXT[language]
  const { slug } = await params
  const category = await findCategory(slug, language)
  if (!category) notFound()
  const page = readPage((await searchParams).sayfa)

  const list = await fetchBlogList({ language, category: category.slug, limit: BLOG_PAGE_SIZE, offset: (page - 1) * BLOG_PAGE_SIZE })
  const pages = Math.max(1, Math.ceil(list.total / BLOG_PAGE_SIZE))
  if (page > pages) notFound()
  const others = list.total === 0 ? (await fetchCategoriesWithPosts(language)).filter(c => c.slug !== category.slug) : []

  const crumbs = [
    { name: 'AhoyBoat', path: '/' },
    { name: t.name, path: blogHome(language) },
    { name: category.name, path: categoryHref(category.slug, language) },
  ]

  return (
    <BlogLanguage language={language} className="sh-mag">
      <BlogNav active={category.slug} language={language} />
      <div className="sh-container">
        <BlogCrumbs items={crumbs} linkLast={page > 1} label={t.crumbs} />
        <header className="sh-mag-head">
          <h1 className="sh-mag-h1">{category.name}</h1>
          {category.description && <p className="sh-mag-desc">{category.description}</p>}
        </header>

        {list.items.length > 0 ? (
          <>
            <PostGrid posts={list.items} heading="h2" language={language} />
            <BlogPagination t={t} page={page} pages={pages} hrefFor={n => pageHref(category.slug, n, language)} />
          </>
        ) : (
          <div className="sh-mag-empty">
            <p className="sh-mag-empty-title">{t.emptyCategory}</p>
            {others.length > 0 ? (
              <>
                <p>{t.otherCategories}</p>
                <ul className="sh-mag-empty-links">
                  {others.map(c => (
                    <li key={c.slug}>
                      <Link href={categoryHref(c.slug, language)}>{c.name}</Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                <Link href={blogHome(language)}>{t.backHome}</Link>
              </p>
            )}
          </div>
        )}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd(crumbs)) }} />
    </BlogLanguage>
  )
}

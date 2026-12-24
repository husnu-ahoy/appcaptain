import type { Metadata } from 'next'
import Link from '@/i18n/Link'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { blogOutline, CMS_LANGUAGES, type CmsLanguage } from '@ahoy/shared'
import CmsImage from '@/components/cms/CmsImage'
import BlogLanguage from '@/components/blog/BlogLanguage'
import ArticleProgress from '@/components/blog/ArticleProgress'
import ArticleShare from '@/components/blog/ArticleShare'
import BlogBody from '@/components/blog/BlogBody'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogNav from '@/components/blog/BlogNav'
import { PostGrid } from '@/components/blog/PostCard'
import TableOfContents from '@/components/blog/TableOfContents'
import { fetchBlogPost, fetchRelatedPosts } from '@/lib/blog'
import { categoryHref, formatBlogDate, postHref } from '@/lib/blogFormat'
import { isEnglishIndexed } from '@/i18n/seo'
import { BLOG_TEXT, blogHome } from '@/lib/blogText'
import { blogPostingLd, breadcrumbLd, ldJson } from '@/lib/structuredData'

/**
 * A Deniz Rehberi post, drawn from its blocks as React elements. A preview (the Studio's
 * "Önizle", or the old admin's ?onizleme= link) is read fresh and stays out of search engines.
 */

export interface BlogArticleProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ onizleme?: string | string[] }>
}

const readToken = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined

async function readPost(language: CmsLanguage, { params, searchParams }: BlogArticleProps) {
  const { slug } = await params
  return fetchBlogPost(slug, { language, token: readToken((await searchParams).onizleme), draft: (await draftMode()).isEnabled })
}

export async function blogArticleMetadata(language: CmsLanguage, props: BlogArticleProps): Promise<Metadata> {
  const t = BLOG_TEXT[language]
  const noindex = { index: false, follow: false }
  let post
  try {
    post = await readPost(language, props)
  } catch {
    return { title: `${t.name} | AhoyBoat`, robots: noindex }
  }
  if (!post) return { title: `${t.notFoundPost} | AhoyBoat`, robots: noindex }

  const headline = post.seoTitle ?? post.title
  const description = post.seoDescription ?? post.excerpt
  const url = postHref(post.slug, language)
  const section = post.categoryLabel
  // hreflang: this post and its published translations point at each other, once English is open to search engines.
  const versions = Object.entries({ ...post.translations, [language]: post.slug }).map(([id, slug]) => [id, postHref(slug, id as CmsLanguage)] as const)
  const languages = isEnglishIndexed(`/blog/${post.slug}`) && versions.length > 1 ? Object.fromEntries([...versions, ['x-default', versions.find(([id]) => id === 'tr')?.[1] ?? url]]) : undefined
  return {
    title: `${headline} | AhoyBoat`,
    description,
    alternates: { canonical: url, ...(languages ? { languages } : {}) },
    openGraph: {
      type: 'article',
      url,
      siteName: 'AhoyBoat',
      locale: t.ogLocale,
      title: headline,
      description,
      ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
      modifiedTime: post.updatedAt,
      ...(section ? { section } : {}),
      images: post.shareImageUrl
        ? [{ url: post.shareImageUrl, width: 1200, height: 630, alt: post.coverImageAlt ?? post.title }]
        : post.coverImageUrl
        ? [{ url: post.coverImageUrl, alt: post.coverImageAlt ?? post.title }]
        : [{ url: '/og-default.jpg', width: 1200, height: 630, alt: t.ogAlt }],
    },
    twitter: { card: 'summary_large_image', title: headline, description },
    ...(post.preview ? { robots: noindex } : post.noIndex ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function BlogArticle({ language, ...props }: BlogArticleProps & { language: CmsLanguage }) {
  const t = BLOG_TEXT[language]
  const post = await readPost(language, props)
  if (!post) notFound()

  const { blocks } = post
  const toc = blogOutline(blocks).filter(h => h.level === 2)
  const related = await fetchRelatedPosts(post, language)
  const category = post.category && post.categoryLabel
  const date = formatBlogDate(post.publishedAt, language)
  const crumbs = [
    { name: 'AhoyBoat', path: '/' },
    { name: t.name, path: blogHome(language) },
    ...(category ? [{ name: category, path: categoryHref(post.category, language) }] : []),
  ]

  return (
    <>
      <ArticleProgress />
      {post.preview && (
        <p className="sh-mag-preview" role="status">
          {t.preview}
          {(await draftMode()).isEnabled && (
            <>
              {' · '}
              {/* not next/link: a prefetch would already leave the preview */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/api/onizleme/kapat">{t.leavePreview}</a>
            </>
          )}
        </p>
      )}
      <BlogLanguage language={language} className="sh-mag">
        <BlogNav active={post.category} inSection language={language} />
        <article className={`sh-container sh-mag-article${toc.length > 1 ? '' : ' sh-mag-article--solo'}`}>
          <header className="sh-mag-ahead">
            <BlogCrumbs items={crumbs} linkLast label={t.crumbs} />
            {category && (
              <p className="sh-mag-kicker">
                <Link href={categoryHref(post.category, language)}>{category}</Link>
              </p>
            )}
            <h1 className="sh-mag-atitle">{post.title}</h1>
            <p className="sh-mag-standfirst">{post.excerpt}</p>
            <p className="sh-mag-ameta">
              <b>{post.authorName}</b>
              {date && <time dateTime={post.publishedAt ?? undefined}>{date}</time>}
              <span>{t.minutes(post.readingMinutes)}</span>
              {CMS_LANGUAGES.map(({ id }) => {
                const slug = post.translations[id]
                return (
                  slug && (
                    <Link key={id} href={postHref(slug, id)} language={id} hrefLang={id} lang={id}>
                      {BLOG_TEXT[id].readIn}
                    </Link>
                  )
                )
              })}
            </p>
          </header>

          {post.coverImageUrl && (
            <div className="sh-mag-cover">
              <CmsImage src={post.coverImageUrl} position={post.coverPosition} alt={post.coverImageAlt ?? ''} fill priority sizes="(max-width: 1328px) 100vw, 1280px" />
            </div>
          )}

          {toc.length > 1 && (
            <aside className="sh-mag-aside">
              <TableOfContents items={toc} title={t.contents} />
            </aside>
          )}

          <div className="sh-mag-abody">
            <BlogBody blocks={blocks} t={t} />
            <footer className="sh-mag-aend">
              <ArticleShare title={post.title} language={language} />
              <div className="sh-mag-rent">
                <p>
                  <b>{t.rentLead}</b> {t.rentText}
                </p>
                <Link href="/tekne-kiralama" className="sh-mag-more">
                  {t.rentLink} <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
            </footer>
          </div>
        </article>

        {related.length > 0 && (
          <section className="sh-mag-related" aria-labelledby="mag-related">
            <div className="sh-container">
              <div className="sh-mag-shelf-head">
                <h2 id="mag-related" className="sh-mag-shelf-title">
                  {t.keepReading}
                </h2>
                <Link href={blogHome(language)} className="sh-mag-more">
                  {t.allPosts} <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
              <PostGrid posts={related} language={language} />
            </div>
          </section>
        )}
      </BlogLanguage>
      {!post.preview && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(blogPostingLd(post, language)) }} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([...crumbs, { name: post.title, path: postHref(post.slug, language) }])) }}
      />
    </>
  )
}

import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { blogOutline, parseBlogMarkdown } from '@ahoy/shared'
import ArticleProgress from '@/components/blog/ArticleProgress'
import ArticleShare from '@/components/blog/ArticleShare'
import BlogBody from '@/components/blog/BlogBody'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogNav from '@/components/blog/BlogNav'
import { PostGrid } from '@/components/blog/PostCard'
import TableOfContents from '@/components/blog/TableOfContents'
import { fetchBlogPost, fetchRelatedPosts } from '@/lib/blog'
import { canOptimizeImage, categoryHref, categoryName, formatBlogDate, postHref } from '@/lib/blogFormat'
import { blogPostingLd, breadcrumbLd, ldJson } from '@/lib/structuredData'

/**
 * A Deniz Rehberi post. The body is the post's Markdown, parsed into blocks and drawn
 * as React elements. `?onizleme=` is an admin preview link: the draft is read fresh and
 * the page stays out of search engines.
 */

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ onizleme?: string | string[] }>
}

const readToken = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params
  const preview = readToken((await searchParams).onizleme)
  const noindex = { index: false, follow: false }
  let post
  try {
    post = await fetchBlogPost(slug, preview)
  } catch {
    return { title: 'Deniz Rehberi | Ahoy Boat', robots: noindex }
  }
  if (!post) return { title: 'Yazı bulunamadı | Ahoy Boat', robots: noindex }

  const headline = post.seoTitle ?? post.title
  const description = post.seoDescription ?? post.excerpt
  const url = postHref(post.slug)
  const section = categoryName(post.category)
  return {
    title: `${headline} | Ahoy Boat`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      siteName: 'Ahoy Boat',
      locale: 'tr_TR',
      title: headline,
      description,
      ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
      modifiedTime: post.updatedAt,
      ...(section ? { section } : {}),
      images: post.coverImageUrl
        ? [{ url: post.coverImageUrl, alt: post.coverImageAlt ?? post.title }]
        : [{ url: '/og-default.jpg', width: 1200, height: 630, alt: 'Ahoy Boat: Türkiye\'de tekne kiralama' }],
    },
    twitter: { card: 'summary_large_image', title: headline, description },
    ...(preview ? { robots: noindex } : {}),
  }
}

export default async function BlogPostPage({ params, searchParams }: Props) {
  const { slug } = await params
  const preview = readToken((await searchParams).onizleme)
  const post = await fetchBlogPost(slug, preview)
  if (!post) notFound()

  const blocks = parseBlogMarkdown(post.body)
  const toc = blogOutline(blocks).filter(h => h.level === 2)
  const related = await fetchRelatedPosts(post)
  const category = categoryName(post.category)
  const date = formatBlogDate(post.publishedAt)
  const crumbs = [
    { name: 'Ahoy Boat', path: '/' },
    { name: 'Deniz Rehberi', path: '/blog' },
    ...(category ? [{ name: category, path: categoryHref(post.category) }] : []),
  ]

  return (
    <>
      <ArticleProgress />
      {post.preview && (
        <p className="sh-mag-preview" role="status">
          Önizleme: bu yazı henüz yayında değil
        </p>
      )}
      <div className="sh-mag">
        <BlogNav active={post.category} inSection />
        <article className={`sh-container sh-mag-article${toc.length > 1 ? '' : ' sh-mag-article--solo'}`}>
          <header className="sh-mag-ahead">
            <BlogCrumbs items={crumbs} linkLast />
            {category && (
              <p className="sh-mag-kicker">
                <Link href={categoryHref(post.category)}>{category}</Link>
              </p>
            )}
            <h1 className="sh-mag-atitle">{post.title}</h1>
            <p className="sh-mag-standfirst">{post.excerpt}</p>
            <p className="sh-mag-ameta">
              <b>{post.authorName}</b>
              {date && <time dateTime={post.publishedAt ?? undefined}>{date}</time>}
              <span>{post.readingMinutes} dk okuma</span>
            </p>
          </header>

          {post.coverImageUrl && (
            <div className="sh-mag-cover">
              <Image
                src={post.coverImageUrl}
                alt={post.coverImageAlt ?? ''}
                fill
                priority
                sizes="(max-width: 1328px) 100vw, 1280px"
                unoptimized={!canOptimizeImage(post.coverImageUrl)}
              />
            </div>
          )}

          {toc.length > 1 && (
            <aside className="sh-mag-aside">
              <TableOfContents items={toc} />
            </aside>
          )}

          <div className="sh-mag-abody">
            <BlogBody blocks={blocks} />
            <footer className="sh-mag-aend">
              <ArticleShare title={post.title} />
              <div className="sh-mag-rent">
                <p>
                  <b>Denize açılmak için tekne mi arıyorsun?</b> Saatlik, günlük ya da haftalık kiralık tekneleri karşılaştırabilirsin.
                </p>
                <Link href="/tekne-kiralama" className="sh-mag-more">
                  Tekneleri gör <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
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
                  Okumaya devam et
                </h2>
                <Link href="/blog" className="sh-mag-more">
                  Tüm yazılar <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
              <PostGrid posts={related} />
            </div>
          </section>
        )}
      </div>
      {!post.preview && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(blogPostingLd(post, category)) }} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([...crumbs, { name: post.title, path: postHref(post.slug) }])) }}
      />
    </>
  )
}

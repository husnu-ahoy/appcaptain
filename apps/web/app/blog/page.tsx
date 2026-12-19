import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { BlogPostCard } from '@ahoy/shared'
import BlogNav from '@/components/blog/BlogNav'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import { PostGrid } from '@/components/blog/PostCard'
import { fetchBlogList, fetchCategoryShelves } from '@/lib/blog'
import { canOptimizeImage, categoryHref, categoryName, formatBlogDate, postHref } from '@/lib/blogFormat'

/**
 * Deniz Rehberi's home: the lead story (the newest featured post, else the newest), the
 * next newest posts beside it, then a shelf of three per category that has posts.
 */

export const revalidate = 300

const TITLE = 'Deniz Rehberi | Ahoy Boat'
const DESCRIPTION = 'Rota önerileri, koylar ve limanlar, teknede yaşam, denizcilik ve tekne kiralama üzerine yazılar.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/blog' },
  openGraph: {
    type: 'website',
    url: '/blog',
    siteName: 'Ahoy Boat',
    locale: 'tr_TR',
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: 'Ahoy Boat: Türkiye\'de tekne kiralama' }],
  },
}

const LATEST_COUNT = 4

function Byline({ post, author = true }: { post: BlogPostCard; author?: boolean }) {
  const date = formatBlogDate(post.publishedAt)
  return <p className="sh-mag-byline">{[author ? post.authorName : '', date, `${post.readingMinutes} dk okuma`].filter(Boolean).join(' · ')}</p>
}

function Lead({ post }: { post: BlogPostCard }) {
  const category = categoryName(post.category)
  return (
    <article className={`sh-mag-lead${post.coverImageUrl ? '' : ' sh-mag-lead--text'}`}>
      {post.coverImageUrl && (
        <Link href={postHref(post.slug)} className="sh-mag-lead-img" tabIndex={-1} aria-hidden="true">
          <Image src={post.coverImageUrl} alt="" fill priority sizes="(max-width: 1000px) 100vw, 840px" unoptimized={!canOptimizeImage(post.coverImageUrl)} />
        </Link>
      )}
      <div className="sh-mag-lead-text">
        {category && (
          <p className="sh-mag-kicker">
            <Link href={categoryHref(post.category)}>{category}</Link>
          </p>
        )}
        <h2 className="sh-mag-lead-title">
          <Link href={postHref(post.slug)}>{post.title}</Link>
        </h2>
        <p className="sh-mag-lead-excerpt">{post.excerpt}</p>
        <Byline post={post} />
      </div>
    </article>
  )
}

function Latest({ posts }: { posts: BlogPostCard[] }) {
  return (
    <section className="sh-mag-latest" aria-labelledby="mag-latest">
      <h2 id="mag-latest" className="sh-mag-label">
        Son yazılar
      </h2>
      <ol className="sh-mag-latest-list">
        {posts.map(p => (
          <li key={p.slug}>
            <article className={`sh-mag-row${p.coverImageUrl ? '' : ' sh-mag-row--text'}`}>
              <div className="sh-mag-row-text">
                <p className="sh-mag-kicker">{categoryName(p.category)}</p>
                <h3 className="sh-mag-row-title">
                  <Link href={postHref(p.slug)} className="sh-mag-stretch">
                    {p.title}
                  </Link>
                </h3>
                <Byline post={p} author={false} />
              </div>
              {p.coverImageUrl && (
                <div className="sh-mag-row-img">
                  <Image src={p.coverImageUrl} alt="" fill sizes="120px" unoptimized={!canOptimizeImage(p.coverImageUrl)} />
                </div>
              )}
            </article>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default async function BlogHomePage() {
  const [newest, featured, shelves] = await Promise.all([
    fetchBlogList({ limit: LATEST_COUNT + 1 }),
    fetchBlogList({ featured: true, limit: 1 }),
    fetchCategoryShelves(),
  ])
  const lead = featured.items[0] ?? newest.items[0]
  const latest = lead ? newest.items.filter(p => p.slug !== lead.slug).slice(0, LATEST_COUNT) : []
  // Every category with posts gets a shelf of its three newest; only the lead story is not repeated there
  // (the short "Son yazılar" list above is a list of headlines, the shelves are for browsing by category).
  const shelvesToShow = shelves.map(s => ({ ...s, items: s.items.filter(p => p.slug !== lead?.slug).slice(0, 3) })).filter(s => s.items.length > 0)

  return (
    <div className="sh-mag">
      <BlogNav active="home" />
      <div className="sh-container">
        <BlogCrumbs
          items={[
            { name: 'Ahoy Boat', path: '/' },
            { name: 'Deniz Rehberi', path: '/blog' },
          ]}
        />
        <header className="sh-mag-head">
          <h1 className="sh-mag-h1">Deniz Rehberi</h1>
          <p className="sh-mag-desc">{DESCRIPTION}</p>
        </header>

        {lead ? (
          <div className={`sh-mag-top${latest.length === 0 ? ' sh-mag-top--solo' : ''}`}>
            <Lead post={lead} />
            {latest.length > 0 && <Latest posts={latest} />}
          </div>
        ) : (
          <div className="sh-mag-empty">
            <p className="sh-mag-empty-title">Henüz yayında yazı yok.</p>
            <p>
              Yazılar yayınlandıkça burada görünecek. Bu arada <Link href="/tekne-kiralama">kiralık teknelere</Link> göz atabilirsin.
            </p>
          </div>
        )}

        {shelvesToShow.map(({ category, items }) => (
          <section key={category.slug} className="sh-mag-shelf" aria-labelledby={`mag-${category.slug}`}>
            <div className="sh-mag-shelf-head">
              <h2 id={`mag-${category.slug}`} className="sh-mag-shelf-title">
                <Link href={categoryHref(category.slug)}>{category.name}</Link>
              </h2>
              <Link href={categoryHref(category.slug)} className="sh-mag-more">
                Tümünü gör <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
            <p className="sh-mag-shelf-desc">{category.description}</p>
            <PostGrid posts={items} />
          </section>
        ))}
      </div>
    </div>
  )
}

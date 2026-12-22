import type { Metadata } from 'next'
import { Fragment } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { BlogPostCard } from '@ahoy/shared'
import BlogNav from '@/components/blog/BlogNav'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogRail from '@/components/blog/BlogRail'
import PostCard, { postByline } from '@/components/blog/PostCard'
import { fetchBlogList, fetchCategoryShelves } from '@/lib/blog'
import { canOptimizeImage, categoryHref, categoryName, postHref } from '@/lib/blogFormat'

/**
 * Deniz Rehberi's home, laid out like a travel magazine's front page: the lead story (the
 * newest featured post, else the newest) big on the left with the next four newest beside
 * it, then a sideways row of cards for every category that has posts, with a row of topic
 * tiles (one per category, its newest cover) after the second row.
 */

export const revalidate = 300

const TITLE = 'Deniz Rehberi | AhoyBoat'
const DESCRIPTION = 'Denize ilk adımını atanlar ve daha fazlasını merak edenler için: rotalar, teknede yaşam, denizcilik ve kiralama üzerine anlaşılır yazılar.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/blog' },
  openGraph: {
    type: 'website',
    url: '/blog',
    siteName: 'AhoyBoat',
    locale: 'tr_TR',
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: 'AhoyBoat: Türkiye\'de tekne kiralama' }],
  },
}

const LATEST_COUNT = 4
/** Cards per category row (the row scrolls; three show at a time on desktop). */
const RAIL_COUNT = 10
/** The topic tiles come after this many category rows, and only when this many categories have posts. */
const TILES_AFTER = 2
const TILES_MIN = 3

function Lead({ post }: { post: BlogPostCard }) {
  const category = categoryName(post.category)
  return (
    <article className={`sh-mag-lead${post.coverImageUrl ? '' : ' sh-mag-lead--text'}`}>
      {post.coverImageUrl && (
        <Link href={postHref(post.slug)} className="sh-mag-lead-img" tabIndex={-1} aria-hidden="true">
          <Image src={post.coverImageUrl} alt="" fill priority sizes="(max-width: 1000px) 100vw, 740px" unoptimized={!canOptimizeImage(post.coverImageUrl)} />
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
        <p className="sh-mag-byline">{postByline(post)}</p>
      </div>
    </article>
  )
}

function Latest({ posts }: { posts: BlogPostCard[] }) {
  return (
    <section className="sh-mag-latest" aria-labelledby="mag-latest">
      <h2 id="mag-latest" className="sr-only">
        Son yazılar
      </h2>
      <ol className="sh-mag-latest-list">
        {posts.map(p => (
          <li key={p.slug}>
            <article className={`sh-mag-row${p.coverImageUrl ? '' : ' sh-mag-row--text'}`}>
              {p.coverImageUrl && (
                <div className="sh-mag-row-img">
                  <Image src={p.coverImageUrl} alt="" fill sizes="(max-width: 640px) 112px, 200px" unoptimized={!canOptimizeImage(p.coverImageUrl)} />
                </div>
              )}
              <div className="sh-mag-row-text">
                <h3 className="sh-mag-row-title">
                  <Link href={postHref(p.slug)} className="sh-mag-stretch">
                    {p.title}
                  </Link>
                </h3>
                <p className="sh-mag-row-excerpt">{p.excerpt}</p>
                <p className="sh-mag-byline">{postByline(p)}</p>
              </div>
            </article>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Topics({ topics }: { topics: { slug: string; name: string; cover: string | null }[] }) {
  return (
    <section className="sh-mag-shelf sh-mag-topics" aria-labelledby="mag-topics">
      <div className="sh-mag-shelf-head">
        <h2 id="mag-topics" className="sh-mag-shelf-title">
          Konulara göz at
        </h2>
      </div>
      <BlogRail label="Konular" variant="tiles">
        {topics.map(t => (
          <li key={t.slug}>
            <Link href={categoryHref(t.slug)} className={`sh-mag-tile${t.cover ? '' : ' sh-mag-tile--plain'}`}>
              {t.cover && <Image src={t.cover} alt="" fill sizes="(max-width: 640px) 45vw, 250px" unoptimized={!canOptimizeImage(t.cover)} />}
              <span className="sh-mag-tile-name">{t.name}</span>
            </Link>
          </li>
        ))}
      </BlogRail>
    </section>
  )
}

export default async function BlogHomePage() {
  const [newest, featured, shelves] = await Promise.all([
    fetchBlogList({ limit: LATEST_COUNT + 1 }),
    fetchBlogList({ featured: true, limit: 1 }),
    fetchCategoryShelves(RAIL_COUNT),
  ])
  const lead = featured.items[0] ?? newest.items[0]
  const latest = lead ? newest.items.filter(p => p.slug !== lead.slug).slice(0, LATEST_COUNT) : []
  // Every category with posts gets a row of its newest; only the lead story is not repeated there
  // (the four beside it are a list of headlines, the rows are for browsing by category).
  const rows = shelves.map(s => ({ ...s, items: s.items.filter(p => p.slug !== lead?.slug) })).filter(s => s.items.length > 0)
  const topics = shelves
    .filter(s => s.items.length > 0)
    .map(s => {
      // the category's newest cover, but not the lead story's photo (it is already big at the top)
      const withCover = s.items.filter(p => p.coverImageUrl)
      const pick = withCover.find(p => p.slug !== lead?.slug) ?? withCover[0]
      return { slug: s.category.slug, name: s.category.name, cover: pick?.coverImageUrl ?? null }
    })
  const showTopics = topics.length >= TILES_MIN
  const topicsAt = Math.min(TILES_AFTER, rows.length)

  return (
    <div className="sh-mag sh-mag--home">
      <BlogNav active="home" />
      <div className="sh-container">
        <BlogCrumbs
          items={[
            { name: 'AhoyBoat', path: '/' },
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
              Yeni yazılar yayınlandıkça burada görünecek. Bu arada <Link href="/tekne-kiralama">teknelere</Link> göz atabilirsin.
            </p>
          </div>
        )}

        {rows.map(({ category, items }, i) => (
          <Fragment key={category.slug}>
            {showTopics && i === topicsAt && <Topics topics={topics} />}
            <section className="sh-mag-shelf" aria-labelledby={`mag-${category.slug}`}>
              <div className="sh-mag-shelf-head">
                <h2 id={`mag-${category.slug}`} className="sh-mag-shelf-title">
                  <Link href={categoryHref(category.slug)}>{category.name}</Link>
                </h2>
                <Link href={categoryHref(category.slug)} className="sh-mag-more">
                  Tümünü gör <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
              <BlogRail label={category.name}>
                {items.map(p => (
                  <li key={p.slug}>
                    <PostCard post={p} category={false} />
                  </li>
                ))}
              </BlogRail>
            </section>
          </Fragment>
        ))}
        {showTopics && topicsAt === rows.length && <Topics topics={topics} />}
      </div>
    </div>
  )
}

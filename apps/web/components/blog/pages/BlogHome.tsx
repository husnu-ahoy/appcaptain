import type { Metadata } from 'next'
import { Fragment } from 'react'
import Link from '@/i18n/Link'
import { ArrowRight } from 'lucide-react'
import type { CmsLanguage } from '@ahoy/shared'
import CmsImage from '@/components/cms/CmsImage'
import BlogNav from '@/components/blog/BlogNav'
import BlogCrumbs from '@/components/blog/BlogCrumbs'
import BlogRail from '@/components/blog/BlogRail'
import PostCard, { postByline } from '@/components/blog/PostCard'
import { fetchBlogList, fetchCategoryShelves } from '@/lib/blog'
import { categoryHref, postHref } from '@/lib/blogFormat'
import { isEnglishIndexed } from '@/i18n/seo'
import { BLOG_TEXT, blogHome } from '@/lib/blogText'
import type { BlogPostSummary } from '@/lib/blogTypes'
import BlogLanguage from '@/components/blog/BlogLanguage'

/**
 * Deniz Rehberi's home, laid out like a travel magazine's front page: the lead story (the
 * newest featured post, else the newest) big on the left with the next four newest beside
 * it, then a sideways row of cards for every category that has posts, with a row of topic
 * tiles (one per category, its newest cover) after the second row.
 */

/** The blog home's titles; `languages`: the languages that have posts (search engines link them to each other). */
export async function blogHomeMetadata(language: CmsLanguage): Promise<Metadata> {
  const t = BLOG_TEXT[language]
  const title = `${t.name} | AhoyBoat`
  const url = blogHome(language)
  const english = isEnglishIndexed('/blog') && (await fetchBlogList({ language: 'en', limit: 1 })).total > 0
  return {
    title,
    description: t.description,
    alternates: { canonical: url, ...(english ? { languages: { tr: blogHome('tr'), en: blogHome('en'), 'x-default': blogHome('tr') } } : {}) },
    openGraph: {
      type: 'website',
      url,
      siteName: 'AhoyBoat',
      locale: t.ogLocale,
      title,
      description: t.description,
      images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: t.ogAlt }],
    },
    ...(language === 'en' && !english ? { robots: { index: false, follow: true } } : {}),
  }
}

const LATEST_COUNT = 4
/** Cards per category row (the row scrolls; three show at a time on desktop). */
const RAIL_COUNT = 10
/** The topic tiles come after this many category rows, and only when this many categories have posts. */
const TILES_AFTER = 2
const TILES_MIN = 3

function Lead({ post, language }: { post: BlogPostSummary; language: CmsLanguage }) {
  const category = post.categoryLabel
  return (
    <article className={`sh-mag-lead${post.coverImageUrl ? '' : ' sh-mag-lead--text'}`}>
      {post.coverImageUrl && (
        <Link href={postHref(post.slug, language)} className="sh-mag-lead-img" tabIndex={-1} aria-hidden="true">
          <CmsImage src={post.coverImageUrl} position={post.coverPosition} alt="" fill priority sizes="(max-width: 1000px) 100vw, 740px" />
        </Link>
      )}
      <div className="sh-mag-lead-text">
        {category && (
          <p className="sh-mag-kicker">
            <Link href={categoryHref(post.category, language)}>{category}</Link>
          </p>
        )}
        <h2 className="sh-mag-lead-title">
          <Link href={postHref(post.slug, language)}>{post.title}</Link>
        </h2>
        <p className="sh-mag-lead-excerpt">{post.excerpt}</p>
        <p className="sh-mag-byline">{postByline(post, language)}</p>
      </div>
    </article>
  )
}

function Latest({ posts, language }: { posts: BlogPostSummary[]; language: CmsLanguage }) {
  return (
    <section className="sh-mag-latest" aria-labelledby="mag-latest">
      <h2 id="mag-latest" className="sr-only">
        {BLOG_TEXT[language].latest}
      </h2>
      <ol className="sh-mag-latest-list">
        {posts.map(p => (
          <li key={p.slug}>
            <article className={`sh-mag-row${p.coverImageUrl ? '' : ' sh-mag-row--text'}`}>
              {p.coverImageUrl && (
                <div className="sh-mag-row-img">
                  <CmsImage src={p.coverImageUrl} position={p.coverPosition} alt="" fill sizes="(max-width: 640px) 112px, 200px" />
                </div>
              )}
              <div className="sh-mag-row-text">
                <h3 className="sh-mag-row-title">
                  <Link href={postHref(p.slug, language)} className="sh-mag-stretch">
                    {p.title}
                  </Link>
                </h3>
                <p className="sh-mag-row-excerpt">{p.excerpt}</p>
                <p className="sh-mag-byline">{postByline(p, language)}</p>
              </div>
            </article>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Topics({ topics, language }: { topics: { slug: string; name: string; cover: string | null; position?: string }[]; language: CmsLanguage }) {
  return (
    <section className="sh-mag-shelf sh-mag-topics" aria-labelledby="mag-topics">
      <div className="sh-mag-shelf-head">
        <h2 id="mag-topics" className="sh-mag-shelf-title">
          {BLOG_TEXT[language].topics}
        </h2>
      </div>
      <BlogRail label={BLOG_TEXT[language].topicsLabel} variant="tiles" language={language}>
        {topics.map(t => (
          <li key={t.slug}>
            <Link href={categoryHref(t.slug, language)} className={`sh-mag-tile${t.cover ? '' : ' sh-mag-tile--plain'}`}>
              {t.cover && <CmsImage src={t.cover} position={t.position} alt="" fill sizes="(max-width: 640px) 45vw, 250px" />}
              <span className="sh-mag-tile-name">{t.name}</span>
            </Link>
          </li>
        ))}
      </BlogRail>
    </section>
  )
}

export default async function BlogHome({ language }: { language: CmsLanguage }) {
  const t = BLOG_TEXT[language]
  const [newest, featured, shelves] = await Promise.all([
    fetchBlogList({ language, limit: LATEST_COUNT + 1 }),
    fetchBlogList({ language, featured: true, limit: 1 }),
    fetchCategoryShelves(language, RAIL_COUNT),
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
      return { slug: s.category.slug, name: s.category.name, cover: pick?.coverImageUrl ?? null, position: pick?.coverPosition }
    })
  const showTopics = topics.length >= TILES_MIN
  const topicsAt = Math.min(TILES_AFTER, rows.length)

  return (
    <BlogLanguage language={language} className="sh-mag sh-mag--home">
      <BlogNav active="home" language={language} />
      <div className="sh-container">
        <BlogCrumbs
          items={[
            { name: 'AhoyBoat', path: '/' },
            { name: t.name, path: blogHome(language) },
          ]}
          label={t.crumbs}
        />
        <header className="sh-mag-head">
          <h1 className="sh-mag-h1">{t.name}</h1>
          <p className="sh-mag-desc">{t.description}</p>
        </header>

        {lead ? (
          <div className={`sh-mag-top${latest.length === 0 ? ' sh-mag-top--solo' : ''}`}>
            <Lead post={lead} language={language} />
            {latest.length > 0 && <Latest posts={latest} language={language} />}
          </div>
        ) : (
          <div className="sh-mag-empty">
            <p className="sh-mag-empty-title">{t.emptyHome}</p>
            {language === 'tr' ? (
              <p>
                Yeni yazılar yayınlandıkça burada görünecek. Bu arada <Link href="/tekne-kiralama">teknelere</Link> göz atabilirsin.
              </p>
            ) : (
              <p>
                New articles will appear here. In the meantime, have a look at the <Link href="/tekne-kiralama">boats</Link>.
              </p>
            )}
          </div>
        )}

        {rows.map(({ category, items }, i) => (
          <Fragment key={category.slug}>
            {showTopics && i === topicsAt && <Topics topics={topics} language={language} />}
            <section className="sh-mag-shelf" aria-labelledby={`mag-${category.slug}`}>
              <div className="sh-mag-shelf-head">
                <h2 id={`mag-${category.slug}`} className="sh-mag-shelf-title">
                  <Link href={categoryHref(category.slug, language)}>{category.name}</Link>
                </h2>
                <Link href={categoryHref(category.slug, language)} className="sh-mag-more">
                  {t.seeAll} <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
              <BlogRail label={category.name} language={language}>
                {items.map(p => (
                  <li key={p.slug}>
                    <PostCard post={p} category={false} language={language} />
                  </li>
                ))}
              </BlogRail>
            </section>
          </Fragment>
        ))}
        {showTopics && topicsAt === rows.length && <Topics topics={topics} language={language} />}
      </div>
    </BlogLanguage>
  )
}

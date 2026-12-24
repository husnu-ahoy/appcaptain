import Link from '@/i18n/Link'
import type { CmsLanguage } from '@ahoy/shared'
import type { BlogPostSummary } from '@/lib/blogTypes'
import { formatBlogDate, postHref } from '@/lib/blogFormat'
import CmsImage from '@/components/cms/CmsImage'

/** "Ahoy Boat • 24 Nisan 2026" (author and date; either may be missing). */
export function postByline(post: BlogPostSummary, language: CmsLanguage = 'tr'): string {
  return [post.authorName, formatBlogDate(post.publishedAt, language)].filter(Boolean).join(' • ')
}

/**
 * A post in a grid or a rail: rounded photo, title, two lines of the excerpt, author and
 * date. The whole card is the title's link; the photo is decorative because the title
 * says what the post is. A post without a cover gets a text card (no empty box).
 * `category`: show the category above the title (off in a rail that is one category).
 */
export default function PostCard({
  post,
  heading = 'h3',
  category = true,
  language = 'tr',
}: {
  post: BlogPostSummary
  heading?: 'h2' | 'h3'
  category?: boolean
  language?: CmsLanguage
}) {
  const Heading = heading
  const categoryLabel = category ? post.categoryLabel : ''
  return (
    <article className={`sh-mag-card${post.coverImageUrl ? '' : ' sh-mag-card--text'}`}>
      {post.coverImageUrl && (
        <div className="sh-mag-card-img">
          <CmsImage src={post.coverImageUrl} position={post.coverPosition} alt="" fill sizes="(max-width: 640px) 80vw, (max-width: 1000px) 50vw, 420px" />
        </div>
      )}
      <div className="sh-mag-card-body">
        {categoryLabel && <p className="sh-mag-kicker">{categoryLabel}</p>}
        <Heading className="sh-mag-card-title">
          <Link href={postHref(post.slug, language)} className="sh-mag-stretch">
            {post.title}
          </Link>
        </Heading>
        <p className="sh-mag-card-excerpt">{post.excerpt}</p>
        <p className="sh-mag-byline">{postByline(post, language)}</p>
      </div>
    </article>
  )
}

/** A grid of cards (three across on wide screens). */
export function PostGrid({ posts, heading = 'h3', language = 'tr' }: { posts: BlogPostSummary[]; heading?: 'h2' | 'h3'; language?: CmsLanguage }) {
  return (
    <ul className="sh-mag-grid">
      {posts.map(p => (
        <li key={p.slug}>
          <PostCard post={p} heading={heading} language={language} />
        </li>
      ))}
    </ul>
  )
}

import Image from 'next/image'
import Link from 'next/link'
import type { BlogPostCard } from '@ahoy/shared'
import { canOptimizeImage, categoryName, formatBlogDate, postHref } from '@/lib/blogFormat'

/** "Ahoy Boat • 24 Nisan 2026" (author and date; either may be missing). */
export function postByline(post: BlogPostCard): string {
  return [post.authorName, formatBlogDate(post.publishedAt)].filter(Boolean).join(' • ')
}

/**
 * A post in a grid or a rail: rounded photo, title, two lines of the excerpt, author and
 * date. The whole card is the title's link; the photo is decorative because the title
 * says what the post is. A post without a cover gets a text card (no empty box).
 * `category`: show the category above the title (off in a rail that is one category).
 */
export default function PostCard({ post, heading = 'h3', category = true }: { post: BlogPostCard; heading?: 'h2' | 'h3'; category?: boolean }) {
  const Heading = heading
  const categoryLabel = category ? categoryName(post.category) : ''
  return (
    <article className={`sh-mag-card${post.coverImageUrl ? '' : ' sh-mag-card--text'}`}>
      {post.coverImageUrl && (
        <div className="sh-mag-card-img">
          <Image
            src={post.coverImageUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 80vw, (max-width: 1000px) 50vw, 420px"
            unoptimized={!canOptimizeImage(post.coverImageUrl)}
          />
        </div>
      )}
      <div className="sh-mag-card-body">
        {categoryLabel && <p className="sh-mag-kicker">{categoryLabel}</p>}
        <Heading className="sh-mag-card-title">
          <Link href={postHref(post.slug)} className="sh-mag-stretch">
            {post.title}
          </Link>
        </Heading>
        <p className="sh-mag-card-excerpt">{post.excerpt}</p>
        <p className="sh-mag-byline">{postByline(post)}</p>
      </div>
    </article>
  )
}

/** A grid of cards (three across on wide screens). */
export function PostGrid({ posts, heading = 'h3' }: { posts: BlogPostCard[]; heading?: 'h2' | 'h3' }) {
  return (
    <ul className="sh-mag-grid">
      {posts.map(p => (
        <li key={p.slug}>
          <PostCard post={p} heading={heading} />
        </li>
      ))}
    </ul>
  )
}

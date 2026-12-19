import Image from 'next/image'
import Link from 'next/link'
import type { BlogPostCard } from '@ahoy/shared'
import { canOptimizeImage, categoryName, postHref } from '@/lib/blogFormat'

/**
 * A post in a grid: photo, category, title, three lines of the excerpt, author and
 * reading time. The whole card is the title's link; the photo is decorative because
 * the title says what the post is. A post without a cover gets a text card (no empty box).
 */
export default function PostCard({ post, heading = 'h3' }: { post: BlogPostCard; heading?: 'h2' | 'h3' }) {
  const Heading = heading
  const category = categoryName(post.category)
  return (
    <article className={`sh-mag-card${post.coverImageUrl ? '' : ' sh-mag-card--text'}`}>
      {post.coverImageUrl && (
        <div className="sh-mag-card-img">
          <Image
            src={post.coverImageUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 420px"
            unoptimized={!canOptimizeImage(post.coverImageUrl)}
          />
        </div>
      )}
      <div className="sh-mag-card-body">
        {category && <p className="sh-mag-kicker">{category}</p>}
        <Heading className="sh-mag-card-title">
          <Link href={postHref(post.slug)} className="sh-mag-stretch">
            {post.title}
          </Link>
        </Heading>
        <p className="sh-mag-card-excerpt">{post.excerpt}</p>
        <p className="sh-mag-byline">
          {post.authorName} · {post.readingMinutes} dk okuma
        </p>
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

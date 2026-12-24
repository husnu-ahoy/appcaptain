import Link from '@/i18n/Link'
import type { ReactNode } from 'react'
import { SITE_URL } from '@/lib/siteLinks'
import { isCmsImageUrl, type BlogBlock, type BlogInline } from '@ahoy/shared'
import { BLOG_TEXT, type BlogText } from '@/lib/blogText'
import CmsImage from '@/components/cms/CmsImage'

/**
 * A post's body from blog blocks (parseBlogMarkdown or portableTextToBlog), as plain React
 * elements; nothing in a post is ever inserted as HTML. Photos from Sanity are served at the
 * size the screen needs; a Markdown post may show a photo from any https host, so those are
 * plain lazy <img> elements rather than next/image (which only allows our own hosts).
 */

const SITE_HOSTS = new Set(['ahoyboat.com', 'www.ahoyboat.com', new URL(SITE_URL).hostname])

/** Our own absolute URLs become site paths, so next/link can handle them. */
function sitePath(href: string): string | null {
  if (href.startsWith('/')) return href
  try {
    const url = new URL(href)
    return SITE_HOSTS.has(url.hostname) ? `${url.pathname}${url.search}${url.hash}` : null
  } catch {
    return null
  }
}

function InlineLink({ href, external, t, children }: { href: string; external: boolean; t: BlogText; children: ReactNode }) {
  if (href.startsWith('#') || /^(mailto|tel):/i.test(href)) return <a href={href}>{children}</a>
  const path = external ? null : sitePath(href)
  if (path) return <Link href={path}>{children}</Link>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> {t.newTab}</span>
    </a>
  )
}

function Inline({ nodes, t }: { nodes: BlogInline[]; t: BlogText }) {
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.t) {
          case 'text':
            return n.v
          case 'br':
            return <br key={i} />
          case 'strong':
            return (
              <strong key={i}>
                <Inline nodes={n.c} t={t} />
              </strong>
            )
          case 'em':
            return (
              <em key={i}>
                <Inline nodes={n.c} t={t} />
              </em>
            )
          case 'link':
            return (
              <InlineLink key={i} href={n.href} external={n.external} t={t}>
                <Inline nodes={n.c} t={t} />
              </InlineLink>
            )
        }
      })}
    </>
  )
}

function Block({ block, t }: { block: BlogBlock; t: BlogText }) {
  switch (block.type) {
    case 'heading': {
      const Tag = block.level === 2 ? 'h2' : 'h3'
      return (
        <Tag id={block.id}>
          <Inline nodes={block.inline} t={t} />
        </Tag>
      )
    }
    case 'paragraph':
      return (
        <p>
          <Inline nodes={block.inline} t={t} />
        </p>
      )
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul'
      return (
        <Tag>
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline nodes={item} t={t} />
            </li>
          ))}
        </Tag>
      )
    }
    case 'quote':
      return (
        <figure className="sh-mag-quote">
          <blockquote>
            {block.paragraphs.map((p, i) => (
              <p key={i}>
                <Inline nodes={p} t={t} />
              </p>
            ))}
          </blockquote>
          {block.cite && <figcaption>{block.cite}</figcaption>}
        </figure>
      )
    case 'note':
      return (
        <aside className="sh-mag-note" aria-label={block.title ?? t.note}>
          <p className="sh-mag-note-title">{block.title ?? t.note}</p>
          {block.paragraphs.map((p, i) => (
            <p key={i}>
              <Inline nodes={p} t={t} />
            </p>
          ))}
        </aside>
      )
    case 'image':
      return (
        <figure className="sh-mag-figure">
          {block.width && block.height && isCmsImageUrl(block.src) ? (
            <CmsImage src={block.src} alt={block.alt} width={block.width} height={block.height} sizes="(max-width: 800px) 100vw, 760px" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- any https host; next/image only allows ours
            <img src={block.src} alt={block.alt} loading="lazy" decoding="async" />
          )}
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      )
    case 'hr':
      return <hr />
  }
}

export default function BlogBody({ blocks, t = BLOG_TEXT.tr }: { blocks: BlogBlock[]; t?: BlogText }) {
  return (
    <div className="sh-mag-prose">
      {blocks.map((block, i) => (
        <Block key={i} block={block} t={t} />
      ))}
    </div>
  )
}

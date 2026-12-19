import Link from 'next/link'
import type { ReactNode } from 'react'
import { SITE_URL } from '@/lib/siteLinks'
import type { BlogBlock, BlogInline } from '@ahoy/shared'

/**
 * A post's body from parseBlogMarkdown blocks, as plain React elements; nothing in a
 * post is ever inserted as HTML. Inline photos may come from any https host, so they are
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

function InlineLink({ href, external, children }: { href: string; external: boolean; children: ReactNode }) {
  if (href.startsWith('#') || /^(mailto|tel):/i.test(href)) return <a href={href}>{children}</a>
  const path = external ? null : sitePath(href)
  if (path) return <Link href={path}>{children}</Link>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (yeni sekmede açılır)</span>
    </a>
  )
}

function Inline({ nodes }: { nodes: BlogInline[] }) {
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.t) {
          case 'text':
            return n.v
          case 'strong':
            return (
              <strong key={i}>
                <Inline nodes={n.c} />
              </strong>
            )
          case 'em':
            return (
              <em key={i}>
                <Inline nodes={n.c} />
              </em>
            )
          case 'link':
            return (
              <InlineLink key={i} href={n.href} external={n.external}>
                <Inline nodes={n.c} />
              </InlineLink>
            )
        }
      })}
    </>
  )
}

function Block({ block }: { block: BlogBlock }) {
  switch (block.type) {
    case 'heading': {
      const Tag = block.level === 2 ? 'h2' : 'h3'
      return (
        <Tag id={block.id}>
          <Inline nodes={block.inline} />
        </Tag>
      )
    }
    case 'paragraph':
      return (
        <p>
          <Inline nodes={block.inline} />
        </p>
      )
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul'
      return (
        <Tag>
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline nodes={item} />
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
                <Inline nodes={p} />
              </p>
            ))}
          </blockquote>
          {block.cite && <figcaption>{block.cite}</figcaption>}
        </figure>
      )
    case 'note':
      return (
        <aside className="sh-mag-note" aria-label={block.title ?? 'Not'}>
          <p className="sh-mag-note-title">{block.title ?? 'Not'}</p>
          {block.paragraphs.map((p, i) => (
            <p key={i}>
              <Inline nodes={p} />
            </p>
          ))}
        </aside>
      )
    case 'image':
      return (
        <figure className="sh-mag-figure">
          {/* eslint-disable-next-line @next/next/no-img-element -- any https host; next/image only allows ours */}
          <img src={block.src} alt={block.alt} loading="lazy" decoding="async" />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      )
    case 'hr':
      return <hr />
  }
}

export default function BlogBody({ blocks }: { blocks: BlogBlock[] }) {
  return (
    <div className="sh-mag-prose">
      {blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </div>
  )
}

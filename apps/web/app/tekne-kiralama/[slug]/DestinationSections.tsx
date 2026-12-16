import Link from 'next/link'
import type { DestinationCard, DestinationPageData } from '@/lib/destinations'

function LinkList({ title, items }: { title: string; items: DestinationCard[] }) {
  return (
    <nav className="sh-dst-nav" aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {items.map(d => (
          <li key={d.slug}>
            <Link href={`/tekne-kiralama/${d.slug}`}>
              <b>{d.name}</b>
              {d.subtitle && <small>{d.subtitle}</small>}
            </Link>
            <span>{d.boatCount > 0 ? `${d.boatCount} tekne` : 'Yakında'}</span>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * Under a destination's results: its longer text and links to the places in it
 * and around it (internal links between destination pages).
 */
export default function DestinationSections({ page }: { page: DestinationPageData }) {
  const { name, body } = page.texts
  const paragraphs = (body ?? '')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
  const hasLinks = page.children.length > 0 || page.nearby.length > 0
  if (paragraphs.length === 0 && !hasLinks) return null
  return (
    <section className="sh-dst" aria-label={`${name} hakkında`}>
      <div className={`sh-container sh-dst-grid${paragraphs.length === 0 ? ' sh-dst-grid--links' : ''}`}>
        {paragraphs.length > 0 && (
          <article className="sh-dst-body">
            <h2 className="sh-h2">{name} hakkında</h2>
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </article>
        )}
        {hasLinks && (
          <div className="sh-dst-links">
            {page.children.length > 0 && <LinkList title={`${name} bölgesinde`} items={page.children} />}
            {page.nearby.length > 0 && <LinkList title="Yakındaki destinasyonlar" items={page.nearby} />}
          </div>
        )}
      </div>
    </section>
  )
}

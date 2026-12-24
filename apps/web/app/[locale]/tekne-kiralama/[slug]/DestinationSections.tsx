import { useLocale, useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { placeName } from '@/i18n/text'
import { parseDestinationBody, type DestinationBodyBlock } from '@ahoy/shared'
import type { DestinationCard, DestinationPageData } from '@/lib/destinations'

export function LinkList({ title, items }: { title: string; items: DestinationCard[] }) {
  const t = useTranslations('rental.place')
  const boatT = useTranslations('boat')
  const locale = useLocale()
  return (
    <nav className="sh-dst-nav" aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {items.map(d => (
          <li key={d.slug}>
            <Link href={`/tekne-kiralama/${d.slug}`}>
              <b>{placeName(d.name, locale)}</b>
              {d.subtitle && <small>{placeName(d.subtitle, locale)}</small>}
            </Link>
            <span>{d.boatCount > 0 ? boatT('boats', { count: d.boatCount }) : t('soon')}</span>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Block({ block, lang }: { block: DestinationBodyBlock; lang?: string }) {
  switch (block.type) {
    case 'h2':
      return <h2 lang={lang}>{block.text}</h2>
    case 'h3':
      return <h3 lang={lang}>{block.text}</h3>
    case 'ul':
      return (
        <ul lang={lang}>
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )
    default:
      return <p lang={lang}>{block.text}</p>
  }
}

/** Where the fold ("Devamını oku") starts: right after the second paragraph. */
function foldIndex(blocks: DestinationBodyBlock[]): number {
  let paragraphs = 0
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i]!.type === 'p' && ++paragraphs === 2) return i + 1
  }
  return blocks.length
}

/**
 * Under a destination's results: its introduction, its long text (headings, lists and paragraphs
 * from the admin's text), its questions and answers, and links to the places
 * in it and around it (internal links between destination pages).
 *
 * Folded text and answers sit in <details>, so they are in the HTML (for
 * search engines and the FAQPage markup) even while closed, and open without
 * JavaScript.
 */
export default function DestinationSections({ page }: { page: DestinationPageData }) {
  const t = useTranslations('rental.place')
  const locale = useLocale()
  const { intro, body } = page.texts
  const place = placeName(page.texts.name, locale)
  // Admin'in yazdığı metin çevrilmez; öteki dilin sayfasında Türkçe olduğu belirtilir.
  const own = locale === 'tr' ? undefined : 'tr'
  const faq = page.texts.faq ?? []
  const blocks = parseDestinationBody(body)
  const fold = foldIndex(blocks)
  const hasText = !!intro || blocks.length > 0 || faq.length > 0
  const hasLinks = page.children.length > 0 || page.nearby.length > 0
  if (!hasText && !hasLinks) return null
  return (
    <section className="sh-dst" aria-label={t('about', { place })}>
      <div className={`sh-container sh-dst-grid${hasText ? '' : ' sh-dst-grid--links'}`}>
        {hasText && (
          <article className="sh-dst-body">
            {/* Older texts have no headings of their own. */}
            {(intro || (blocks.length > 0 && !blocks.some(b => b.type === 'h2'))) && <h2>{t('about', { place })}</h2>}
            {intro && <p lang={own}>{intro}</p>}
            {blocks.slice(0, fold).map((b, i) => (
              <Block key={i} block={b} lang={own} />
            ))}
            {fold < blocks.length && (
              <details className="sh-dst-more">
                <summary>{t('readMore')}</summary>
                {blocks.slice(fold).map((b, i) => (
                  <Block key={i} block={b} lang={own} />
                ))}
              </details>
            )}
            {faq.length > 0 && (
              <div className="sh-faq">
                <h2>{t('faq')}</h2>
                {faq.map((f, i) => (
                  <details key={i} lang={own}>
                    <summary>{f.q}</summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            )}
          </article>
        )}
        {hasLinks && (
          <div className="sh-dst-links">
            {page.children.length > 0 && <LinkList title={t('inside', { place })} items={page.children} />}
            {page.nearby.length > 0 && <LinkList title={t('nearby')} items={page.nearby} />}
          </div>
        )}
      </div>
    </section>
  )
}

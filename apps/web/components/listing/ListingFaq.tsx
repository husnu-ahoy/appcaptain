import { useTranslations } from 'next-intl'
import type { FaqItem } from '@/lib/listingFaq'

/**
 * Listing questions in two columns of grey cards with +/−. Answers sit in <details>, so
 * they are in the HTML (for search engines and the FAQPage markup) and open without
 * JavaScript. `onAsk` adds the "ask the captain" line under the questions.
 */
export default function ListingFaq({ items, onAsk }: { items: FaqItem[]; onAsk?: () => void }) {
  const t = useTranslations('listing')
  if (items.length === 0) return null
  const half = Math.ceil(items.length / 2)
  const columns = [items.slice(0, half), items.slice(half)]
  return (
    <section className="sh-ld-sec sh-ld-wide sh-ld-faq" aria-labelledby="ld-faq-title">
      <h2 className="sh-ld-h2" id="ld-faq-title">
        {t('faqTitle')}
      </h2>
      <div className="sh-ld-faq-grid">
        {columns.map((col, c) => (
          <div key={c} className="sh-ld-faq-col">
            {col.map(item => (
              <details key={item.q} className="sh-ld-faq-item">
                <summary>
                  <span>{item.q}</span>
                  <i aria-hidden="true" />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        ))}
      </div>
      {onAsk && (
        <p className="sh-ld-faq-more">
          <span>{t('faqMore')}</span>
          <button type="button" className="sh-ld-outline" onClick={onAsk}>
            {t('host.message')}
          </button>
        </p>
      )}
    </section>
  )
}

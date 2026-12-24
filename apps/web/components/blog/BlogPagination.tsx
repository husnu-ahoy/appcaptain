import Link from '@/i18n/Link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { BLOG_TEXT, type BlogText } from '@/lib/blogText'

/** Previous / next page links; `hrefFor(n)` builds the address of page n (page 1 has no ?sayfa=). */
export default function BlogPagination({ page, pages, hrefFor, t = BLOG_TEXT.tr }: { page: number; pages: number; hrefFor: (n: number) => string; t?: BlogText }) {
  if (pages <= 1) return null
  return (
    <nav className="sh-mag-pages" aria-label={t.pages}>
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className="sh-mag-pages-prev">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" /> {t.previous}
        </Link>
      ) : (
        <span />
      )}
      <span className="sh-mag-pages-now">
        {t.pageOf(page, pages)}
      </span>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} rel="next" className="sh-mag-pages-next">
          {t.next} <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}

/** ?sayfa=N as a page number: 1 for anything missing or odd. */
export function readPage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value
  const n = Number(raw)
  return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : 1
}

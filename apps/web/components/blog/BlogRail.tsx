'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { CmsLanguage } from '@ahoy/shared'
import { BLOG_TEXT } from '@/lib/blogText'

/**
 * A sideways row of cards on the blog home (three across on wide screens), with round
 * arrow buttons over the photos. The cards are rendered on the server and passed in as
 * `<li>` children; this only scrolls them. An arrow shows only when there is more to see
 * that way; phones swipe instead (the arrows are hidden there by CSS).
 */
export default function BlogRail({ label, variant = 'cards', language = 'tr', children }: { label: string; variant?: 'cards' | 'tiles'; language?: CmsLanguage; children: ReactNode }) {
  const t = BLOG_TEXT[language]
  const ref = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const resize = new ResizeObserver(update)
    resize.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      resize.disconnect()
    }
  }, [])

  // One press moves by the number of cards that fit (three on desktop).
  const scroll = (dir: 1 | -1) => {
    const el = ref.current
    const first = el?.firstElementChild as HTMLElement | null
    if (!el || !first) return
    const step = first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)
    const perView = Math.max(1, Math.floor((el.clientWidth + 8) / step))
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * step * perView, behavior: smooth ? 'smooth' : 'auto' })
  }

  return (
    <div className={`sh-mag-railwrap sh-mag-railwrap--${variant}`}>
      <ul className="sh-mag-rail" ref={ref} aria-label={label}>
        {children}
      </ul>
      {!edges.start && (
        <button type="button" className="sh-mag-railbtn sh-mag-railbtn--prev" onClick={() => scroll(-1)} aria-label={t.scrollBack}>
          <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
      {!edges.end && (
        <button type="button" className="sh-mag-railbtn sh-mag-railbtn--next" onClick={() => scroll(1)} aria-label={t.scrollOn}>
          <ChevronRight size={22} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

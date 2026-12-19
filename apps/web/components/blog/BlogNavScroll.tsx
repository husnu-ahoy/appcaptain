'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/** The category bar's sideways scroller: on narrow screens the active category is scrolled into view. */
export default function BlogNavScroll({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    const active = el?.querySelector<HTMLElement>('.is-active')
    if (!el || !active || el.scrollWidth <= el.clientWidth) return
    // Only the bar moves; scrollIntoView could also scroll the page.
    el.scrollLeft = Math.max(0, active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2)
  }, [])

  return (
    <div ref={ref} className="sh-mag-nav-scroll">
      {children}
    </div>
  )
}

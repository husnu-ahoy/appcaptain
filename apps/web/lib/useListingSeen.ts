'use client'

import { useEffect, type RefObject } from 'react'
import type { ListingSurface } from '@ahoy/shared'
import { countListing } from './listingStats'

/** Kartın yarısı bir saniye ekranda kalırsa ilan "görüldü" sayılır. `id` null ise sayılmaz (örnek ilan). */
export function useListingSeen(ref: RefObject<HTMLElement | null>, id: string | null, surface: ListingSurface) {
  useEffect(() => {
    const el = ref.current
    if (!el || !id) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer)
        if (!entry?.isIntersecting) return
        timer = setTimeout(() => {
          countListing(id, 'impression', surface)
          observer.disconnect()
        }, 1000)
      },
      { threshold: 0.5 },
    )
    observer.observe(el)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [ref, id, surface])
}

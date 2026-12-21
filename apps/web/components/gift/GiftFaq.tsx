'use client'

import { useState } from 'react'
import { ChevronRight } from 'lucide-react'

/** Sorular: tek satır + sağda ok; açılınca ok aşağı döner, cevap altta açılır. */
export default function GiftFaq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <ul className="sh-gc-faq-list">
      {items.map((it, i) => {
        const on = open === i
        return (
          <li key={it.q} className={on ? 'is-open' : undefined}>
            <button type="button" aria-expanded={on} aria-controls={`gc-faq-${i}`} onClick={() => setOpen(on ? null : i)}>
              <span>{it.q}</span>
              <ChevronRight size={22} strokeWidth={2} aria-hidden="true" />
            </button>
            <div id={`gc-faq-${i}`} hidden={!on}>
              <p>{it.a}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

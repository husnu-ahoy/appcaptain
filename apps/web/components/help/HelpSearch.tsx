'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ChevronRight, Search } from 'lucide-react'
import { helpHref, searchHelp } from '@/lib/help'

const MAX = 6

/** Yardım araması: yazdıkça makaleler; Enter ilk sonucu açar. */
export default function HelpSearch() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const typed = q.trim().length > 1
  const results = typed ? searchHelp(q).slice(0, MAX) : []
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (results[0]) router.push(helpHref(results[0].slug))
  }
  return (
    <div className="sh-hp-search">
      <form role="search" onSubmit={submit}>
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Ödeme, iptal, takvim…"
          aria-label="Yardım makalelerinde ara"
          autoComplete="off"
        />
        <button type="submit" aria-label="Ara">
          <Search size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </form>
      {typed && (
        <div className="sh-hp-results">
          <p className="sh-hp-sr" role="status">
            {results.length > 0 ? `${results.length} sonuç` : 'Sonuç yok'}
          </p>
          {results.length > 0 ? (
            <ul>
              {results.map(a => (
                <li key={a.slug}>
                  <Link href={helpHref(a.slug)}>
                    <span>
                      <b>{a.title}</b>
                      <small>{a.audience === 'kaptan' ? 'Kaptan' : 'Misafir'} · {a.topic}</small>
                    </span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sh-hp-none">
              Bununla ilgili bir makale yok. <Link href="/iletisim">Bize yaz</Link>, birlikte bakalım.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

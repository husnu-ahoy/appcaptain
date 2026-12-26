'use client'

import { useState, type ReactNode } from 'react'
import Image from 'next/image'
import { SpeechArt, type TermsArt } from '@/components/listing/TermsArt'
import { CaptainHatArt, CompassArt, LifeRingArt, PropellerArt, SnorkelArt, YachtArt } from './ForumArt'

export type BoardCategory = { id: string; title: string; description: string }
export type BoardThread = {
  id: string
  categoryId: string
  categoryLabel: string
  title: string
  excerpt: string
  isPinned: boolean
  author: { name: string; location: string }
}

const initials = (name: string) =>
  name
    .replace(/\./g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toLocaleUpperCase('tr'))
    .join('')

const ART: Record<string, TermsArt> = {
  kiralama: YachtArt,
  rotalar: CompassArt,
  deneyimler: SnorkelArt,
  kaptan: CaptainHatArt,
  bakim: PropellerArt,
  genel: SpeechArt,
}

/** Sabit konuların kapak fotoğrafı: konunun geçtiği yerden, kişi göstermeyen kareler. */
const COVERS: Record<string, { src: string; alt: string }> = {
  th2: { src: '/pages/hakkimizda/kaptanlar.webp', alt: "Bodrum'un ve limanının havadan görünümü" },
  th5: { src: '/rotalar/bodrum-gokova-mavi-tur-1.webp', alt: 'Gün batımında limanda bağlı bir gulet' },
}

function Author({ thread }: { thread: BoardThread }) {
  return (
    <p className="sh-fm-by">
      <span className="sh-fm-initials" aria-hidden="true">
        {initials(thread.author.name)}
      </span>
      <span>
        <b>{thread.author.name}</b>
        <small>{thread.author.location}</small>
      </span>
    </p>
  )
}

/** Forum: renkli çizimli kategori şeridi (süzgeç), fotoğraflı sabit konular, altında yorum düzeninde öteki konular. */
export default function ForumBoard({ categories, threads, guide }: { categories: BoardCategory[]; threads: BoardThread[]; guide: ReactNode }) {
  const [active, setActive] = useState<string | null>(null)
  const shown = active ? threads.filter(t => t.categoryId === active) : threads
  const pinned = shown.filter(t => t.isPinned && COVERS[t.id])
  const rest = shown.filter(t => !pinned.includes(t))
  const current = categories.find(c => c.id === active)

  return (
    <>
      <nav className="sh-fm-cats" aria-label="Kategoriler">
        {[{ id: null, title: 'Tüm konular' }, ...categories].map(c => {
          const Art = (c.id && ART[c.id]) || LifeRingArt
          return (
            <button key={c.id ?? 'all'} type="button" aria-pressed={active === c.id} onClick={() => setActive(c.id)}>
              <Art size={52} />
              <span>{c.title}</span>
            </button>
          )
        })}
      </nav>

      <section className="sh-fm-topics" aria-labelledby="fm-list">
        <h2 id="fm-list">{current?.title ?? 'Tüm konular'}</h2>
        {current && <p className="sh-fm-desc">{current.description}</p>}
        {shown.length === 0 && <p className="sh-fm-desc">Bu kategoride henüz konu yok.</p>}

        {pinned.length > 0 && (
          <ul className="sh-fm-pinned">
            {pinned.map(t => (
              <li key={t.id}>
                <div className="sh-fm-cover">
                  <Image {...COVERS[t.id]!} fill sizes="(max-width: 860px) 100vw, 610px" />
                  <em>Sabit</em>
                </div>
                <Author thread={t} />
                <h3>{t.title}</h3>
                <p className="sh-fm-excerpt">{t.excerpt}</p>
              </li>
            ))}
          </ul>
        )}

        {(rest.length > 0 || !active) && (
          <ul className="sh-fm-list">
            {rest.map(t => (
              <li key={t.id}>
                <Author thread={t} />
                <h3>{t.title}</h3>
                <p className="sh-fm-excerpt">{t.excerpt}</p>
              </li>
            ))}
            {!active && <li className="sh-fm-guide">{guide}</li>}
          </ul>
        )}
      </section>
    </>
  )
}

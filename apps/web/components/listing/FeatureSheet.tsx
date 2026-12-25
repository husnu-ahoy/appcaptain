'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, X } from 'lucide-react'
import { fold } from '@/lib/fold'
import type { FeatureIcon } from './featureIcons'

export interface SheetItem {
  key: string
  icon: FeatureIcon
  label: string
  /** Satırın sağındaki değer. */
  value?: string
  note?: string | null
  /** Teknede olmayan: üstü çizili. */
  off?: boolean
}
export interface SheetGroup {
  title?: string
  items: SheetItem[]
}

/** "Tümünü göster" penceresi: üstte arama, altta gruplar. Grup adı aranınca ("mutfak") o grubun hepsi gelir. */
export default function FeatureSheet({ title, placeholder, groups, onClose }: { title: string; placeholder: string; groups: SheetGroup[]; onClose: () => void }) {
  const t = useTranslations('listing.sheet')
  const common = useTranslations('common')
  const box = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const search = (text: string) => {
    // Liste kısalınca pencere küçülüp zıplamasın: ilk aramada boyu sabitlenir.
    if (box.current && !box.current.style.height) box.current.style.height = `${box.current.offsetHeight}px`
    body.current?.scrollTo({ top: 0 })
    setQuery(text)
  }
  const words = fold(query).split(/\s+/).filter(Boolean)
  const has = (text: string) => words.every(w => fold(text).includes(w))
  const found = groups
    .map(g => ({ ...g, items: g.items.filter(i => has(`${g.title ?? ''} ${i.label} ${i.value ?? ''} ${i.note ?? ''}`)) }))
    .filter(g => g.items.length > 0)

  return createPortal(
    <div className="sh-modal-overlay" onClick={onClose}>
      <div ref={box} className="sh-modal sh-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="sh-modal-head">
          <button type="button" className="sh-icon-btn" onClick={onClose} aria-label={common('close')}>
            <X size={18} />
          </button>
          <h2>{title}</h2>
          <span />
        </div>
        <div className="sh-sheet-find">
          <label className="sh-sheet-search">
            <Search size={20} strokeWidth={2} aria-hidden="true" />
            <input type="search" value={query} onChange={e => search(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoComplete="off" enterKeyHint="search" />
            {query && (
              <button type="button" onClick={() => search('')} aria-label={t('clear')}>
                <X size={16} strokeWidth={2.4} />
              </button>
            )}
          </label>
        </div>
        <div ref={body} className="sh-modal-body">
          {found.map((g, n) => (
            <section key={g.title ?? n} className="sh-sheet-group">
              {g.title && <h3>{g.title}</h3>}
              <ul className="sh-sheet-list">
                {g.items.map(({ key, icon: Icon, label, value, note, off }) => (
                  <li key={key} className={off ? 'is-off' : undefined}>
                    {off ? (
                      <span className="sh-ico-off">
                        <Icon size={26} strokeWidth={1.5} />
                      </span>
                    ) : (
                      <Icon size={26} strokeWidth={1.5} />
                    )}
                    <span>
                      {off ? <s>{label}</s> : label}
                      {note && <small>{note}</small>}
                    </span>
                    {value && <b className="sh-sheet-val">{value}</b>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="sh-sheet-none" role="status">
            {found.length === 0 ? t('none', { query: query.trim() }) : ''}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}

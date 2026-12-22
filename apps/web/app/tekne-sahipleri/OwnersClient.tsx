'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { RotateCcw, Search, X } from 'lucide-react'
import { Yacht } from '@/components/icons/ahoyIcons'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { COUNTRIES, OWNERS } from './data'
import OwnerCard from './OwnerCard'

/** Tekne sahipleri: tekne kiralama sayfasının düzeni (arama çubuğu, ortalı başlık, kart ızgarası). */
export default function OwnersClient() {
  const [country, setCountry] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  // yalnızca kaydı olan ülkeler
  const countries = useMemo(() => COUNTRIES.filter(c => OWNERS.some(o => o.countryId === c.id)), [])
  const q = query.trim().toLocaleLowerCase('tr')
  const owners = useMemo(
    () =>
      OWNERS.filter(
        o =>
          (!country || o.countryId === country) &&
          (!q || [o.name, o.city, ...o.routes.flatMap(r => [r.from, r.to])].some(t => t.toLocaleLowerCase('tr').includes(q))),
      ),
    [country, q],
  )
  const reset = () => {
    setCountry(null)
    setQuery('')
  }

  return (
    <div className="sh-home sh-rl-page sh-rl-page--market sh-ow">
      <div className="sh-container">
        <header className="sh-mk-head">
          <div className="sh-mk-search sh-ow-search" role="search">
            <Search size={18} strokeWidth={2} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="İsim, şehir ya da rota ara"
              aria-label="Tekne sahibi ara"
              autoComplete="off"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Aramayı temizle">
                <X size={16} strokeWidth={2.4} />
              </button>
            )}
          </div>
          <h1 className="sh-ow-title">Tekne Sahibi Profilleri</h1>
          <p className="sh-mk-count" aria-live="polite">
            {owners.length > 0 ? (
              <>
                <b>{owners.length} örnek profil</b> mevcut.
              </>
            ) : (
              'Sonuç yok'
            )}
          </p>
          <div className="sh-ow-chips" role="group" aria-label="Ülkeye göre süz">
            {[{ id: null, label: 'Tümü' }, ...countries].map(c => (
              <button key={c.id ?? 'all'} type="button" className="sh-chip" aria-pressed={country === c.id} onClick={() => setCountry(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        </header>

        {owners.length > 0 ? (
          <div className="sh-bgrid sh-ow-list">
            {owners.map(o => (
              <OwnerCard key={o.id} owner={o} />
            ))}
          </div>
        ) : (
          <div className="sh-empty">
            <DolphinMascot mood="sad" className="sh-empty-mascot" />
            <h3>Aramana uygun tekne sahibi bulunamadı</h3>
            <p>Farklı bir ülke seçmeyi ya da aramayı temizlemeyi dene.</p>
            <button type="button" className="sh-btn sh-btn--navy" onClick={reset}>
              <RotateCcw size={16} aria-hidden="true" /> Filtreleri temizle
            </button>
          </div>
        )}

        <aside className="sh-deal sh-ow-cta" aria-label="Tekne sahipleri için">
          <span className="sh-ow-cta-ico" aria-hidden="true">
            <Yacht size={34} />
          </span>
          <div className="sh-deal-text">
            <p className="sh-deal-title">Senin de teknen mi var?</p>
            <p className="sh-deal-sub">AhoyBoat ekosistemine katıl; teknelerini listele, rezervasyon taleplerini tek panelden yönet.</p>
          </div>
          <Link href="/tekne-sahipleri" className="sh-btn sh-btn--white">
            Tekneni ekle
          </Link>
        </aside>
      </div>
    </div>
  )
}

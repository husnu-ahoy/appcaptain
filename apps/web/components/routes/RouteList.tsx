'use client'

import { useMemo, useState } from 'react'
import { ChevronDown, RotateCcw } from 'lucide-react'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { SEA_ROUTES, type SeaRoute } from '@/lib/routes'
import RouteCard from './RouteCard'

const REGIONS = [...new Set(SEA_ROUTES.map(r => r.region))]
const TAGS = [...new Set(SEA_ROUTES.flatMap(r => r.tags))]
const DURATIONS: { id: string; label: string; test: (r: SeaRoute) => boolean }[] = [
  { id: 'gun', label: 'Günübirlik', test: r => r.days <= 1 },
  { id: 'kisa', label: '2–4 gün', test: r => r.days > 1 && r.days <= 4 },
  { id: 'hafta', label: '1 hafta', test: r => r.days > 4 },
]
const SORTS = [
  { id: '', label: 'Önerilen' },
  { id: 'kisa', label: 'Kısadan uzuna' },
  { id: 'uzun', label: 'Uzundan kısaya' },
]

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <label className="sh-rt-pick">
      <span>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <ChevronDown size={18} strokeWidth={2} aria-hidden="true" />
    </label>
  )
}

const all = (items: readonly string[]) => [{ id: '', label: 'Hepsi' }, ...items.map(i => ({ id: i, label: i }))]

export default function RouteList() {
  const [region, setRegion] = useState('')
  const [duration, setDuration] = useState('')
  const [tag, setTag] = useState('')
  const [sort, setSort] = useState('')
  const routes = useMemo(() => {
    const d = DURATIONS.find(x => x.id === duration)
    const list = SEA_ROUTES.filter(r => (!region || r.region === region) && (!d || d.test(r)) && (!tag || r.tags.some(t => t === tag)))
    if (!sort) return list
    const dir = sort === 'kisa' ? 1 : -1
    return [...list].sort((a, b) => dir * (a.days - b.days || a.miles - b.miles))
  }, [region, duration, tag, sort])
  const reset = () => {
    setRegion('')
    setDuration('')
    setTag('')
  }
  return (
    <>
      <div className="sh-rt-bar" role="group" aria-label="Rotaları süz">
        <Pick label="Bölge" value={region} onChange={setRegion} options={all(REGIONS)} />
        <Pick label="Süre" value={duration} onChange={setDuration} options={[{ id: '', label: 'Hepsi' }, ...DURATIONS]} />
        <Pick label="İlgi alanı" value={tag} onChange={setTag} options={all(TAGS)} />
        <Pick label="Sırala" value={sort} onChange={setSort} options={SORTS} />
      </div>
      <p className="sh-rt-count" aria-live="polite">{routes.length > 0 ? `${routes.length} rota` : 'Sonuç yok'}</p>
      {routes.length > 0 ? (
        <div className="sh-rt-list">
          {routes.map((r, i) => <RouteCard key={r.slug} route={r} priority={i === 0} />)}
        </div>
      ) : (
        <div className="sh-empty">
          <DolphinMascot mood="search" className="sh-empty-mascot" />
          <h3>Bu seçimlere uyan bir rota yok</h3>
          <p>Başka bir bölge ya da süre dene.</p>
          <button type="button" className="sh-btn sh-btn--navy" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> Filtreleri temizle</button>
        </div>
      )}
    </>
  )
}

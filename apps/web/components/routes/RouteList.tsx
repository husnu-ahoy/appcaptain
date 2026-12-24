'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import { ChevronDown, RotateCcw } from 'lucide-react'
import DolphinMascot from '@/components/sh/DolphinMascot'
import type { SeaRoute } from '@/lib/routes'
import RouteCard from './RouteCard'

const durations = (t: Translate<'routes'>): { id: string; label: string; test: (r: SeaRoute) => boolean }[] => [
  { id: 'gun', label: t('durations.dayTrip.label'), test: r => r.days <= 1 },
  { id: 'kisa', label: t('durations.n24Days.label'), test: r => r.days > 1 && r.days <= 4 },
  { id: 'hafta', label: t('durations.n1Week.label'), test: r => r.days > 4 },
]
const sorts = (t: Translate<'routes'>) => [
  { id: '', label: t('sorts.recommended.label') },
  { id: 'kisa', label: t('sorts.shortestFirst.label') },
  { id: 'uzun', label: t('sorts.longestFirst.label') },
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

export default function RouteList({ routes: list }: { routes: SeaRoute[] }) {
  const t = useTranslations('routes')
  const all = (items: Set<string>) => [{ id: '', label: t('all') }, ...[...items].map(i => ({ id: i, label: i }))]
  const [region, setRegion] = useState('')
  const [duration, setDuration] = useState('')
  const [tag, setTag] = useState('')
  const [sort, setSort] = useState('')
  const routes = useMemo(() => {
    const d = durations(t).find(x => x.id === duration)
    const found = list.filter(r => (!region || r.region === region) && (!d || d.test(r)) && (!tag || r.tags.some(x => x === tag)))
    if (!sort) return found
    const dir = sort === 'kisa' ? 1 : -1
    return [...found].sort((a, b) => dir * (a.days - b.days || a.miles - b.miles))
  }, [list, region, duration, tag, sort, t])
  const reset = () => {
    setRegion('')
    setDuration('')
    setTag('')
  }
  return (
    <>
      <div className="sh-rt-bar" role="group" aria-label={t('filterRoutes')}>
        <Pick label={t('area')} value={region} onChange={setRegion} options={all(new Set(list.map(r => r.region)))} />
        <Pick label={t('duration')} value={duration} onChange={setDuration} options={[{ id: '', label: t('all') }, ...durations(t)]} />
        <Pick label={t('interest')} value={tag} onChange={setTag} options={all(new Set(list.flatMap(r => r.tags)))} />
        <Pick label={t('sort')} value={sort} onChange={setSort} options={sorts(t)} />
      </div>
      <p className="sh-rt-count" aria-live="polite">{routes.length > 0 ? t('otherRoutes2', { count: routes.length }) : t('noResults')}</p>
      {routes.length > 0 ? (
        <div className="sh-rt-list">
          {routes.map((r, i) => <RouteCard key={r.slug} route={r} priority={i === 0} />)}
        </div>
      ) : (
        <div className="sh-empty">
          <DolphinMascot mood="search" className="sh-empty-mascot" />
          <h3>{t('noRouteMatchesThese')}</h3>
          <p>{t('tryAnotherAreaDuration')}</p>
          <button type="button" className="sh-btn sh-btn--navy" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> {t('clearFilters')}</button>
        </div>
      )}
    </>
  )
}

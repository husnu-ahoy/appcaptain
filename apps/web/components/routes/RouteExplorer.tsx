'use client'

import { Fragment, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { SeaRoute } from '@/lib/routes'
import RouteMap from './RouteMap'

/** Harita ve durak çizgisi: birinde seçilen durak ötekinde de öne çıkar. Durakların arasında deniz mili yazar. */
export default function RouteExplorer({ route }: { route: SeaRoute }) {
  const t = useTranslations('routes')
  const [picked, setPicked] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const map = { route, active: hover ?? picked, onSelect: setPicked }
  const leg = (i: number) => route.legs[i] !== undefined && <span className="sh-rt-leg">{t('leg', { miles: route.legs[i]! })}</span>
  return (
    <div className="sh-rt-explore">
      <div className="sh-rt-mapbox">
        <RouteMap {...map} size="wide" className="is-desktop" />
        <RouteMap {...map} size="small" className="is-phone" />
        <p className="sh-rt-note">{t('lineDistancesApproximateNot')}</p>
      </div>
      <ol className="sh-rt-line sh-rt-line--full">
        {route.stops.map((s, i) => (
          <Fragment key={s.name}>
            {s.day && s.day !== route.stops[i - 1]?.day && <li className="sh-rt-day"><span>{t('day', { day: s.day })}</span></li>}
            <li className={(hover ?? picked) === i ? 'is-on' : undefined}>
              <button type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <b>{s.name}</b>
                <span>{s.text}</span>
              </button>
              {leg(i)}
            </li>
          </Fragment>
        ))}
        {route.loop && (
          <>
            {route.days > 1 && <li className="sh-rt-day"><span>{t('day2', { days: route.days })}</span></li>}
            <li className="is-end"><b>{route.stops[0]!.name}</b> <span>{t('backWhereStarted')}</span></li>
          </>
        )}
      </ol>
    </div>
  )
}

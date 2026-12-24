'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Anchor, Compass, Hourglass } from '@/components/icons/ahoyIcons'
import { routeHref, routePhoto, type SeaRoute } from '@/lib/routes'
import RouteMap from './RouteMap'

const ROWS = 6

/** Rota kartı: fotoğraflar, kısa bilgi ve durak çizgisi, sağda rotanın haritası. */
export default function RouteCard({ route, priority = false }: { route: SeaRoute; priority?: boolean }) {
  const t = useTranslations('routes')
  const [n, setN] = useState<1 | 2>(1)
  const flip = () => setN(v => (v === 1 ? 2 : 1))
  const shown = route.stops.length > ROWS ? ROWS - 1 : ROWS
  const more = route.stops.length - shown
  return (
    <article className="sh-rt-card">
      <div className="sh-rt-photos">
        <Image key={n} src={routePhoto(route.slug, n)} alt={route.photos[n - 1]!.alt} fill sizes="(max-width: 860px) 100vw, 400px" priority={priority} />
        <span className="sh-rt-badge">{route.duration}</span>
        <button type="button" className="is-prev" onClick={flip} aria-label={t('previousPhoto')}><ChevronLeft size={18} strokeWidth={2.4} aria-hidden="true" /></button>
        <button type="button" className="is-next" onClick={flip} aria-label={t('nextPhoto')}><ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" /></button>
      </div>
      <div className="sh-rt-info">
        <h2><Link href={routeHref(route.slug)}>{route.title}</Link></h2>
        <p className="sh-rt-sum">{route.summary}</p>
        <ul className="sh-rt-facts">
          <li><Hourglass size={24} /> {route.duration}</li>
          <li><Compass size={24} /> {t('nauticalMiles', { miles: route.miles })}</li>
          <li><Anchor size={24} /> {t('otherStops', { count: route.stops.length })}</li>
        </ul>
        <ol className="sh-rt-line">
          {route.stops.slice(0, shown).map(s => <li key={s.name}>{s.name}</li>)}
          {more > 0 && <li className="is-more">{t('otherMoreStops', { more })}</li>}
        </ol>
      </div>
      <div className="sh-rt-side">
        <RouteMap route={route} size="small" />
        <Link href={routeHref(route.slug)} className="sh-btn sh-btn--navy" aria-label={t('viewRoute2', { title: route.title })}>{t('viewRoute')}</Link>
      </div>
    </article>
  )
}

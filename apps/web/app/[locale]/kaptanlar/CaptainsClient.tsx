'use client'

import { useLocale } from 'next-intl'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { useMemo, useState } from 'react'
import { Star } from 'lucide-react'

import type { Captain, CaptainRegion } from './data'
import { displayName, fmtRating, photo } from './format'

const REGIONS = ['all', 'aegean', 'mediterranean'] as const
type Sort = 'rating' | 'reviews' | 'experience'

const sorts = (t: Translate<'captains'>): { value: Sort; label: string }[] => [
  { value: 'rating', label: t('sorts.highestRated.label') },
  { value: 'reviews', label: t('sorts.mostReviewed.label') },
  { value: 'experience', label: t('sorts.mostExperienced.label') },
]

/** Kaptan listesi: bölge sekmeleri + sıralama; kutu yok, satırlar ince çizgiyle ayrılır. */
export default function CaptainsClient({ captains }: { captains: Captain[] }) {
  const t = useTranslations('captains')
  const locale = useLocale()
  const [region, setRegion] = useState<'all' | CaptainRegion>('all')
  const [sort, setSort] = useState<Sort>('rating')

  const tabs = useMemo(
    () =>
      REGIONS.map(r => ({
        id: r,
        count: r === 'all' ? captains.length : captains.filter(c => c.region === r).length,
      })).filter(x => x.count > 0),
    [captains],
  )

  const shown = useMemo(() => {
    const list = region === 'all' ? [...captains] : captains.filter(c => c.region === region)
    if (sort === 'reviews') return list.sort((a, b) => b.reviewCount - a.reviewCount)
    if (sort === 'experience') return list.sort((a, b) => b.yearsExperience - a.yearsExperience)
    return list.sort((a, b) => b.rating - a.rating)
  }, [captains, region, sort])

  return (
    <>
      <div className="sh-bl-bar">
        <h2 className="sh-bl-label" id="cp-list">
          {t('captains')}
        </h2>
        <div className="sh-cp-controls">
          <div className="sh-bl-tabs" role="group" aria-label={t('filterByArea')}>
            {tabs.map(x => (
              <button key={x.id} type="button" className="sh-bl-tab" aria-pressed={region === x.id} onClick={() => setRegion(x.id)}>
                {t(`regions.${x.id}`)}
                <span>{x.count}</span>
              </button>
            ))}
          </div>
          <label className="sh-cp-sort">
            <span>{t('sort')}</span>
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              {sorts(t).map(s => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {shown.length > 0 ? (
        <ul className="sh-cp-list" aria-labelledby="cp-list">
          {shown.map(c => (
            <li key={c.id} className="sh-cp-row">
              <div className="sh-cp-photo">
                <Image src={photo(c.avatar, 320)} alt="" fill sizes="(max-width: 860px) 72px, (max-width: 1000px) 96px, 128px" />
              </div>
              <div className="sh-cp-main">
                <p className="sh-bl-meta sh-bl-meta--row">
                  <span className="sh-bl-tag">
                    {c.basePort} · {t(`regions.${c.region}`)}
                  </span>
                  {c.superCaptain && <span className="sh-cp-super">{t('superCaptain')}</span>}
                </p>
                <h3 className="sh-cp-name">
                  <Link href={`/kaptanlar/${c.slug}`} className="sh-cp-link">
                    {displayName(c.name)}
                  </Link>
                </h3>
                <p className="sh-cp-role">{c.title}</p>
                <p className="sh-cp-tags">{c.specialties.join(' · ')}</p>
              </div>
              <dl className="sh-cp-facts">
                <div>
                  <dt>{t('rating')}</dt>
                  <dd>
                    <Star size={18} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                    {fmtRating(c.rating, locale)}
                  </dd>
                  <dd className="sh-cp-sub">{t('reviews', { count: c.reviewCount })}</dd>
                </div>
                <div>
                  <dt>{t('experience')}</dt>
                  <dd>{t('years', { count: c.yearsExperience })}</dd>
                  <dd className="sh-cp-sub">{t('tripCount', { count: c.tripCount })}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sh-fm-empty">{t('noCaptainsThisArea')}</p>
      )}
    </>
  )
}

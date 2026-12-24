'use client'

import { useLocale } from 'next-intl'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { foldText } from '@/i18n/text'
import { useMemo, useState } from 'react'
import { RotateCcw, Search, X } from 'lucide-react'
import { Yacht } from '@/components/icons/ahoyIcons'
import DolphinMascot from '@/components/sh/DolphinMascot'
import type { Owner } from './data'
import OwnerCard from './OwnerCard'

/** Tekne sahipleri: tekne kiralama sayfasının düzeni (arama çubuğu, ortalı başlık, kart ızgarası). */
export default function OwnersClient({ owners: all, countries }: { owners: Owner[]; countries: { id: string; label: string }[] }) {
  const t = useTranslations('ownerProfiles')
  const locale = useLocale()
  const [country, setCountry] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const q = foldText(query, locale)
  const owners = useMemo(
    () =>
      all.filter(
        o =>
          (!country || o.countryId === country) &&
          (!q || [o.name, o.city, ...o.routes.flatMap(r => [r.label.from, r.label.to])].some(x => foldText(x, locale).includes(q))),
      ),
    [all, country, q, locale],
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
              placeholder={t('searchNameCityRoute')}
              aria-label={t('searchBoatOwners')}
              autoComplete="off"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label={t('clearSearch')}>
                <X size={16} strokeWidth={2.4} />
              </button>
            )}
          </div>
          <h1 className="sh-ow-title">{t('boatOwnerProfiles')}</h1>
          <p className="sh-mk-count" aria-live="polite">
            {owners.length > 0 ? (
              <>
                {t.rich('otherSampleProfilesAvailable', { count: owners.length, b: c => <b>{c}</b> })}
              </>
            ) : (
              t('noResults')
            )}
          </p>
          <div className="sh-ow-chips" role="group" aria-label={t('filterByCountry')}>
            {[{ id: null, label: t('all') }, ...countries].map(c => (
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
            <h3>{t('noBoatOwnerMatches')}</h3>
            <p>{t('tryChoosingAnotherCountry')}</p>
            <button type="button" className="sh-btn sh-btn--navy" onClick={reset}>
              <RotateCcw size={16} aria-hidden="true" /> {t('clearFilters')}
            </button>
          </div>
        )}

        <aside className="sh-deal sh-ow-cta" aria-label={t('boatOwners')}>
          <span className="sh-ow-cta-ico" aria-hidden="true">
            <Yacht size={34} />
          </span>
          <div className="sh-deal-text">
            <p className="sh-deal-title">{t('doHaveBoatToo')}</p>
            <p className="sh-deal-sub">{t('joinAhoyboatEcosystemList')}</p>
          </div>
          <Link href="/tekne-sahipleri" className="sh-btn sh-btn--white">
            {t('addBoat')}
          </Link>
        </aside>
      </div>
    </div>
  )
}

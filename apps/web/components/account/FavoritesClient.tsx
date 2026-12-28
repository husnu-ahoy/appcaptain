'use client'

import { useLocale, useTranslations } from 'next-intl'
import type { Locale } from '@/i18n/config'
import Link from '@/i18n/Link'
import { useEffect, useRef, useState } from 'react'
import { Check, Columns3 } from 'lucide-react'
import BoatListCard from '@/components/boats/BoatListCard'
import { fetchBoats, type PublicBoatSummary } from '@/lib/api'
import { useFavorites } from '@/lib/favorites'
import AccountGate, { AccountLoading } from './AccountGate'
import { FavoritesArt } from './AccountArt'
import CompareBoats from './CompareBoats'

const PAGE_SIZE = 300 // herkese açık liste uç noktasının üst sınırı
const MAX_PAGES = 10
/** Yan yana en fazla bu kadar tekne sığar. */
const MAX_COMPARE = 3

/** Favori ilanları yayındaki tekneler arasında bulur; liste sayfa sayfa taranır. */
async function findBoats(ids: string[], locale: Locale): Promise<Map<string, PublicBoatSummary>> {
  const wanted = new Set(ids)
  const found = new Map<string, PublicBoatSummary>()
  for (let page = 0; page < MAX_PAGES && found.size < wanted.size; page++) {
    const res = await fetchBoats({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, locale })
    for (const boat of res.items) if (wanted.has(boat.id)) found.set(boat.id, boat)
    if (res.items.length < PAGE_SIZE || (page + 1) * PAGE_SIZE >= res.total) break
  }
  return found
}

export default function FavoritesClient() {
  const t = useTranslations('favorites')
  const locale = useLocale()
  const { user, ready, ids } = useFavorites()
  const [boats, setBoats] = useState<PublicBoatSummary[] | null>(null)
  // Bir kez arananlar: kalpten çıkarınca liste yeniden indirilmez, yalnızca süzülür.
  const cache = useRef(new Map<string, PublicBoatSummary>())
  const searched = useRef(new Set<string>())
  const key = ids.join(',')
  const [picked, setPicked] = useState<string[]>([])
  const [comparing, setComparing] = useState(false)

  useEffect(() => {
    if (!user) return
    const list = key ? key.split(',') : []
    const pick = () => list.map(id => cache.current.get(id)).filter((b): b is PublicBoatSummary => !!b)
    if (list.every(id => searched.current.has(id))) {
      setBoats(pick())
      return
    }
    let alive = true
    findBoats(list, locale)
      .then(found => {
        found.forEach((boat, id) => cache.current.set(id, boat))
        list.forEach(id => searched.current.add(id))
        if (alive) setBoats(pick())
      })
      .catch(() => alive && setBoats([]))
    return () => {
      alive = false
    }
  }, [key, user, locale])

  if (!ready) return <AccountLoading />
  if (!user) {
    return (
      <div className="sh-acc-page">
        <AccountGate
          art={<FavoritesArt />}
          title={t('title')}
          text={t('signIn')}
        />
      </div>
    )
  }

  const hidden = boats ? ids.length - boats.length : 0
  // Favorilerden çıkarılan tekne seçimden de düşer.
  const chosen = picked.flatMap(id => boats?.find(b => b.id === id) ?? [])
  const canCompare = !!boats && boats.length > 1
  const show = (on: boolean) => {
    setComparing(on)
    window.scrollTo({ top: 0 })
  }
  const toggle = (id: string) => setPicked(chosen.some(b => b.id === id) ? chosen.filter(b => b.id !== id).map(b => b.id) : [...chosen.map(b => b.id), id])

  if (comparing && chosen.length > 1) {
    return (
      <div className="sh-acc-page">
        <div className="sh-container">
          <CompareBoats boats={chosen} onBack={() => show(false)} />
        </div>
      </div>
    )
  }

  return (
    <div className="sh-acc-page">
      <div className="sh-container">
        <header className="sh-acc-head">
          <h1>{t('title')}</h1>
          {boats && boats.length > 0 && <p>{t('count', { count: boats.length })}{canCompare && ` ${t('compare.hint')}`}</p>}
        </header>

        {boats === null ? (
          <div className="sh-bgrid" aria-busy="true" aria-label={t('loading')}>
            {Array.from({ length: Math.min(Math.max(ids.length, 1), 3) }, (_, i) => (
              <div key={i} className="sh-fav-skel" aria-hidden="true">
                <span />
                <i />
                <i />
              </div>
            ))}
          </div>
        ) : boats.length === 0 ? (
          <div className="sh-acc-empty">
            <div className="sh-acc-art" aria-hidden="true">
              <FavoritesArt />
            </div>
            {ids.length > 0 ? (
              <>
                <h2>{t('goneTitle')}</h2>
                <p>{t('goneText')}</p>
              </>
            ) : (
              <>
                <h2>{t('emptyTitle')}</h2>
                <p>{t('emptyText')}</p>
              </>
            )}
            <Link href="/tekne-kiralama" className="sh-acc-cta">
              {t('explore')}
            </Link>
          </div>
        ) : (
          <>
            <div className="sh-bgrid">
              {boats.map(b => {
                const on = chosen.some(c => c.id === b.id)
                return (
                  <div key={b.id} className={`sh-cmp-item${on ? ' is-on' : ''}`}>
                    <BoatListCard boat={b} surface="favorites" />
                    {canCompare && (
                      <button type="button" className="sh-cmp-pick" aria-pressed={on} disabled={!on && chosen.length >= MAX_COMPARE} onClick={() => toggle(b.id)}>
                        <i aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</i>
                        {t('compare.add')}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            {chosen.length > 0 && (
              <div className="sh-cmp-bar" role="region" aria-label={t('compare.title')}>
                <p aria-live="polite">{chosen.length < 2 ? t('compare.pickMore') : t('compare.picked', { count: chosen.length })}</p>
                <button type="button" className="sh-link-btn" onClick={() => setPicked([])}>
                  {t('compare.clear')}
                </button>
                <button type="button" className="sh-btn sh-btn--navy" disabled={chosen.length < 2} onClick={() => show(true)}>
                  <Columns3 size={18} strokeWidth={2} aria-hidden="true" /> {t('compare.open')}
                </button>
              </div>
            )}
            {hidden > 0 && (
              <p className="sh-fav-note">
                {t('hidden', { count: hidden })}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

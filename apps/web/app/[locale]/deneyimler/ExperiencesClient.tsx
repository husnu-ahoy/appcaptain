'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { INTL_LOCALE } from '@/i18n/config'
import Link from '@/i18n/Link'
import { foldText } from '@/i18n/text'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import ExperienceListCard from '@/components/experience/ExperienceListCard'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import {
  ALL_EXPERIENCES,
  EXPERIENCE_GROUPS,
  EXPERIENCE_TYPES,
  groupBySlug,
  groupOf,
  groupOfType,
  typeBySlug,
  type ExperienceType,
  type GroupSlug,
} from '@/lib/content/experienceTypes'
import { experienceMatchesText, type ExperienceCard } from '@/lib/experienceFormat'
import { CheckRow, Counter, RangeFilter, Toggle, niceBounds, type Range } from '../tekne-kiralama/RentalClient'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { NearMeNote } from '@/components/search/NearMe'
import { distanceKm, kmText } from '@/lib/alternatives'
import { NEAR_ENOUGH_KM, NEAR_PARAM, useNearMe } from '@/lib/myLocation'

type Sort = 'recommended' | 'distance' | 'price-asc' | 'price-desc' | 'duration'
const SORTS: Sort[] = ['recommended', 'price-asc', 'price-desc', 'duration']

type Duration = 'all' | 'short' | 'half' | 'long'
const DURATIONS: { value: Duration; test: (m: number) => boolean }[] = [
  { value: 'all', test: () => true },
  { value: 'short', test: m => m <= 180 },
  { value: 'half', test: m => m > 180 && m <= 360 },
  { value: 'long', test: m => m > 360 },
]

interface Filters {
  duration: Duration
  price: Range
  freeCancel: boolean
  guests: number
}

/** Sayfanın dört ana başlığı (fotoğraflı kartlar): Tüm deneyimler + gruplar. */
const HEADINGS = [ALL_EXPERIENCES, ...EXPERIENCE_GROUPS]

/**
 * "Tüm deneyimler" altındaki tür çipleri, grup sırasıyla. Tek türlü grup
 * (Özel tekne) zaten bir ana başlık olduğu için ayrıca çip olmaz.
 */
const ALL_CHIP_TYPES: ExperienceType[] = [
  ...EXPERIENCE_GROUPS.filter(g => g.types.length > 1).flatMap(g => g.types),
  ...EXPERIENCE_TYPES.filter(t => !groupOfType(t.slug)).map(t => t.slug),
]
  .map(slug => typeBySlug(slug))
  .filter((t): t is ExperienceType => !!t)

const priceStep = (r: Range) => (r[1] - r[0] <= 2000 ? 50 : r[1] - r[0] <= 10000 ? 100 : 500)
const isFull = (r: Range, b: Range) => r[0] <= b[0] && r[1] >= b[1]
const inType = (e: ExperienceCard, t: ExperienceType | null) => !t || e.categories.some(c => t.categories.includes(c))

interface Props {
  experiences: ExperienceCard[]
  /** ?tur= ile gelen ana başlık (yoksa tüm deneyimler) */
  initialGroup: string | null
  /** ?tur= eski bir tür bağlantısıysa, başlığın altında seçili çip */
  initialType: string | null
  /** ?q= ya da ana sayfa aramasından gelen ?city= */
  initialQuery: string
  /** Ana sayfada seçilen katılım günü (?tarih=); kart bağlantılarıyla deneyim sayfasına taşınır. */
  day?: string | null
  /** ?yakin=1: "Konumun" araması, yakından uzağa. */
  initialNear?: boolean
}

/**
 * Deneyimler sayfası (GetYourGuide liste düzeni): başlık ve arama, dört ana
 * başlık (Tüm deneyimler · Özel tekne · Geziler · Aktiviteler), tür ve filtre
 * çipleri, sonuç sayısı ve kart ızgarası.
 */
export default function ExperiencesClient({ experiences, initialGroup, initialType, initialQuery, day = null, initialNear = false }: Props) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const common = useTranslations('common')
  const bounds = useMemo(() => {
    const prices = experiences.map(e => e.basePrice).filter(p => p > 0)
    const raw = niceBounds(prices, 10)
    return {
      price: niceBounds(prices, priceStep(raw)),
      currency: experiences[0]?.currency ?? 'TRY',
      maxGuests: Math.max(12, ...experiences.map(e => e.maxParticipants)),
    }
  }, [experiences])

  const blank = useMemo<Filters>(() => ({ duration: 'all', price: bounds.price, freeCancel: false, guests: 0 }), [bounds])
  const [groupSlug, setGroupSlug] = useState<string | null>(groupBySlug(initialGroup)?.slug ?? null)
  const [typeSlug, setTypeSlug] = useState<string | null>(typeBySlug(initialType)?.slug ?? null)
  const [q, setQ] = useState(initialQuery)
  const [f, setF] = useState<Filters>(blank)
  const near = useNearMe(initialNear)
  const nearT = useTranslations('nav.near')
  const [sort, setSort] = useState<Sort>(initialNear ? 'distance' : 'recommended')
  useEffect(() => setSort(cur => (near.on ? 'distance' : cur === 'distance' ? 'recommended' : cur)), [near.on])
  const sortName = (s: Sort) => (s === 'distance' ? nearT('sort') : t(`list.sorts.${s}`))
  const sorts: Sort[] = near.on ? ['distance', ...SORTS] : SORTS
  const [sortOpen, setSortOpen] = useState(false)
  const [modal, setModal] = useState(false)
  const [edges, setEdges] = useState({ left: false, right: false })
  const sortRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setF(cur => ({ ...cur, [key]: value }))
  const activeGroup = groupBySlug(groupSlug)
  const activeType = typeBySlug(typeSlug)
  const typeName = (slug: ExperienceType['slug']) => t(`types.${slug}.label`)
  const headingName = (slug: (typeof HEADINGS)[number]['slug']) => (slug === ALL_EXPERIENCES.slug ? t('all.label') : t(`groups.${slug as GroupSlug}.label`))
  const activeSlug = activeGroup?.slug ?? ALL_EXPERIENCES.slug

  /* ---------- adres çubuğu ve sekme başlığı ---------- */
  useEffect(() => {
    const qs = new URLSearchParams()
    const tur = typeSlug ?? groupSlug
    if (tur) qs.set('tur', tur)
    if (q.trim()) qs.set('q', q.trim())
    if (near.on) qs.set(NEAR_PARAM, '1')
    window.history.replaceState(null, '', `${window.location.pathname}${qs.toString() ? `?${qs}` : ''}`)
    document.title = activeType
      ? `${t(`types.${activeType.slug}.label`)} — AhoyBoat`
      : activeGroup
        ? t('groupMetaTitle', { name: t(`groups.${activeGroup.slug}.label`) })
        : t('metaTitle')
  }, [typeSlug, groupSlug, q, near.on, activeType, activeGroup, t])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!sortRef.current?.contains(e.target as Node)) setSortOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  useEffect(() => {
    if (!modal) return
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setModal(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [modal])

  /* ---------- ana başlıklar ---------- */
  const selectGroup = (slug: string) => {
    setGroupSlug(slug === ALL_EXPERIENCES.slug ? null : slug)
    setTypeSlug(null)
  }

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = HEADINGS.length - 1
    const next =
      e.key === 'ArrowRight' ? (index === last ? 0 : index + 1) : e.key === 'ArrowLeft' ? (index === 0 ? last : index - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (next == null) return
    e.preventDefault()
    selectGroup(HEADINGS[next]!.slug)
    tabsRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  /* ---------- liste ---------- */
  const inGroup = useMemo(
    () => (activeGroup ? experiences.filter(e => groupOf(e)?.slug === activeGroup.slug) : experiences),
    [experiences, activeGroup],
  )

  /** Başlığın altındaki tür çipleri: yalnızca deneyimi olan türler (seçili olan her zaman görünür). */
  const typeChips = useMemo(() => {
    if (activeGroup && activeGroup.types.length < 2) return []
    const pool = activeGroup ? activeGroup.types.map(slug => typeBySlug(slug)).filter((t): t is ExperienceType => !!t) : ALL_CHIP_TYPES
    return pool.filter(t => t.slug === typeSlug || inGroup.some(e => inType(e, t)))
  }, [activeGroup, inGroup, typeSlug])

  const scoped = useMemo(() => inGroup.filter(e => inType(e, activeType)), [inGroup, activeType])
  const hasFreeCancel = scoped.some(e => e.freeCancellation)

  /** Misafirin konumuna uzaklık (km); konumu ya da deneyimin noktası bilinmiyorsa null. */
  const kmOf = useCallback((e: ExperienceCard) => (near.point && e.location ? distanceKm(near.point, e.location) : null), [near.point])

  const filtered = useMemo(() => {
    const nq = foldText(q, locale)
    const dur = DURATIONS.find(d => d.value === f.duration) ?? DURATIONS[0]!
    const list = scoped.filter(e => {
      if (nq && !experienceMatchesText(e, nq, t, locale)) return false
      if (!dur.test(e.durationMinutes)) return false
      if (!isFull(f.price, bounds.price) && (e.basePrice < f.price[0] || e.basePrice > f.price[1])) return false
      if (f.freeCancel && !e.freeCancellation) return false
      if (f.guests && e.maxParticipants < f.guests) return false
      return true
    })
    switch (sort) {
      case 'distance':
        return near.point ? [...list].sort((a, b) => (kmOf(a) ?? Infinity) - (kmOf(b) ?? Infinity) || 0) : list
      case 'price-asc':
        return [...list].sort((a, b) => a.basePrice - b.basePrice)
      case 'price-desc':
        return [...list].sort((a, b) => b.basePrice - a.basePrice)
      case 'duration':
        return [...list].sort((a, b) => a.durationMinutes - b.durationMinutes)
      default:
        return list
    }
  }, [scoped, q, f, bounds, sort, near.point, kmOf, t, locale])
  const nearestKm = near.point ? Math.min(...filtered.map(e => kmOf(e) ?? Infinity)) : Infinity
  const farKm = Number.isFinite(nearestKm) && nearestKm > NEAR_ENOUGH_KM ? kmText(nearestKm, locale) : null

  /* ---------- çip şeridi: taşarsa kenarda ok ---------- */
  useEffect(() => {
    const el = chipsRef.current
    if (!el) return
    const update = () => setEdges({ left: el.scrollLeft > 8, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 8 })
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [typeChips.length, hasFreeCancel, inGroup.length])

  const scrollChips = (dir: number) => {
    const el = chipsRef.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' })
  }

  const moneyFmt = (n: number) => new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency: bounds.currency, maximumFractionDigits: 0 }).format(n)
  const priceOn = !isFull(f.price, bounds.price)
  const durationOn = DURATIONS.find(d => d.value === f.duration && d.value !== 'all')
  const activeFilters = [durationOn, priceOn, f.freeCancel, f.guests > 0].filter(Boolean).length
  const reset = () => {
    near.turnOff()
    setF(blank)
    setQ('')
    setTypeSlug(null)
  }
  /** Başlık kartlarındaki sayılar: tüm deneyimler üzerinden, filtrelerden bağımsız. */
  const headingCounts = useMemo(() => {
    const counts: Record<string, number> = { [ALL_EXPERIENCES.slug]: experiences.length }
    for (const e of experiences) {
      const g = groupOf(e)
      if (g) counts[g.slug] = (counts[g.slug] ?? 0) + 1
    }
    return counts
  }, [experiences])
  const headingEmpty = inGroup.length === 0
  const scopeLabel = activeType ? typeName(activeType.slug) : headingName(activeSlug)

  return (
    <div className="sh-home sh-xh">
      {/* ---------- başlık, arama ve dört ana başlık ---------- */}
      <section className="sh-xh-top">
        <div className="sh-container">
          <nav className="sh-crumbs" aria-label={t('crumbs')}>
            <Link href="/">{t('home')}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{t('title')}</span>
          </nav>

          <div className="sh-xh-title-row">
            <h1>{t('title')}</h1>
          </div>

          <div className="sh-xh-cards" ref={tabsRef} role="tablist" aria-label={t('list.headings')}>
            {HEADINGS.map((h, i) => {
              const on = h.slug === activeSlug
              const count = headingCounts[h.slug] ?? 0
              return (
                <button
                  key={h.slug}
                  id={`xh-tab-${h.slug}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="xh-results"
                  tabIndex={on ? 0 : -1}
                  className={`sh-xh-card${on ? ' is-on' : ''}`}
                  onClick={() => selectGroup(h.slug)}
                  onKeyDown={e => onTabKey(e, i)}
                >
                  <span className="sh-xh-card-img">
                    <Image src={h.image} alt="" fill sizes="64px" />
                  </span>
                  <span className="sh-xh-card-text">
                    <span className="sh-xh-card-label">{headingName(h.slug)}</span>
                    <span className="sh-xh-card-count">{count > 0 ? t('list.count', { count }) : t('list.none')}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* ---------- seçili başlığın listesi ---------- */}
      <section className="sh-xh-results" id="xh-results" role="tabpanel" aria-labelledby={`xh-tab-${activeSlug}`}>
        <div className="sh-container">
          {headingEmpty ? (
            <div className="sh-xh-empty">
              <DolphinMascot mood="sad" className="sh-empty-mascot" />
              <h2>{t('list.emptyTitle')}</h2>
              <p>{t('list.emptyText', { desc: activeGroup ? t(`groups.${activeGroup.slug}.desc`) : '' }).trim()}</p>
              <div className="sh-xh-empty-actions">
                {experiences.length > 0 && (
                  <button type="button" className="sh-btn sh-btn--navy" onClick={() => selectGroup(ALL_EXPERIENCES.slug)}>
                    {t('list.showAll')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className={`sh-xh-chips-wrap${edges.left ? ' is-fade-l' : ''}${edges.right ? ' is-fade-r' : ''}`}>
                {edges.left && (
                  <button type="button" className="sh-xh-chips-arrow is-left" onClick={() => scrollChips(-1)} aria-label={t('list.previousFilters')}>
                    <ChevronLeft size={18} strokeWidth={2.4} />
                  </button>
                )}
                <div className="sh-xh-chips" ref={chipsRef} role="group" aria-label={t('list.chips')}>
                  <button type="button" className="sh-xh-chip sh-xh-chip--filters" onClick={() => setModal(true)}>
                    <SlidersHorizontal size={17} strokeWidth={2} aria-hidden="true" /> {t('list.filters')}
                    {activeFilters > 0 && <span className="sh-xh-badge">{activeFilters}</span>}
                  </button>
                  {near.on && (
                    <button type="button" className="sh-xh-chip is-on" onClick={near.turnOff}>
                      {nearT('value')} <X size={14} strokeWidth={2.4} aria-label={t('list.remove')} />
                    </button>
                  )}
                  {typeChips.map(type => {
                    const on = type.slug === typeSlug
                    return (
                      <button key={type.slug} type="button" className={`sh-xh-chip${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => setTypeSlug(on ? null : type.slug)}>
                        {typeName(type.slug)}
                      </button>
                    )
                  })}
                  {typeChips.length > 0 && (hasFreeCancel || activeFilters > 0) && <span className="sh-xh-chip-sep" aria-hidden="true" />}
                  {hasFreeCancel && (
                    <button type="button" className={`sh-xh-chip${f.freeCancel ? ' is-on' : ''}`} aria-pressed={f.freeCancel} onClick={() => set('freeCancel', !f.freeCancel)}>
                      {t('freeCancellation')}
                    </button>
                  )}
                  {durationOn && (
                    <button type="button" className="sh-xh-chip is-on" onClick={() => set('duration', 'all')}>
                      {t(`list.durations.${durationOn.value}`)} <X size={14} strokeWidth={2.4} aria-label={t('list.remove')} />
                    </button>
                  )}
                  {priceOn && (
                    <button type="button" className="sh-xh-chip is-on" onClick={() => set('price', bounds.price)}>
                      {moneyFmt(f.price[0])} – {moneyFmt(f.price[1])} <X size={14} strokeWidth={2.4} aria-label={t('list.remove')} />
                    </button>
                  )}
                  {f.guests > 0 && (
                    <button type="button" className="sh-xh-chip is-on" onClick={() => set('guests', 0)}>
                      {t('list.guests', { count: f.guests })} <X size={14} strokeWidth={2.4} aria-label={t('list.remove')} />
                    </button>
                  )}
                </div>
                {edges.right && (
                  <button type="button" className="sh-xh-chips-arrow is-right" onClick={() => scrollChips(1)} aria-label={t('list.nextFilters')}>
                    <ChevronRight size={18} strokeWidth={2.4} />
                  </button>
                )}
              </div>

              <div className="sh-xh-countrow">
                <p className="sh-xh-count" aria-live="polite">
                  {q.trim()
                    ? t.rich('list.resultsFor', { query: q.trim(), count: filtered.length, b: text => <b>{text}</b> })
                    : t.rich('list.results', { scope: scopeLabel, count: filtered.length, b: text => <b>{text}</b> })}
                </p>
                <div className="sh-xh-sort" ref={sortRef}>
                  <button type="button" className="sh-xh-sort-btn" onClick={() => setSortOpen(o => !o)} aria-haspopup="listbox" aria-expanded={sortOpen}>
                    <span>{t.rich('list.sortBy', { sort: sortName(sort), b: text => <b>{text}</b> })}</span>
                    <ChevronDown size={16} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                  {sortOpen && (
                    <ul className="sh-pop sh-pop-list sh-xh-sort-list" role="listbox" aria-label={t('list.sort')}>
                      {sorts.map(s => (
                        <li key={s}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={sort === s}
                            className="sh-pop-item sh-xh-sort-item"
                            onClick={() => {
                              setSort(s)
                              setSortOpen(false)
                            }}
                          >
                            <b>{sortName(s)}</b>
                            {sort === s && <Check size={16} aria-hidden="true" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <NearMeNote mode="experience" needsLocation={near.needsLocation} farKm={farKm} />

              {filtered.length > 0 ? (
                <div className="sh-xc-grid">
                  {filtered.map(e => {
                    const km = kmOf(e)
                    return <ExperienceListCard key={e.id} exp={e} day={day} away={km === null ? null : nearT('away', { km: kmText(km, locale) })} />
                  })}
                </div>
              ) : (
                <div className="sh-xh-empty">
                  <DolphinMascot mood="sad" className="sh-empty-mascot" />
                  <h2>{q.trim() ? t('list.noMatchQuery', { query: q.trim() }) : t('list.noMatch')}</h2>
                  <p>{t('list.noMatchText')}</p>
                  <div className="sh-xh-empty-actions">
                    <button type="button" className="sh-btn sh-btn--navy" onClick={reset}>
                      <RotateCcw size={16} aria-hidden="true" /> {t('list.clearFilters')}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          <p className="sh-xh-captain">
            <span>{t.rich('list.captain', { b: text => <b>{text}</b> })}</span>
            <a href={CAPTAIN_APP_URL}>
              {t('list.captainLink')} <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </a>
          </p>
        </div>
      </section>

      {modal &&
        createPortal(
          <div className="sh-modal-overlay" onClick={() => setModal(false)}>
            <div className="sh-modal sh-xh-modal" role="dialog" aria-modal="true" aria-labelledby="xh-modal-title" onClick={e => e.stopPropagation()}>
              <header className="sh-xh-modal-head">
                <button type="button" className="sh-icon-btn" onClick={() => setModal(false)} aria-label={common('close')}>
                  <X size={20} />
                </button>
                <h2 id="xh-modal-title">{t('list.filters')}</h2>
                <span aria-hidden="true" />
              </header>
              <div className="sh-modal-body">
                <div className="sh-flt">
                  <section className="sh-flt-sec">
                    <h3>{t('list.duration')}</h3>
                    <div className="sh-check-list">
                      {DURATIONS.map(d => (
                        <CheckRow key={d.value} radio on={f.duration === d.value} label={t(`list.durations.${d.value}`)} onClick={() => set('duration', d.value)} />
                      ))}
                    </div>
                  </section>
                  {bounds.price[1] > bounds.price[0] && (
                    <section className="sh-flt-sec">
                      <h3>{t('list.price')}</h3>
                      <RangeFilter
                        bounds={bounds.price}
                        step={priceStep(bounds.price)}
                        value={f.price}
                        onChange={v => set('price', v)}
                        format={moneyFmt}
                        unit={bounds.currency === 'EUR' ? '€' : bounds.currency === 'TRY' ? '₺' : bounds.currency}
                        plusAtMax
                      />
                    </section>
                  )}
                  <section className="sh-flt-sec">
                    <Counter label={t('list.people')} value={f.guests} max={bounds.maxGuests} onChange={v => set('guests', v)} />
                  </section>
                  {hasFreeCancel && (
                    <section className="sh-flt-sec">
                      <Toggle on={f.freeCancel} onChange={v => set('freeCancel', v)} label={t('freeCancellation')} hint={t('list.freeHint')} />
                    </section>
                  )}
                </div>
              </div>
              <footer className="sh-modal-foot">
                <button type="button" className="sh-link-btn" onClick={() => setF(blank)}>
                  {t('list.clear')}
                </button>
                <button type="button" className="sh-btn sh-btn--navy" onClick={() => setModal(false)}>
                  {t('list.show', { count: filtered.length })}
                </button>
              </footer>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

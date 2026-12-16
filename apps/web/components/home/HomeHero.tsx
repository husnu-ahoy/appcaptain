'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Headset, Lock, MapPin, Search, ShieldCheck, X } from 'lucide-react'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'
import { TIME_OPTIONS, minutesOf } from '@/lib/bookingPrice'
import { toISODate } from '@/lib/boatFormat'
import { CRUISE_CABINS, HERO, HERO_C, HERO_SUGGESTIONS, HERO_TABS, PROMOS, type HeroTab } from './content'
import DealBanner from './DealBanner'
import type { HeroTicket } from './heroTicket'
import { destinationByName } from '@/lib/destinations'

type Picker = 'start' | 'end' | 'day' | 'week'
type Field = 'location' | Picker | null

/** Mavi tur bir hafta sürer: seçilen günden 7 gece sonrasına. */
const WEEK_NIGHTS = 7
/** Bu genişlikte tarih seçimi alttan açılan pencerede yapılır (ahoy.css ile aynı kırılım). */
const MOBILE = '(max-width: 860px)'

const fmtDate = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const sameDay = (a: Date | null, b: Date | null) => !!a && !!b && a.getTime() === b.getTime()

const TRUST_ICONS = [ShieldCheck, Lock, Headset]

const PICKER_TITLE: Record<Picker, string> = {
  start: 'Giriş tarihi ve saati',
  end: 'Çıkış tarihi ve saati',
  day: 'Gün seç',
  week: 'Hafta seç',
}

/**
 * Ana sayfa hero'su (tasarım: "Hero B · bilet fiyatına denize çık").
 * Solda başlık ve sekmeli arama, sağda bilet fiyatlı fotoğraf kartı.
 *   Tekne Kiralama → yer, giriş, çıkış (tek günde saatler) → /tekne-kiralama
 *   Deneyimler     → yer, gün                              → /deneyimler
 *   Mavi Tur       → yer, hafta, kabin                     → /tekne-kiralama?model=weekly_charter
 * Seçilen tarih ve saatler ilan/deneyim sayfasındaki rezervasyon kartına taşınır.
 *
 * variant "c" (deneme): aynı arama, tam genişlik koy fotoğrafının üstünde; altında
 * tek dokunuşla arayan popüler rotalar, köşede bilet fiyatı.
 */
export default function HomeHero({
  ticket,
  variant = 'b',
  destinations = [],
}: {
  ticket: HeroTicket
  variant?: 'b' | 'c'
  /** Published destinations: a matching place opens its page (/tekne-kiralama/{slug}). */
  destinations?: Array<{ name: string; slug: string }>
}) {
  const router = useRouter()
  const [tab, setTab] = useState<HeroTab>('rental')
  const [field, setField] = useState<Field>(null)
  const [sheet, setSheet] = useState<Picker | null>(null)
  const [location, setLocation] = useState('')
  const [range, setRange] = useState<DateRangeValue>({ start: null, end: null })
  const [times, setTimes] = useState<{ from: string | null; to: string | null }>({ from: null, to: null })
  const [day, setDay] = useState<Date | null>(null)
  const [week, setWeek] = useState<Date | null>(null)
  const [cabins, setCabins] = useState<number>(1)
  const barRef = useRef<HTMLDivElement>(null)
  const placeRef = useRef<HTMLInputElement>(null)
  const cabinsRef = useRef<HTMLDivElement>(null)
  const closeSheet = useCallback(() => setSheet(null), [])

  const active = HERO_TABS.find(t => t.key === tab) ?? HERO_TABS[0]
  // Saat yalnızca tek günlük (saatlik) kiralamada anlamlı; çok günlükte gösterilmez.
  const singleDay = !!range.start && (!range.end || sameDay(range.start, range.end))
  const weekEnd = week ? addDays(week, WEEK_NIGHTS) : null

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setField(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setField(null)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const openPicker = (p: Picker) => {
    if (window.matchMedia(MOBILE).matches) {
      setField(null)
      setSheet(p)
    } else {
      setField(f => (f === p ? null : p))
    }
  }

  const pickRange = (v: DateRangeValue) => {
    setRange(v)
    const single = !!v.start && (!v.end || sameDay(v.start, v.end))
    if (!single) setTimes({ from: null, to: null })
    if (v.start && !v.end && field === 'start') setField('end')
    if (!v.start && field === 'end') setField('start')
  }

  const setFrom = (from: string | null) =>
    setTimes(t => ({ from, to: from && t.to && minutesOf(t.to) <= minutesOf(from) ? null : t.to }))

  /** `placeOverride`: popüler rota düğmesi, yazılı yeri beklemeden o yerle arar. */
  const submit = (placeOverride?: string) => {
    const qs = new URLSearchParams()
    const place = (placeOverride ?? location).trim()
    // A boat search for a published destination goes to its page; experiences keep the place filter.
    const destination = tab !== 'experience' ? destinationByName(destinations, place) : undefined
    if (place && !destination) qs.set('city', place)
    let path = destination ? `/tekne-kiralama/${destination.slug}` : '/tekne-kiralama'
    if (tab === 'rental') {
      const withTimes = singleDay && !!(times.from || times.to)
      const end = range.end ?? (withTimes ? range.start : null)
      if (range.start) qs.set('start', toISODate(range.start))
      if (end) qs.set('end', toISODate(end))
      if (withTimes && times.from) qs.set('from', times.from)
      if (withTimes && times.to) qs.set('to', times.to)
    } else if (tab === 'experience') {
      path = '/deneyimler'
      if (day) qs.set('tarih', toISODate(day))
    } else {
      qs.set('model', 'weekly_charter')
      if (week && weekEnd) {
        qs.set('start', toISODate(week))
        qs.set('end', toISODate(weekEnd))
      }
      if (cabins > 0) qs.set('cabins', String(cabins))
    }
    setField(null)
    const query = qs.toString()
    router.push(query ? `${path}?${query}` : path)
  }

  const suggestions = HERO_SUGGESTIONS.filter(
    s =>
      (tab !== 'cruise' || s.label !== 'İstanbul') &&
      (!location || s.label.toLocaleLowerCase('tr').includes(location.toLocaleLowerCase('tr'))),
  )

  const startLabel = range.start ? `${fmtDate(range.start)}${singleDay && times.from ? `, ${times.from}` : ''}` : null
  const endLabel =
    range.end && !singleDay
      ? fmtDate(range.end)
      : range.start && (times.to || range.end)
        ? `${fmtDate(range.start)}${times.to ? `, ${times.to}` : ''}`
        : null
  const weekLabel = week && weekEnd ? `${fmtDate(week)} – ${fmtDate(weekEnd)}` : null
  const cabinLabel = cabins > 0 ? `${cabins} kabin` : 'Tüm tekne'

  /** Takvim (+ tek günde saatler): masaüstünde açılır kutuda, telefonda alttan açılan pencerede. */
  const pickerBody = (p: Picker, close: () => void): ReactNode => {
    if (p === 'day') {
      return (
        <RangeCalendar
          single
          value={{ start: day, end: day }}
          onChange={r => {
            setDay(r.start)
            if (r.start) close()
          }}
        />
      )
    }
    if (p === 'week') {
      return (
        <>
          <RangeCalendar
            single
            value={{ start: week, end: weekEnd }}
            onChange={r => {
              setWeek(r.start)
              if (r.start) close()
            }}
          />
          <p className="sh-hb-note">Mavi tur {WEEK_NIGHTS} gece sürer: başlangıç gününü seç, dönüş bir hafta sonra.</p>
        </>
      )
    }
    const toOptions = singleDay && times.from ? TIME_OPTIONS.filter(t => minutesOf(t) > minutesOf(times.from ?? '')) : TIME_OPTIONS
    return (
      <>
        <RangeCalendar value={range} onChange={pickRange} />
        {singleDay ? (
          <div className="sh-hb-times">
            <label>
              <span>Giriş saati</span>
              <select value={times.from ?? ''} onChange={e => setFrom(e.target.value || null)}>
                <option value="">Saat seç</option>
                {TIME_OPTIONS.map(t => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Çıkış saati</span>
              <select value={times.to ?? ''} onChange={e => setTimes(t => ({ ...t, to: e.target.value || null }))}>
                <option value="">Saat seç</option>
                {toOptions.map(t => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}
        <p className="sh-hb-note">
          {range.start
            ? singleDay
              ? 'Saatlik kiralama için saatleri seç ya da çıkış için başka bir gün işaretle.'
              : 'Çok günlük kiralamada saatleri kaptanla birlikte netleştirirsin.'
            : 'Önce giriş gününü seç. Tek günlük kiralamada saatleri de belirleyebilirsin.'}
        </p>
        {/* Temizleme takvimin kendi "Tarihleri temizle" bağlantısında (saatler de sıfırlanır). */}
        <div className="sh-hb-pick-foot">
          <button type="button" className="sh-btn sh-btn--navy" onClick={close}>
            Tamam
          </button>
        </div>
      </>
    )
  }

  const dateField = (p: Picker, label: string, value: string | null, empty: string) => (
    <button
      type="button"
      className={`sh-hb-field${field === p ? ' is-active' : ''}`}
      aria-haspopup="dialog"
      aria-expanded={field === p || sheet === p}
      onClick={() => openPicker(p)}
    >
      <span className="sh-hb-label">{label}</span>
      <span className={`sh-hb-value${value ? '' : ' is-empty'}`}>{value ?? empty}</span>
    </button>
  )

  // data-hero-search: header bu kutu ekrandan çıkınca kompakt aramaya geçer (iki düzende de)
  const search = (
    <div className="sh-hb-search" data-hero-search>
      <div className="sh-hb-tabs" role="tablist" aria-label="Arama türü">
        {HERO_TABS.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={tab === t.key ? 'is-active' : undefined}
            onClick={() => {
              setTab(t.key)
              setField(null)
            }}
          >
            {t.label}
            {'badge' in t && <span className="sh-hb-badge">{t.badge}</span>}
          </button>
        ))}
      </div>

      <div className={`sh-hb-bar sh-hb-bar--${tab}`} ref={barRef} role="search" aria-label={active.search}>
        <div className={`sh-hb-field sh-hb-field--place${field === 'location' ? ' is-active' : ''}`} onClick={() => placeRef.current?.focus()}>
          <label className="sh-hb-label" htmlFor="sh-hb-place">
            Yer
          </label>
          <input
            id="sh-hb-place"
            ref={placeRef}
            className="sh-hb-value"
            value={location}
            onChange={e => setLocation(e.target.value)}
            onFocus={() => setField('location')}
            onKeyDown={e => {
              if (e.key === 'Enter') submit()
            }}
            placeholder={active.place}
            autoComplete="off"
            enterKeyHint="search"
          />
          {field === 'location' && suggestions.length > 0 && (
            <div className="sh-pop sh-pop-list" onClick={e => e.stopPropagation()}>
              {suggestions.map(s => (
                <button
                  key={s.label}
                  type="button"
                  className="sh-pop-item"
                  onClick={() => {
                    setLocation(s.label)
                    if (window.matchMedia(MOBILE).matches) setField(null)
                    else setField(tab === 'rental' ? 'start' : tab === 'experience' ? 'day' : 'week')
                  }}
                >
                  <b>{s.label}</b>
                  <span>{s.sub}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {tab === 'rental' && (
          <>
            {dateField('start', 'Giriş', startLabel, 'Tarih ve saat seç')}
            {dateField('end', 'Çıkış', endLabel, 'Tarih ve saat seç')}
          </>
        )}
        {tab === 'experience' && dateField('day', 'Tarih', day ? fmtDate(day) : null, 'Gün seç')}
        {tab === 'cruise' && (
          <>
            {dateField('week', 'Tarih', weekLabel, 'Hafta seç')}
            <button
              type="button"
              className="sh-hb-field"
              onClick={() => cabinsRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()}
            >
              <span className="sh-hb-label">Kabin</span>
              <span className="sh-hb-value">{cabinLabel}</span>
            </button>
          </>
        )}

        <button type="button" className="sh-hb-go" onClick={() => submit()} aria-label={active.search}>
          <Search size={22} strokeWidth={2.2} aria-hidden="true" />
          <span>{active.search}</span>
        </button>

        {field && field !== 'location' && (
          <div className="sh-pop sh-pop--center sh-hb-pop" role="dialog" aria-label={PICKER_TITLE[field]}>
            <p className="sh-pop-title">{PICKER_TITLE[field]}</p>
            {pickerBody(field, () => setField(null))}
          </div>
        )}
      </div>

      {tab === 'cruise' && (
        <div className="sh-hb-cabins" role="group" aria-label="Kabin sayısı" ref={cabinsRef}>
          <span className="sh-hb-cabins-label" aria-hidden="true">
            Kabin sayısı
          </span>
          {CRUISE_CABINS.map(n => (
            <button
              key={n}
              type="button"
              aria-pressed={cabins === n}
              className={`sh-hb-cabin${n === 0 ? ' sh-hb-cabin--all' : ''}${cabins === n ? ' is-active' : ''}`}
              onClick={() => setCabins(n)}
            >
              {n === 0 ? 'Tüm tekne' : n}
            </button>
          ))}
        </div>
      )}
    </div>
  )

  const heroC = (
    <div className="sh-hc">
      <div className="sh-hc-media" aria-hidden="true">
        <Image src={HERO_C.img} alt="" fill priority sizes="100vw" />
      </div>
      <div className="sh-container sh-hc-inner">
        <p className="sh-hc-chip">{HERO_C.chip}</p>
        <h1 className="sh-hc-title">
          <span className="l1">{HERO_C.title[0]}</span> <span className="l2">{HERO_C.title[1]}</span>
        </h1>
        <p className="sh-hc-lede">{HERO_C.lede}</p>

        {search}

        <div className="sh-hc-places" role="group" aria-label="Popüler rotalar">
          <span className="sh-hc-places-label">Popüler rotalar</span>
          {HERO_C.places.map(place => (
            <button key={place} type="button" onClick={() => submit(place)}>
              <MapPin size={15} strokeWidth={2} aria-hidden="true" />
              {place}
            </button>
          ))}
        </div>

        <ul className="sh-hc-trust">
          {HERO_C.trust.map((text, i) => {
            const Icon = TRUST_ICONS[i] ?? ShieldCheck
            return (
              <li key={text}>
                <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                {text}
              </li>
            )
          })}
        </ul>
      </div>

      <Link href={HERO.ticket.href} className="sh-hc-ticket">
        <span className="sh-hc-ticket-kicker">
          {HERO.ticket.label}
          {ticket.sample && <em>Örnek</em>}
        </span>
        <span className="sh-hc-ticket-title">{HERO.ticket.title}</span>
        <span className="sh-hc-ticket-price">
          {ticket.price ? (
            <>
              <b>{ticket.price}</b> / bilet
            </>
          ) : (
            <>
              Turlara göz at <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
            </>
          )}
        </span>
      </Link>
    </div>
  )

  return (
    <section className={`sh-hero${variant === 'c' ? ' sh-hero--c' : ''}`} aria-label="Ahoy">
      {variant === 'c' ? (
        heroC
      ) : (
        <div className="sh-container sh-hb">
          <div className="sh-hb-copy">
            <p className="sh-hb-chip">{HERO.chip}</p>
            <h1 className="sh-hb-title">
              <span className="l1">{HERO.title[0]}</span>
              <span className="l2">{HERO.title[1]}</span>
            </h1>
            <p className="sh-hb-lede">{HERO.lede}</p>

            {search}

            <ul className="sh-hb-trust">
              {HERO.trust.map((text, i) => {
                const Icon = TRUST_ICONS[i] ?? ShieldCheck
                return (
                  <li key={text}>
                    <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                    {text}
                  </li>
                )
              })}
            </ul>
          </div>

          <Link href={HERO.ticket.href} className="sh-hb-photo">
            <Image src={HERO.ticket.img} alt="Denizde akşam yemeği servisi yapılan tur teknesi" fill priority sizes="(max-width: 1023px) 100vw, 485px" />
            <span className="sh-hb-ticket">
              <span className="sh-hb-ticket-main">
                <span className="sh-hb-kicker">
                  {HERO.ticket.label}
                  {ticket.sample && <em>Örnek</em>}
                </span>
                <span className="sh-hb-ticket-title">{HERO.ticket.title}</span>
              </span>
              <span className="sh-hb-ticket-price">
                {ticket.price ? (
                  <>
                    <b>{ticket.price}</b>
                    <small>/ bilet</small>
                  </>
                ) : (
                  <>
                    <b>Turlar</b>
                    <small>
                      göz at <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                    </small>
                  </>
                )}
              </span>
            </span>
          </Link>
        </div>
      )}

      <div className="sh-container sh-promos">
        {PROMOS.map(p => (
          <div key={p.cta} className="sh-promo">
            <Image src={p.img} alt="" fill sizes="(max-width: 860px) 100vw, 402px" />
            <p className="sh-promo-title">
              {p.title[0]}
              <br />
              {p.title[1]}
            </p>
            <Link href={p.href} className="sh-btn sh-btn--white">
              {p.cta}
            </Link>
          </div>
        ))}
      </div>

      <DealBanner />

      {sheet && (
        <PickerSheet title={sheet === 'start' || sheet === 'end' ? 'Giriş ve çıkış' : PICKER_TITLE[sheet]} onClose={closeSheet}>
          {pickerBody(sheet, closeSheet)}
        </PickerSheet>
      )}
    </section>
  )
}

/** Telefonda tarih seçimi: alttan açılan pencere. */
function PickerSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return createPortal(
    <div className="sh-modal-overlay" onClick={onClose}>
      <div className="sh-modal sh-hsheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <header className="sh-hsheet-head">
          <h2>{title}</h2>
          <button type="button" className="sh-icon-btn" onClick={onClose} aria-label="Kapat">
            <X size={20} />
          </button>
        </header>
        <div className="sh-modal-body sh-hb-sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

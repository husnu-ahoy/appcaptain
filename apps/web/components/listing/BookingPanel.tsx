'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus } from 'lucide-react'
import { CircleCheck, Hourglass, InstantBolt as Zap, Moon, ShieldCheck, Sun, type AhoyIcon } from '@/components/icons/ahoyIcons'
import { ISTANBUL_OFFER_UNIT_LABELS, istanbulHourPriceList, istanbulServiceFee, type SerializedBoatDTO } from '@ahoy/shared'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'
import { fetchAvailability, type BlockedRange } from '@/lib/api'
import { checkoutHref, endTimesFor, estimatePrice, hourPricesOf, hourRulesOf, hoursAreValid, startTimesFor, withStartTime } from '@/lib/bookingPrice'
import { formatDayMonth, formatMoney, listingModelLabel, priceUnit } from '@/lib/boatFormat'
import TripPickerModal, { tripIsComplete, type TripValue } from './TripPickerModal'

/**
 * İlan sayfasının rezervasyon durumu. Kart, satır içi müsaitlik takvimi ve
 * üst çubuk aynı state'i paylaşır; bu yüzden state ListingDetail'de tutulur.
 */
export function useBookingState(
  boat: SerializedBoatDTO,
  initialRange?: DateRangeValue,
  initialTimes?: { from: string; to: string } | null,
) {
  const prices = useMemo(() => boat.pricing.filter(p => p.price > 0), [boat.pricing])
  const multiDay = !!initialRange?.start && !!initialRange.end && initialRange.end > initialRange.start
  // Saatler yalnızca tek günlük aramada anlamlı (ana sayfadaki "Tarih ve saat seç").
  const searchTimes = !multiDay && initialRange?.start ? (initialTimes ?? null) : null
  // Aramadan çok günlük tarih geldiyse saatlik olmayan, saat geldiyse saatlik fiyat seçeneğiyle başla.
  const [priceKey, setPriceKey] = useState(() => {
    const preferred = multiDay
      ? prices.find(p => p.listingModelKey !== 'hourly')
      : searchTimes
        ? prices.find(p => p.listingModelKey === 'hourly')
        : undefined
    return (preferred ?? prices[0])?.listingModelKey ?? ''
  })
  const price = prices.find(p => p.listingModelKey === priceKey) ?? prices[0] ?? null
  const hourly = price?.listingModelKey === 'hourly'
  const hours = useMemo(() => (hourly ? hourRulesOf(boat.structuredRules as Record<string, unknown> | null) : null), [hourly, boat.structuredRules])
  const [trip, setTrip] = useState<TripValue>(() => {
    const start = initialRange?.start ?? null
    // Saatlik kiralamada tek gün seçilir.
    const range = start ? { start, end: hourly ? start : (initialRange?.end ?? null) } : { start: null, end: null }
    // Aramadaki saat bu teknenin kurallarına uymuyorsa (ör. en kısa turdan kısa) saat yeniden seçilir.
    const timed = hours && start && searchTimes && hoursAreValid(hours, searchTimes.from, searchTimes.to) ? searchTimes : null
    return { range, guests: 1, startTime: timed?.from ?? null, endTime: timed?.to ?? null }
  })
  const [blocked, setBlocked] = useState<BlockedRange[]>([])

  useEffect(() => {
    fetchAvailability(boat.id).then(setBlocked).catch(() => setBlocked([]))
  }, [boat.id])

  const selectModel = (key: string) => {
    setPriceKey(key)
    setTrip(t => ({ ...t, range: { start: null, end: null }, startTime: null, endTime: null }))
  }

  return { prices, price, hourly, hours, trip, setTrip, blocked, selectModel }
}

export type BookingState = ReturnType<typeof useBookingState>

export interface ListingSection {
  id: string
  label: string
}

interface Props {
  boat: SerializedBoatDTO
  booking: BookingState
  /** Üst çubuktaki bölüm sekmeleri (sayfadaki section id'leri). */
  sections: ListingSection[]
  maxGuests: number
  /** Kaptanın girdiği kapasite; fiyatın yanında "N kişiye kadar grup fiyatı" (yoksa yazılmaz). */
  capacity?: number | null
  approvalLabel: string | null
  cancellationLabel: string | null
  minDuration: string | null
  /** Panel önizlemesinde rezervasyon adımına geçilmez; yerine bu çağrılır. */
  onPreview?: () => void
}

/** Üst çubuğun yüksekliği; sekmeye tıklanınca bölüm bu kadar aşağıda durur. */
const BAR_OFFSET = 78

export default function BookingPanel({ boat, booking, sections, maxGuests, capacity = null, approvalLabel, cancellationLabel, minDuration, onPreview }: Props) {
  const router = useRouter()
  const { prices, price, hourly, hours, trip, setTrip, blocked, selectModel } = booking

  const [calOpen, setCalOpen] = useState(false)
  const [modal, setModal] = useState(false)
  const [topBar, setTopBar] = useState(false)
  const [cardGone, setCardGone] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const calRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement>(null)

  const sectionIds = sections.map(s => s.id).join(',')

  // Galeri geçilince üstte bölüm sekmeleri; kart görünmez olunca sağda fiyat + CTA.
  useEffect(() => {
    setMounted(true)
    const ids = sectionIds ? sectionIds.split(',') : []
    const onScroll = () => {
      const body = document.querySelector('.sh-ld-body') as HTMLElement | null
      setTopBar(!!body && body.getBoundingClientRect().top < 1)
      const card = cardRef.current
      setCardGone(!!card && card.getBoundingClientRect().bottom < BAR_OFFSET + 8)
      let current: string | null = null
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= BAR_OFFSET + 24) current = id
      }
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [sectionIds])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!calRef.current?.contains(e.target as Node)) setCalOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const unit = priceUnit(price?.listingModelKey)
  const rules = boat.structuredRules as Record<string, unknown> | null
  const hourPrices = useMemo(() => hourPricesOf(rules), [rules])
  const packages = useMemo(() => (hourly ? istanbulHourPriceList(rules) : []), [hourly, rules])
  const estimate = useMemo(
    () => estimatePrice(price, trip.range.start, trip.range.end, trip.startTime, trip.endTime, boat.dayPrices, hourPrices),
    [price, trip, boat.dayPrices, hourPrices],
  )
  const fee = useMemo(() => istanbulServiceFee(rules), [rules])
  const feeTotal = (guests: number) => (fee?.amount ? fee.amount * (fee.unit === 'person' ? guests : 1) : 0)
  const ready = tripIsComplete(trip, hours)

  const tripText = (v: TripValue) =>
    v.range.start
      ? hourly
        ? `${formatDayMonth(v.range.start)}${v.startTime && v.endTime ? ` · ${v.startTime}–${v.endTime}` : ''}`
        : `${formatDayMonth(v.range.start)} — ${v.range.end ? formatDayMonth(v.range.end) : '?'}`
      : 'Tarih seçin'

  const goCheckout = (v: TripValue) => {
    if (onPreview) return onPreview()
    router.push(
      checkoutHref(boat.id, {
        start: v.range.start,
        end: v.range.end,
        guests: v.guests,
        model: price?.listingModelKey ?? null,
        startTime: hourly ? v.startTime : null,
        endTime: hourly ? v.endTime : null,
      }),
    )
  }

  const reserve = () => (ready ? goCheckout(trip) : setModal(true))

  const jump = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - BAR_OFFSET + 1, behavior: 'smooth' })
  }

  const priceLine = price ? (
    <p className="sh-bk-price">
      <b>{formatMoney(price.price, price.currency)}</b>
      <span> / {unit}</span>
    </p>
  ) : (
    <p className="sh-bk-price">
      <span>Fiyat için iletişime geç</span>
    </p>
  )

  const facts: { icon: AhoyIcon; text: string }[] = [
    price && {
      icon: price.listingModelKey === 'hourly' || price.listingModelKey === 'daily' ? Sun : Moon,
      text: listingModelLabel(price.listingModelKey, price.listingModelLabel),
    },
    minDuration && { icon: Hourglass, text: `En az ${minDuration}` },
    approvalLabel && { icon: approvalLabel === 'Anında rezervasyon' ? Zap : ShieldCheck, text: approvalLabel },
    cancellationLabel && { icon: CircleCheck, text: cancellationLabel },
  ].filter(Boolean) as { icon: AhoyIcon; text: string }[]

  return (
    <>
      {/* ---------- masaüstü kart ---------- */}
      <aside className="sh-bk-card" aria-label="Rezervasyon" ref={cardRef}>
        <div className="sh-bk-head">
          {priceLine}
          {price && capacity && <span className="sh-bk-group">{capacity} kişiye kadar grup fiyatı</span>}
        </div>
        <p className="sh-bk-sub">Başlangıç fiyatı</p>

        {packages.length > 0 && price && (
          <ul className="sh-bk-hours" aria-label="Süreye özel fiyatlar">
            {packages.map(p => (
              <li key={p.hours}>
                <span>{p.hours} saat</span>
                <b>{formatMoney(p.price, price.currency)}</b>
              </li>
            ))}
          </ul>
        )}

        {prices.length > 1 && (
          <div className="sh-toggle sh-bk-models" role="tablist" aria-label="Kiralama türü">
            {prices.map(p => (
              <button
                key={p.listingModelKey}
                type="button"
                role="tab"
                aria-selected={p.listingModelKey === price?.listingModelKey}
                onClick={() => selectModel(p.listingModelKey)}
              >
                {listingModelLabel(p.listingModelKey, p.listingModelLabel).replace(' kiralama', '')}
              </button>
            ))}
          </div>
        )}

        {facts.length > 0 && (
          <ul className="sh-bk-facts">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        )}

        <div className="sh-bk-box" ref={calRef}>
          <button type="button" className={`sh-bk-dates${hourly ? ' sh-bk-dates--one' : ''}`} onClick={() => setCalOpen(o => !o)} aria-expanded={calOpen}>
            {hourly ? (
              <span>
                <small>Tarih</small>
                <b className={trip.range.start ? '' : 'is-empty'}>{trip.range.start ? formatDayMonth(trip.range.start) : 'Gün seçin'}</b>
              </span>
            ) : (
              <>
                <span>
                  <small>Giriş</small>
                  <b className={trip.range.start ? '' : 'is-empty'}>{trip.range.start ? formatDayMonth(trip.range.start) : 'Tarih ekleyin'}</b>
                </span>
                <span>
                  <small>Çıkış</small>
                  <b className={trip.range.end ? '' : 'is-empty'}>{trip.range.end ? formatDayMonth(trip.range.end) : 'Tarih ekleyin'}</b>
                </span>
              </>
            )}
          </button>
          {calOpen && (
            <div className="sh-pop sh-bk-cal">
              <RangeCalendar
                value={trip.range}
                blocked={blocked}
                single={hourly}
                onChange={range => {
                  setTrip(t => ({ ...t, range }))
                  if (range.start && range.end) setCalOpen(false)
                }}
              />
            </div>
          )}
          {hours && (
            <div className="sh-bk-times">
              <select value={trip.startTime ?? ''} onChange={e => setTrip(t => withStartTime(hours, t, e.target.value || null))} aria-label="Başlangıç saati">
                <option value="">Başlangıç</option>
                {startTimesFor(hours).map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <select value={trip.endTime ?? ''} onChange={e => setTrip(t => ({ ...t, endTime: e.target.value || null }))} aria-label="Bitiş saati">
                <option value="">Bitiş</option>
                {endTimesFor(hours, trip.startTime).map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          )}
          <div className="sh-bk-guests" role="group" aria-label="Misafir sayısı">
            <span>
              <small>Misafir</small>
              <b aria-live="polite">{trip.guests} kişi</b>
            </span>
            <div className="sh-stepper sh-stepper--sm">
              <button type="button" aria-label="Misafir azalt" disabled={trip.guests <= 1} onClick={() => setTrip(t => ({ ...t, guests: t.guests - 1 }))}>
                <Minus size={15} />
              </button>
              <button type="button" aria-label="Misafir arttır" disabled={trip.guests >= maxGuests} onClick={() => setTrip(t => ({ ...t, guests: t.guests + 1 }))}>
                <Plus size={15} />
              </button>
            </div>
          </div>
        </div>

        <button type="button" className="sh-btn sh-btn--navy sh-bk-cta" onClick={reserve}>
          {ready ? 'Rezervasyon yap' : 'Müsaitliği kontrol et'}
        </button>
        <p className="sh-bk-note">Henüz bir ödeme yapmayacaksın.</p>

        {estimate && price && (
          <dl className="sh-bk-sum">
            <div>
              <dt>
                {estimate.unitPrice != null ? `${formatMoney(estimate.unitPrice, price.currency)} × ` : ''}
                {estimate.label}
              </dt>
              <dd>{formatMoney(estimate.total, price.currency)}</dd>
            </div>
            {fee?.charged && (
              <div>
                <dt>
                  Servis ücreti
                  {fee.amount && fee.unit === 'person' ? ` (${ISTANBUL_OFFER_UNIT_LABELS.person})` : ''}
                </dt>
                <dd>{fee.amount ? formatMoney(feeTotal(trip.guests), price.currency) : 'Kaptan bildirir'}</dd>
              </div>
            )}
            <div className="sh-bk-total">
              <dt>Tahmini toplam</dt>
              <dd>{formatMoney(estimate.total + feeTotal(trip.guests), price.currency)}</dd>
            </div>
          </dl>
        )}
      </aside>

      {/* ---------- masaüstü yapışkan üst çubuk: bölüm sekmeleri + (kart kaybolunca) fiyat ve CTA ---------- */}
      {mounted &&
        createPortal(
          <div className={`sh-bk-top${topBar ? ' is-visible' : ''}`} aria-hidden={!topBar}>
            <div className="sh-container sh-bk-top-inner">
              <nav className="sh-bk-tabs" aria-label="İlan bölümleri">
                {sections.map(s => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className={active === s.id ? 'is-active' : undefined}
                    tabIndex={topBar ? 0 : -1}
                    onClick={e => {
                      e.preventDefault()
                      jump(s.id)
                    }}
                  >
                    {s.label}
                  </a>
                ))}
              </nav>
              <div className={`sh-bk-top-cta${cardGone ? ' is-visible' : ''}`} aria-hidden={!cardGone}>
                <span>
                  {priceLine}
                  <small>{ready ? tripText(trip) : 'Tahmini toplam için tarih seç'}</small>
                </span>
                <button type="button" className="sh-btn sh-btn--navy" onClick={reserve} tabIndex={topBar && cardGone ? 0 : -1}>
                  {ready ? 'Rezervasyon yap' : 'Müsaitliği kontrol et'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ---------- mobil alt çubuk: sol blok (fiyat + tarih) da tarih seçiciyi açar ---------- */}
      <div className="sh-bk-bar">
        <button type="button" className="sh-bk-bar-info" onClick={() => setModal(true)} aria-label="Tarih seç">
          <span className="sh-bk-price">
            {price ? (
              <>
                <b>{formatMoney(price.price, price.currency)}</b>
                <span> / {unit}</span>
              </>
            ) : (
              <span>Fiyat için iletişime geç</span>
            )}
          </span>
          <span className="sh-bk-bar-dates">{ready ? tripText(trip) : 'Tarih seç'}</span>
        </button>
        <button type="button" className="sh-btn sh-btn--navy" onClick={() => setModal(true)}>
          Rezervasyon yap
        </button>
      </div>

      <TripPickerModal
        open={modal}
        title={hourly ? 'Gün, saat ve misafir seç' : 'Tarih ve misafir seç'}
        initial={trip}
        hours={hours}
        maxGuests={maxGuests}
        blocked={blocked}
        confirmLabel="Devam et"
        footerNote={v => {
          const e = estimatePrice(price, v.range.start, v.range.end, v.startTime, v.endTime, boat.dayPrices, hourPrices)
          return e && price ? (
            <>
              <b>{formatMoney(e.total + feeTotal(v.guests), price.currency)}</b> · {e.label}
            </>
          ) : (
            tripText(v)
          )
        }}
        onClose={() => setModal(false)}
        onConfirm={v => {
          setTrip(v)
          setModal(false)
          goCheckout(v)
        }}
      />
    </>
  )
}

'use client'

import { useRouter } from '@/i18n/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus } from 'lucide-react'
import { CircleCheck, Hourglass, InstantBolt as Zap, Moon, ShieldCheck, Sun, type AhoyIcon } from '@/components/icons/ahoyIcons'
import { istanbulHourPriceList, istanbulServiceFee, rentalAlternatives, rentalFits, serviceFeeCost, type RentalSearch, type SerializedBoatDTO } from '@ahoy/shared'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'
import { fetchAvailability, type BlockedRange } from '@/lib/api'
import { calendarLimits, checkoutHref, durationLabel, parseDate, estimatePrice, fitTimes, hourPricesOf, hourRulesOf, hoursAreValid, rulesForDay } from '@/lib/bookingPrice'
import { formatDayMonth, formatMoney as money, listingModelLabel, priceUnit, boatText, toISODate } from '@/lib/boatFormat'
import { listingPathOfDetail } from '@/lib/listingUrl'
import TimeRangeField from './TimeRangeField'
import TripPickerModal, { tripIsComplete, type TripValue } from './TripPickerModal'

/** Aranan zaman doluysa önerilen en fazla zaman. */
const MAX_ALTERNATIVES = 4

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
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    fetchAvailability(boat.id)
      .then(setBlocked)
      .catch(() => setBlocked([]))
      .finally(() => setChecked(true))
  }, [boat.id])

  /* Aramadan gelen zaman bu teknede dolu mu; doluysa boş olduğu en yakın zamanlar. */
  const [wanted] = useState<RentalSearch | null>(() => {
    const start = initialRange?.start
    if (!start) return null
    const day = toISODate(start)
    return { start: day, end: initialRange.end ? toISODate(initialRange.end) : day, from: searchTimes?.from, to: searchTimes?.to }
  })
  const missed = useMemo(() => {
    if (!wanted || !checked || prices.length === 0) return null
    const rentable = { rules: boat.structuredRules as Record<string, unknown> | null, models: prices.map(p => p.listingModelKey), taken: blocked }
    return rentalFits(rentable, wanted) ? null : { wanted, alternatives: rentalAlternatives(rentable, wanted, MAX_ALTERNATIVES) }
  }, [wanted, checked, blocked, prices, boat.structuredRules])
  // Dolu zaman kartta seçili kalmasın.
  useEffect(() => {
    if (missed) setTrip(t => ({ ...t, range: { start: null, end: null }, startTime: null, endTime: null }))
  }, [missed])

  const pickAlternative = (a: RentalSearch) => {
    const timed = !!a.from && !!a.to
    // Saatli öneri saatlik fiyatla, çok günlük öneri diğer fiyatla rezerve edilir.
    const wantsHourly = timed ? true : a.start !== a.end ? false : hourly
    if (wantsHourly !== hourly) setPriceKey(prices.find(p => (p.listingModelKey === 'hourly') === wantsHourly)?.listingModelKey ?? priceKey)
    setTrip(t => ({ ...t, range: { start: parseDate(a.start), end: parseDate(a.end) }, startTime: a.from ?? null, endTime: a.to ?? null }))
  }

  // Aramadan gelen saat bu arada dolduysa ya da geçtiyse yeniden seçilir.
  useEffect(() => {
    setTrip(t => fitTimes(t, hours, blocked))
  }, [hours, blocked])

  const selectModel = (key: string) => {
    setPriceKey(key)
    setTrip(t => ({ ...t, range: { start: null, end: null }, startTime: null, endTime: null }))
  }

  return { prices, price, hourly, hours, trip, setTrip, blocked, selectModel, missed, pickAlternative }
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
  instant: boolean
  cancellationLabel: string | null
  minDuration: string | null
  /** Panel önizlemesinde rezervasyon adımına geçilmez; yerine bu çağrılır. */
  onPreview?: () => void
}

/** Üst çubuğun yüksekliği; sekmeye tıklanınca bölüm bu kadar aşağıda durur. */
const BAR_OFFSET = 78

export default function BookingPanel({ boat, booking, sections, maxGuests, capacity = null, approvalLabel, instant, cancellationLabel, minDuration, onPreview }: Props) {
  const t = useTranslations('listing.booking')
  const boatT = useTranslations('boat')
  const listing = useTranslations('listing')
  const trips = useTranslations('trip')
  const locale = useLocale()
  const formatMoney = (amount: number, currency: string) => money(amount, currency, locale)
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

  const unit = priceUnit(price?.listingModelKey, boatT)
  const rules = boat.structuredRules as Record<string, unknown> | null
  const hourPrices = useMemo(() => hourPricesOf(rules), [rules])
  const packages = useMemo(() => (hourly ? istanbulHourPriceList(rules) : []), [hourly, rules])
  const estimate = useMemo(
    () => estimatePrice(price, trip.range.start, trip.range.end, trip.startTime, trip.endTime, boat.dayPrices, hourPrices),
    [price, trip, boat.dayPrices, hourPrices],
  )
  const fee = useMemo(() => istanbulServiceFee(rules), [rules])
  const feeCost = serviceFeeCost(fee, trip.guests)
  const ready = tripIsComplete(trip, hours, blocked)

  const tripText = (v: TripValue) =>
    v.range.start
      ? hourly
        ? `${formatDayMonth(v.range.start, locale)}${v.startTime && v.endTime ? ` · ${v.startTime}–${v.endTime}` : ''}`
        : `${formatDayMonth(v.range.start, locale)} — ${v.range.end ? formatDayMonth(v.range.end, locale) : '?'}`
      : t('chooseDates')

  const goCheckout = (v: TripValue) => {
    if (onPreview) return onPreview()
    router.push(
      checkoutHref(listingPathOfDetail(boat), {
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
      <span>{t('noPrice')}</span>
    </p>
  )

  const facts: { icon: AhoyIcon; text: string }[] = [
    price && {
      icon: price.listingModelKey === 'hourly' || price.listingModelKey === 'daily' ? Sun : Moon,
      text: listingModelLabel(price.listingModelKey, boatT, price.listingModelLabel),
    },
    minDuration && { icon: Hourglass, text: t('min', { duration: minDuration }) },
    approvalLabel && { icon: instant ? Zap : ShieldCheck, text: approvalLabel },
    cancellationLabel && { icon: CircleCheck, text: cancellationLabel },
  ].filter(Boolean) as { icon: AhoyIcon; text: string }[]

  return (
    <>
      {/* ---------- masaüstü kart ---------- */}
      <aside className="sh-bk-card" aria-label={t('label')} ref={cardRef}>
        <div className="sh-bk-head">
          {priceLine}
          {price && capacity && <span className="sh-bk-group">{t('group', { count: capacity })}</span>}
        </div>
        <p className="sh-bk-sub">{t('starting')}</p>
        {fee?.amount && (
          <p className="sh-bk-sub">{t(fee.unit === 'person' ? 'feePerson' : 'feeBooking', { fee: formatMoney(fee.amount, 'TRY') })}</p>
        )}

        {packages.length > 0 && price && (
          <ul className="sh-bk-hours" aria-label={listing('terms.hourPrices')}>
            {packages.map(p => (
              <li key={p.hours}>
                <span>{boatT('duration.hour', { count: p.hours })}</span>
                <b>{formatMoney(p.price, price.currency)}</b>
              </li>
            ))}
          </ul>
        )}

        {prices.length > 1 && (
          <div className="sh-toggle sh-bk-models" role="tablist" aria-label={t('type')}>
            {prices.map(p => (
              <button
                key={p.listingModelKey}
                type="button"
                role="tab"
                aria-selected={p.listingModelKey === price?.listingModelKey}
                onClick={() => selectModel(p.listingModelKey)}
              >
                {boatText(boatT, `modelsShort.${p.listingModelKey}`) ?? listingModelLabel(p.listingModelKey, boatT, p.listingModelLabel)}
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
                <small>{t('date')}</small>
                <b className={trip.range.start ? '' : 'is-empty'}>{trip.range.start ? formatDayMonth(trip.range.start, locale) : trips('chooseDay')}</b>
              </span>
            ) : (
              <>
                <span>
                  <small>{t('checkIn')}</small>
                  <b className={trip.range.start ? '' : 'is-empty'}>{trip.range.start ? formatDayMonth(trip.range.start, locale) : t('addDate')}</b>
                </span>
                <span>
                  <small>{t('checkOut')}</small>
                  <b className={trip.range.end ? '' : 'is-empty'}>{trip.range.end ? formatDayMonth(trip.range.end, locale) : t('addDate')}</b>
                </span>
              </>
            )}
          </button>
          {calOpen && (
            <div className="sh-pop sh-bk-cal">
              <RangeCalendar
                value={trip.range}
                {...calendarLimits(hours, blocked)}
                single={hourly}
                onChange={range => {
                  setTrip(t => fitTimes({ ...t, range }, hours, blocked))
                  if (range.start && range.end) setCalOpen(false)
                }}
              />
            </div>
          )}
          {hours && (
            <TimeRangeField
              hours={rulesForDay(hours, trip.range.start, blocked)}
              startTime={trip.startTime}
              endTime={trip.endTime}
              onChange={times => setTrip(t => ({ ...t, ...times }))}
              onOpen={() => setCalOpen(false)}
            />
          )}
          <div className="sh-bk-guests" role="group" aria-label={t('guestCount')}>
            <span>
              <small>{trips('guest')}</small>
              <b aria-live="polite">{t('guests', { count: trip.guests })}</b>
            </span>
            <div className="sh-stepper sh-stepper--sm">
              <button type="button" aria-label={t('fewer')} disabled={trip.guests <= 1} onClick={() => setTrip(t => ({ ...t, guests: t.guests - 1 }))}>
                <Minus size={15} />
              </button>
              <button type="button" aria-label={t('more')} disabled={trip.guests >= maxGuests} onClick={() => setTrip(t => ({ ...t, guests: t.guests + 1 }))}>
                <Plus size={15} />
              </button>
            </div>
          </div>
        </div>

        <button type="button" className="sh-btn sh-btn--navy sh-bk-cta" onClick={reserve}>
          {t(ready ? 'book' : 'check')}
        </button>
        <p className="sh-bk-note">{t('noPayment')}</p>

        {estimate && price && (
          <dl className="sh-bk-sum">
            <div>
              <dt>
                {estimate.unitPrice != null ? `${formatMoney(estimate.unitPrice, price.currency)} × ` : ''}
                {durationLabel(estimate, boatT)}
              </dt>
              <dd>{formatMoney(estimate.total, price.currency)}</dd>
            </div>
            {fee?.charged && (
              <div>
                <dt>
                  {listing('services.serviceFee')}
                  {fee.amount && fee.unit === 'person' ? ` (${formatMoney(fee.amount, 'TRY')} × ${t('guests', { count: trip.guests })})` : ''}
                </dt>
                <dd>{feeCost > 0 ? formatMoney(feeCost, 'TRY') : listing('services.feeAsk')}</dd>
              </div>
            )}
            <div className="sh-bk-total">
              <dt>{t('total')}</dt>
              <dd>{formatMoney(estimate.total + feeCost, price.currency)}</dd>
            </div>
          </dl>
        )}
      </aside>

      {/* ---------- masaüstü yapışkan üst çubuk: bölüm sekmeleri + (kart kaybolunca) fiyat ve CTA ---------- */}
      {mounted &&
        createPortal(
          <div className={`sh-bk-top${topBar ? ' is-visible' : ''}`} aria-hidden={!topBar}>
            <div className="sh-container sh-bk-top-inner">
              <nav className="sh-bk-tabs" aria-label={t('tabs')}>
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
                  <small>{ready ? tripText(trip) : t('chooseForTotal')}</small>
                </span>
                <button type="button" className="sh-btn sh-btn--navy" onClick={reserve} tabIndex={topBar && cardGone ? 0 : -1}>
                  {t(ready ? 'book' : 'check')}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ---------- mobil alt çubuk: sol blok (fiyat + tarih) da tarih seçiciyi açar ---------- */}
      <div className="sh-bk-bar">
        <button type="button" className="sh-bk-bar-info" onClick={() => setModal(true)} aria-label={t('chooseDate')}>
          <span className="sh-bk-price">
            {price ? (
              <>
                <b>{formatMoney(price.price, price.currency)}</b>
                <span> / {unit}</span>
              </>
            ) : (
              <span>{t('noPrice')}</span>
            )}
          </span>
          <span className="sh-bk-bar-dates">{ready ? tripText(trip) : t('chooseDate')}</span>
        </button>
        <button type="button" className="sh-btn sh-btn--navy" onClick={() => setModal(true)}>
          {t('book')}
        </button>
      </div>

      <TripPickerModal
        open={modal}
        title={trips(hourly ? 'titleHourly' : 'title')}
        initial={trip}
        hours={hours}
        maxGuests={maxGuests}
        blocked={blocked}
        confirmLabel={t('continue')}
        footerNote={v => {
          const e = estimatePrice(price, v.range.start, v.range.end, v.startTime, v.endTime, boat.dayPrices, hourPrices)
          return e && price ? (
            <>
              <b>{formatMoney(e.total + serviceFeeCost(fee, v.guests), price.currency)}</b> · {durationLabel(e, boatT)}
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

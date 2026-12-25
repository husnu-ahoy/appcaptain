'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { ageRangeText } from '@ahoy/shared'
import { CircleCheck, Hourglass, ShieldCheck, type AhoyIcon } from '@/components/icons/ahoyIcons'
import RangeCalendar from '@/components/sh/RangeCalendar'
import { formatDayMonth } from '@/lib/boatFormat'
import { ageGroupsOf, cancellationTitle, durationLabel, isClock, isFreeCancellation, money, priceUnitLabel } from '@/lib/experienceFormat'
import type { ExperienceBooking } from './useExperienceBooking'

/** Tek kişi sayısı: çocuklar da bu sayının içindedir. `count` sayıyı düğmelerin arasına yazar. */
export function GuestStepper({ booking, count = false }: { booking: ExperienceBooking; count?: boolean }) {
  const t = useTranslations('experience.booking')
  const { guests, setGuests, max } = booking
  const label = t('guest')
  return (
    <div className="sh-stepper sh-stepper--sm">
      <button type="button" aria-label={t('decrease', { label })} disabled={guests <= 1} onClick={() => setGuests(guests - 1)}>
        <Minus size={15} />
      </button>
      {count && (
        <span aria-live="polite">
          <b>{guests}</b>
        </span>
      )}
      <button type="button" aria-label={t('increase', { label })} disabled={guests >= max} onClick={() => setGuests(guests + 1)}>
        <Plus size={15} />
      </button>
    </div>
  )
}

/** Takvimin altındaki başlangıç saatleri; deneyimin tek saati varsa sorulmaz. */
export function TimeChoice({ booking, onPick }: { booking: ExperienceBooking; onPick?: () => void }) {
  const t = useTranslations('experience.booking')
  const { times, span, time, setTime } = booking
  if (times.length < 2) return null
  return (
    <div className="sh-xp-times" role="group" aria-label={t('startTime')}>
      <p>{t('startTime')}</p>
      <div className="sh-times-list">
        {times.map(at => (
          <button
            key={at}
            type="button"
            aria-pressed={at === time}
            onClick={() => {
              setTime(at)
              onPick?.()
            }}
          >
            {span(at)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Otelden alınma isteği; kaptan sunuyorsa görünür. */
export function PickupField({ booking, className }: { booking: ExperienceBooking; className: string }) {
  const t = useTranslations('experience')
  const { exp, pickup, setPickup, pickupFee } = booking
  if (!exp.pickupOffered) return null
  return (
    <label className={className}>
      <span>
        <small>{t('booking.pickup')}</small>
        <b>{pickupFee ? t('pickup.fee', { amount: pickupFee }) : t('booking.free')}</b>
      </span>
      <input type="checkbox" checked={pickup} onChange={e => setPickup(e.target.checked)} />
    </label>
  )
}

/**
 * Masaüstündeki rezervasyon kartı: tekne ilanındaki kartın (BookingPanel) aynı parçaları ve stilleri (sh-bk-*).
 * Seçim eksikken düğme seçim penceresini açar, tamamlanınca talebi gönderir.
 */
export default function ExperienceBookingCard({ booking, onChoose }: { booking: ExperienceBooking; onChoose: () => void }) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const { exp, sample, times, date, setDate, time, when, guests, est, price, until, pickup, pickupFee, ready, href } = booking
  const [calOpen, setCalOpen] = useState(false)
  const [told, setTold] = useState(false)
  const calRef = useRef<HTMLDivElement>(null)
  const dateRef = useRef<HTMLButtonElement>(null)
  const amount = (n: number) => money(n, exp.currency, locale)
  const free = isFreeCancellation(exp.cancellationPolicy)

  useEffect(() => {
    if (!calOpen) return
    // Kart ekranın altındayken takvim görünmeyen kısımda açılır: sayfa ona doğru kaydırılır.
    calRef.current?.querySelector('.sh-bk-cal')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    const onDown = (e: MouseEvent) => {
      if (!calRef.current?.contains(e.target as Node)) setCalOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setCalOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [calOpen])
  const closeCal = () => {
    setCalOpen(false)
    dateRef.current?.focus({ preventScroll: true })
  }

  const facts: { icon: AhoyIcon; text: string }[] = [
    { icon: Hourglass, text: durationLabel(exp.durationMinutes, t) },
    { icon: ShieldCheck, text: t('booking.approval') },
    { icon: CircleCheck, text: free ? t('freeCancellation') : cancellationTitle(exp.cancellationPolicy, exp.cancellationPolicyText, t) },
  ]
  const ages = ageGroupsOf(exp)

  return (
    <aside className="sh-bk-card" aria-label={t('booking.label')}>
      <div className="sh-bk-head">
        <p className="sh-bk-price">
          <b>{amount(price)}</b>
          <span> {priceUnitLabel(exp.pricingType, t)}</span>
        </p>
        {exp.pricingType === 'PER_GROUP' && exp.maxParticipants > 0 && <span className="sh-bk-group">{t('booking.group', { count: exp.maxParticipants })}</span>}
      </div>
      <p className="sh-bk-sub">{date ? (est.season ? t('booking.seasonPrice', { season: est.season }) : t('booking.dayPrice')) : t('booking.from')}</p>

      {ages.length > 0 && (
        <ul className="sh-bk-hours">
          {ages.map(g => (
            <li key={g.minAge}>
              <span>{t('booking.ageRange', { ages: ageRangeText(g) })}</span>
              <b>{g.price ? amount(g.price) : t('booking.free')}</b>
            </li>
          ))}
        </ul>
      )}

      <ul className="sh-bk-facts">
        {facts.map(({ icon: Icon, text }) => (
          <li key={text}>
            <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>

      <div className="sh-bk-box" ref={calRef}>
        <button type="button" ref={dateRef} className="sh-bk-dates sh-bk-dates--one" onClick={() => setCalOpen(o => !o)} aria-expanded={calOpen}>
          <span>
            <small>{t(times.length > 0 ? 'booking.dateTime' : 'booking.date')}</small>
            <b className={when ? '' : 'is-empty'}>{when ?? t(times.length > 1 ? 'booking.chooseDayTime' : 'booking.chooseDay')}</b>
          </span>
        </button>
        {calOpen && (
          <div className="sh-pop sh-bk-cal">
            <RangeCalendar
              single
              value={{ start: date, end: date }}
              onChange={range => {
                setDate(range.start)
                // Birden çok saat varsa kutu saat de seçilince kapanır; saat önce seçildiyse günle birlikte.
                if (range.start && (times.length < 2 || (!date && time))) closeCal()
              }}
            />
            <TimeChoice booking={booking} onPick={() => date && closeCal()} />
          </div>
        )}
        <div className="sh-bk-guests" role="group" aria-label={t('booking.guest')}>
          <span>
            <small>{t('booking.guest')}</small>
            <b aria-live="polite">{t('booking.people', { count: guests })}</b>
          </span>
          <GuestStepper booking={booking} />
        </div>
        <PickupField booking={booking} className="sh-bk-guests sh-bk-pickup" />
      </div>
      {booking.minWarning && <p className="sh-bk-warn">{booking.minWarning}</p>}
      {booking.agePrices && <p className="sh-trip-min">{t('booking.agesNote')}</p>}

      {href ? (
        <a className="sh-btn sh-btn--navy sh-bk-cta" href={href} target="_blank" rel="noopener noreferrer">
          {t('booking.book')}
        </a>
      ) : (
        <button type="button" className="sh-btn sh-btn--navy sh-bk-cta" onClick={ready ? () => setTold(true) : onChoose}>
          {t(ready ? 'booking.book' : 'booking.check')}
        </button>
      )}
      <p className={`sh-bk-note${told ? ' is-told' : ''}`} role={told ? 'alert' : undefined}>
        {t(sample ? 'booking.sampleNote' : 'booking.note')}
      </p>

      {date && (
        <dl className="sh-bk-sum">
          {est.lines.map(l => (
            <div key={l.label}>
              <dt>{l.label}</dt>
              <dd>{amount(l.amount)}</dd>
            </div>
          ))}
          {pickup && pickupFee && (
            <div>
              <dt>{t('booking.pickup')}</dt>
              <dd>{t('booking.paidSeparately', { amount: pickupFee })}</dd>
            </div>
          )}
          {(until || free) && (
            <div>
              <dt>{t(until ? 'booking.freeUntil' : 'freeCancellation')}</dt>
              <dd>{until ? `${formatDayMonth(until, locale)}${isClock(booking.time) ? ` ${booking.time}` : ''}` : t('booking.freePassed')}</dd>
            </div>
          )}
          <div className="sh-bk-total">
            <dt>{t('booking.total')}</dt>
            <dd>{amount(est.total)}</dd>
          </div>
        </dl>
      )}
    </aside>
  )
}

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Minus, Plus } from 'lucide-react'
import { ageRangeText } from '@ahoy/shared'
import { ChatBubble, CircleCheck, Hourglass, ShieldCheck, type AhoyIcon } from '@/components/icons/ahoyIcons'
import RangeCalendar from '@/components/sh/RangeCalendar'
import { formatDayMonth } from '@/lib/boatFormat'
import { ageGroupsOf, cancellationTitle, durationLabel, isClock, isFreeCancellation, money, panelValue, priceUnitLabel } from '@/lib/experienceFormat'
import type { ExperienceBooking, GuestRow } from './useExperienceBooking'

/** Yaş gruplarıyla kart ekrana sığmayacak kadar uzarsa tek satır kalır; kişiler seçim penceresinde ayarlanır. */
const MAX_GUEST_ROWS = 2

export function GuestStepper({ row, count = false }: { row: GuestRow; count?: boolean }) {
  const t = useTranslations('experience.booking')
  return (
    <div className="sh-stepper sh-stepper--sm">
      <button type="button" aria-label={t('decrease', { label: row.label })} disabled={row.value <= row.min} onClick={() => row.onChange(row.value - 1)}>
        <Minus size={15} />
      </button>
      {count && (
        <span aria-live="polite">
          <b>{row.value}</b>
        </span>
      )}
      <button type="button" aria-label={t('increase', { label: row.label })} disabled={!row.canAdd} onClick={() => row.onChange(row.value + 1)}>
        <Plus size={15} />
      </button>
    </div>
  )
}

/**
 * Hazır seçeneklerden biri (başlangıç saati, rehberlik dili): tekne kartındaki saat kutusunun görünüşü.
 * Tek seçenek varsa sorulmaz, yalnız yazılır. `side` yanındaki yarım kutudur (bitiş saati ya da süre).
 */
function ChoiceField({
  label,
  heading,
  placeholder,
  value,
  options,
  onPick,
  side,
  wide = false,
  inline,
  onOpen,
}: {
  label: string
  heading: string
  placeholder: string
  value: string | null
  options: { value: string; label: string }[]
  onPick: (value: string) => void
  side?: { label: string; value: string }
  /** Uzun yazılı seçenekler iki sütunda dizilir. */
  wide?: boolean
  /** Pencere içinde seçenekler kutunun altında yer açar; kartta üstte açılan bir kutudadır. */
  inline: boolean
  onOpen?: () => void
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    if (inline) {
      // Telefonda seçenekler pencerenin görünmeyen kısmında açılabilir: oraya kaydırılır.
      panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, inline])

  const text = (
    <span>
      <small>{label}</small>
      <b className={value ? '' : 'is-empty'}>{options.find(o => o.value === value)?.label ?? placeholder}</b>
    </span>
  )

  return (
    <div
      className={`sh-times${inline ? ' sh-times--inline' : ''}${wide ? ' sh-times--wide' : ''}`}
      ref={rootRef}
      onKeyDown={e => {
        if (e.key === 'Escape' && open && !inline) setOpen(false)
      }}
    >
      <div className={`sh-times-row${side ? '' : ' sh-times-row--one'}`}>
        {options.length > 1 ? (
          <button
            type="button"
            ref={buttonRef}
            className={`sh-times-half${open ? ' is-open' : ''}`}
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            onClick={() => {
              if (!open) onOpen?.()
              setOpen(o => !o)
            }}
          >
            {text}
            <ChevronDown size={17} aria-hidden="true" />
          </button>
        ) : (
          <div className="sh-times-half sh-times-half--fixed">{text}</div>
        )}
        {side && (
          <div className="sh-times-half sh-times-half--fixed">
            <span>
              <small>{side.label}</small>
              <b>{side.value}</b>
            </span>
          </div>
        )}
      </div>
      {open && (
        <div className="sh-times-panel" id={id} ref={panelRef} role="group" aria-label={heading}>
          <p>{heading}</p>
          <div className="sh-times-list">
            {options.map(o => (
              <button
                key={o.value}
                type="button"
                aria-pressed={o.value === value}
                onClick={() => {
                  onPick(o.value)
                  setOpen(false)
                  buttonRef.current?.focus()
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Başlangıç saati ve rehberlik dili kutuları; kartta ve seçim penceresinde aynıdır. */
export function ChoiceFields({ booking, inline = false, onOpen }: { booking: ExperienceBooking; inline?: boolean; onOpen?: () => void }) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const { exp, times, time, setTime, ends, language, setLanguage } = booking
  const length = exp.durationMinutes > 0 ? { label: t('booking.length'), value: durationLabel(exp.durationMinutes, t) } : undefined
  return (
    <>
      {times.length > 0 && (
        <ChoiceField
          label={t('booking.start')}
          heading={t('booking.startTime')}
          placeholder={t('booking.chooseTime')}
          value={time}
          options={times.map(v => ({ value: v, label: v }))}
          onPick={setTime}
          side={ends ? { label: t('booking.end'), value: ends } : length}
          wide={!times.every(isClock)}
          inline={inline}
          onOpen={onOpen}
        />
      )}
      {exp.languages.length > 1 && (
        <ChoiceField
          label={t('booking.language')}
          heading={t('booking.language')}
          placeholder={t('booking.chooseLanguage')}
          value={language}
          options={exp.languages.map(v => ({ value: v, label: panelValue(v, t, locale) }))}
          onPick={setLanguage}
          wide
          inline={inline}
          onOpen={onOpen}
        />
      )}
    </>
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
  const { exp, sample, date, setDate, guests, est, price, until, pickup, pickupFee, ready, href } = booking
  const [calOpen, setCalOpen] = useState(false)
  const [told, setTold] = useState(false)
  const calRef = useRef<HTMLDivElement>(null)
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

  const facts: { icon: AhoyIcon; text: string }[] = [
    { icon: Hourglass, text: durationLabel(exp.durationMinutes, t) },
    ...(exp.languages.length === 1 ? [{ icon: ChatBubble, text: panelValue(exp.languages[0]!, t, locale) }] : []),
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
        <button type="button" className="sh-bk-dates sh-bk-dates--one" onClick={() => setCalOpen(o => !o)} aria-expanded={calOpen}>
          <span>
            <small>{t('booking.date')}</small>
            <b className={date ? '' : 'is-empty'}>{date ? formatDayMonth(date, locale) : t('booking.chooseDay')}</b>
          </span>
        </button>
        {calOpen && (
          <div className="sh-pop sh-bk-cal">
            <RangeCalendar
              single
              value={{ start: date, end: date }}
              onChange={range => {
                setDate(range.start)
                if (range.start) setCalOpen(false)
              }}
            />
          </div>
        )}
        <ChoiceFields booking={booking} onOpen={() => setCalOpen(false)} />
        {guests.length > MAX_GUEST_ROWS ? (
          <button type="button" className="sh-times-half" onClick={onChoose} aria-haspopup="dialog">
            <span>
              <small>{t('booking.guest')}</small>
              <b>{t('booking.people', { count: booking.total })}</b>
            </span>
            <ChevronDown size={17} aria-hidden="true" />
          </button>
        ) : (
          guests.map(row => (
            <div key={row.key} className="sh-bk-guests" role="group" aria-label={row.label}>
              <span>
                <small>{row.label}</small>
                <b aria-live="polite">{t('booking.people', { count: row.value })}</b>
              </span>
              <GuestStepper row={row} />
            </div>
          ))
        )}
        <PickupField booking={booking} className="sh-bk-guests sh-bk-pickup" />
      </div>
      {booking.minWarning && <p className="sh-bk-warn">{booking.minWarning}</p>}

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

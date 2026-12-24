'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Minus, Plus, X } from 'lucide-react'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'
import type { BlockedRange } from '@/lib/api'
import { calendarLimits, fitTimes, hoursAreValid, rulesForDay, type HourRules } from '@/lib/bookingPrice'
import { formatDayMonth } from '@/lib/boatFormat'
import TimeRangeField from './TimeRangeField'

export interface TripValue {
  range: DateRangeValue
  guests: number
  startTime: string | null
  endTime: string | null
}

interface Props {
  open: boolean
  title?: string
  initial: TripValue
  /** Saatlik kiralamada saat kuralları; günlük ve haftalıkta null. */
  hours: HourRules | null
  maxGuests: number
  blocked: BlockedRange[]
  confirmLabel: string
  footerNote?: (v: TripValue) => React.ReactNode
  onClose: () => void
  onConfirm: (v: TripValue) => void
}

export function tripIsComplete(v: TripValue, hours: HourRules | null, blocked: readonly BlockedRange[]): boolean {
  if (!v.range.start || !v.range.end) return false
  if (hours) return hoursAreValid(rulesForDay(hours, v.range.start, blocked), v.startTime, v.endTime)
  return true
}

export default function TripPickerModal({ open, title, initial, hours, maxGuests, blocked, confirmLabel, footerNote, onClose, onConfirm }: Props) {
  const t = useTranslations('trip')
  const common = useTranslations('common')
  const locale = useLocale()
  const hourly = !!hours
  const heading = title ?? t(hourly ? 'titleHourly' : 'title')
  const [v, setV] = useState<TripValue>(initial)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setV(initial)
      setError('')
    }
    // açılışta dışarıdaki değerle eşitle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  const confirm = () => {
    if (!v.range.start || !v.range.end) return setError(t(hourly ? 'errorDay' : 'errorDates'))
    if (!tripIsComplete(v, hours, blocked)) return setError(t('errorTimes'))
    onConfirm(v)
  }

  const summary = v.range.start
    ? hourly
      ? `${formatDayMonth(v.range.start, locale)}${v.startTime && v.endTime ? ` · ${v.startTime}–${v.endTime}` : ''}`
      : `${formatDayMonth(v.range.start, locale)} — ${v.range.end ? formatDayMonth(v.range.end, locale) : t('chooseEnd')}`
    : hourly
      ? t('chooseDay')
      : t('chooseStart')

  return createPortal(
    <div className="sh-modal-overlay" onClick={onClose}>
      <div className="sh-modal sh-trip" role="dialog" aria-modal="true" aria-label={heading} onClick={e => e.stopPropagation()}>
        <header className="sh-trip-head">
          <h2>{heading}</h2>
          <button type="button" className="sh-icon-btn" onClick={onClose} aria-label={common('close')}>
            <X size={20} />
          </button>
        </header>

        <div className="sh-modal-body">
          <div className="sh-trip-row">
            <span>
              <b>{t('guest')}</b>
              <small>{t('maxGuests', { count: maxGuests })}</small>
            </span>
            <div className="sh-stepper sh-stepper--sm">
              <button type="button" aria-label={t('decrease')} disabled={v.guests <= 1} onClick={() => setV(s => ({ ...s, guests: s.guests - 1 }))}>
                <Minus size={15} />
              </button>
              <span>
                <b>{v.guests}</b>
              </span>
              <button type="button" aria-label={t('increase')} disabled={v.guests >= maxGuests} onClick={() => setV(s => ({ ...s, guests: s.guests + 1 }))}>
                <Plus size={15} />
              </button>
            </div>
          </div>

          <p className="sh-trip-label">{summary}</p>
          <RangeCalendar value={v.range} {...calendarLimits(hours, blocked)} single={hourly} onChange={range => setV(s => fitTimes({ ...s, range }, hours, blocked))} />

          {hours && (
            <>
              <TimeRangeField inline hours={rulesForDay(hours, v.range.start, blocked)} startTime={v.startTime} endTime={v.endTime} onChange={times => setV(s => ({ ...s, ...times }))} />
              {hours.minHours && <p className="sh-trip-min">{t('minTour', { count: hours.minHours })}</p>}
            </>
          )}

          {error && (
            <p className="sh-form-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <footer className="sh-modal-foot">
          <span className="sh-modal-foot-info">{footerNote ? footerNote(v) : summary}</span>
          <button type="button" className="sh-btn sh-btn--navy" onClick={confirm}>
            {confirmLabel} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, X } from 'lucide-react'
import RangeCalendar from '@/components/sh/RangeCalendar'
import { money } from '@/lib/experienceFormat'
import { GuestStepper, PickupField, TimeChoice } from './ExperienceBookingCard'
import type { ExperienceBooking } from './useExperienceBooking'

/**
 * Gün, saat ve misafir seçimi: tekne ilanındaki pencerenin (TripPickerModal) aynı görünüşü ve sırası.
 * Telefonda rezervasyon buradan yapılır; seçim tamamlanınca "Devam et" talebi gönderir.
 */
export default function ExperienceTripModal({ booking, onClose }: { booking: ExperienceBooking; onClose: () => void }) {
  const t = useTranslations('experience')
  const common = useTranslations('common')
  const locale = useLocale()
  const { exp, sample, times, date, setDate, guests, max, est, when, href } = booking
  const [tried, setTried] = useState(false)
  const heading = t(times.length > 0 ? 'booking.pickTitle' : 'booking.pickTitleDay')

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const error = !tried ? null : !date ? t('booking.errorDay') : !booking.ready ? t('booking.errorTime') : sample ? t('booking.sampleNote') : null
  const next = (
    <>
      {t('booking.continue')} <ArrowRight size={18} aria-hidden="true" />
    </>
  )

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
              <b>{t('booking.guest')}</b>
              <small>{exp.minParticipants > 1 ? t('booking.maxMin', { max, min: exp.minParticipants }) : t('booking.max', { max })}</small>
            </span>
            <GuestStepper booking={booking} count />
          </div>
          {booking.minWarning && <p className="sh-trip-min">{booking.minWarning}</p>}

          {booking.agePrices && <p className="sh-trip-min">{t('booking.agesNote')}</p>}

          <p className="sh-trip-label">{when ?? t(times.length > 1 ? 'booking.chooseDayTime' : 'booking.chooseDay')}</p>
          <RangeCalendar single value={{ start: date, end: date }} onChange={range => setDate(range.start)} />
          <TimeChoice booking={booking} />
          <PickupField booking={booking} className="sh-bk-guests sh-bk-pickup sh-bk-pickup--box" />
          {!(error && booking.ready) && <p className="sh-trip-min">{t(sample ? 'booking.sampleNote' : 'booking.note')}</p>}

          {error && (
            <p className="sh-form-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <footer className="sh-modal-foot">
          <span className="sh-modal-foot-info">
            {date ? (
              <>
                <b>{money(est.total, exp.currency, locale)}</b> · {t('booking.people', { count: guests })}
              </>
            ) : (
              t('booking.chooseDate')
            )}
          </span>
          {href ? (
            <a className="sh-btn sh-btn--navy" href={href} target="_blank" rel="noopener noreferrer" onClick={onClose}>
              {next}
            </a>
          ) : (
            <button type="button" className="sh-btn sh-btn--navy" onClick={() => setTried(true)}>
              {next}
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  )
}

'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'

export type SearchMode = 'rental' | 'experience'

interface Props {
  mode: SearchMode
  onMode: (m: SearchMode) => void
  location: string
  onLocation: (v: string) => void
  range: DateRangeValue
  onRange: (v: DateRangeValue) => void
  dateText: string | null
  suggestions: { label: string; sub: string }[]
  onClose: () => void
  /** Tarih verilirse seçili tarih yerine o kullanılır ("Atla": tarihsiz arama). */
  onSubmit: (range?: DateRangeValue) => void
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Bu hafta sonu: cumartesi–pazar; bugün pazarsa yalnız bugün. */
function weekend(today: Date): DateRangeValue {
  if (today.getDay() === 0) return { start: today, end: today }
  const saturday = addDays(today, 6 - today.getDay())
  return { start: saturday, end: addDays(saturday, 1) }
}

/**
 * Telefonda header'daki "Nereye? | Ne zaman?" çubuğundan açılan tam ekran arama: üstte arama kartı,
 * altında önce önerilen yerler, yer seçilince takvim. Esc ve geri oku kapatır; sayfa arkada kaymaz.
 */
export default function PhoneSearch({ mode, onMode, location, onLocation, range, onRange, dateText, suggestions, onClose, onSubmit }: Props) {
  const t = useTranslations('nav')
  const [step, setStep] = useState<'location' | 'date'>('location')
  // Hızlı seçimde takvim yeniden kurulur ki seçilen günün ayını göstersin.
  const [calendarKey, setCalendarKey] = useState(0)
  const single = mode === 'experience' // deneyimde tek gün seçilir

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
      opener?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    // Ekran genişleyince (telefon yan çevrilince) masaüstü araması devralır.
    const wide = window.matchMedia('(min-width: 861px)')
    document.addEventListener('keydown', onKey)
    wide.addEventListener('change', onClose)
    return () => {
      document.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onClose)
    }
  }, [onClose])

  const quickPick = (v: DateRangeValue) => {
    onRange(single ? { start: v.start, end: v.start } : v)
    setCalendarKey(k => k + 1)
  }
  const today = addDays(new Date(), 0) // saati sıfırlanmış bugün
  const tomorrow = addDays(today, 1)

  return createPortal(
    <div className="sh-ps" role="dialog" aria-modal="true" aria-label={mode === 'rental' ? t('searchBoats') : t('searchExperiences')}>
      <form
        className="sh-ps-card"
        role="search"
        onSubmit={e => {
          e.preventDefault()
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur() // klavye kapansın
          setStep('date')
        }}
      >
        <div className="sh-ps-modes" role="group" aria-label={t('searchType')}>
          {(
            [
              ['rental', t('boatRental')],
              ['experience', t('experiences')],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={mode === key} onClick={() => onMode(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className={`sh-ps-where${step === 'location' ? ' is-active' : ''}`}>
          <button type="button" className="sh-ps-back" onClick={onClose} aria-label={t('closeSearch')}>
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <input
            autoFocus
            value={location}
            onChange={e => onLocation(e.target.value)}
            onFocus={() => setStep('location')}
            placeholder={t('whereShort')}
            aria-label={t('where')}
            autoComplete="off"
            enterKeyHint="next"
          />
        </div>
        <button type="button" className={`sh-ps-when${step === 'date' ? ' is-active' : ''}`} aria-expanded={step === 'date'} onClick={() => setStep('date')}>
          <CalendarDays size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>{dateText ?? t('whenShort')}</span>
        </button>
      </form>

      {step === 'location' ? (
        <div className="sh-ps-list">
          {suggestions.length > 0 && <p>{t('suggested')}</p>}
          {suggestions.map(s => (
            <button
              key={s.label}
              type="button"
              className="sh-pop-item sh-nsb-sug"
              onClick={() => {
                onLocation(s.label)
                setStep('date')
              }}
            >
              <span className="sh-nsb-sug-ico" aria-hidden="true">
                <MapPin size={20} strokeWidth={1.8} />
              </span>
              <span>
                <b>{s.label}</b>
                <span>{s.sub}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <section className="sh-ps-date" aria-label={t('when')}>
          <div className="sh-ps-date-body">
            <h2>{t('whenShort')}</h2>
            <div className="sh-ps-quick">
              <button type="button" onClick={() => quickPick({ start: tomorrow, end: tomorrow })}>
                {t('tomorrow')}
              </button>
              <button type="button" onClick={() => quickPick(weekend(today))}>
                {t('thisWeekend')}
              </button>
            </div>
            <RangeCalendar key={calendarKey} single={single} value={range} onChange={onRange} />
          </div>
          <footer className="sh-ps-foot">
            <button type="button" className="sh-ps-skip" onClick={() => onSubmit({ start: null, end: null })}>
              {t('skip')}
            </button>
            <button type="button" className="sh-btn sh-btn--navy" onClick={() => onSubmit()}>
              {t('search')}
            </button>
          </footer>
        </section>
      )}
    </div>,
    document.body,
  )
}

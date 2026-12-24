'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { endTimesFor, startTimesFor, withStartTime, type HourRules } from '@/lib/bookingPrice'

interface Times {
  startTime: string | null
  endTime: string | null
}

interface Props {
  /** Seçilen günün kuralları (bookingPrice.rulesForDay). */
  hours: HourRules
  startTime: string | null
  endTime: string | null
  onChange: (times: Times) => void
  /** Pencere içinde saatler kutunun altında yer açar; kartta üstte açılan bir kutudadır. */
  inline?: boolean
  onOpen?: () => void
}

/**
 * Saatlik kiralamada başlangıç ve bitiş saati: iki kutu, altında düğme düğme saatler.
 * Başlangıç seçilince bitiş saatleri kendiliğinden açılır.
 */
export default function TimeRangeField({ hours, startTime, endTime, onChange, inline = false, onOpen }: Props) {
  const t = useTranslations('trip')
  const [open, setOpen] = useState<'start' | 'end' | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const startRef = useRef<HTMLButtonElement>(null)
  const endRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  // Telefonda saatler pencerenin görünmeyen kısmında açılabilir: oraya kaydırılır.
  useEffect(() => {
    if (open && inline) panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [open, inline])

  useEffect(() => {
    if (!open || inline) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, inline])

  // Bitiş saatleri başlangıca bağlı: başlangıç yokken önce o sorulur.
  const toggle = (which: 'start' | 'end') => {
    const next = which === 'end' && !startTime ? 'start' : which
    if (open !== next) onOpen?.()
    setOpen(o => (o === next ? null : next))
  }

  const pick = (time: string) => {
    if (open === 'start') {
      const next = withStartTime(hours, { startTime, endTime }, time)
      onChange({ startTime: next.startTime, endTime: next.endTime })
      setOpen(next.endTime ? null : 'end')
      ;(next.endTime ? startRef : endRef).current?.focus()
    } else {
      onChange({ startTime, endTime: time })
      setOpen(null)
      endRef.current?.focus()
    }
  }

  const options = open === 'start' ? startTimesFor(hours) : open === 'end' ? endTimesFor(hours, startTime) : []
  const selected = open === 'start' ? startTime : endTime

  const half = (which: 'start' | 'end', label: string, value: string | null) => (
    <button
      type="button"
      ref={which === 'start' ? startRef : endRef}
      className={`sh-times-half${open === which ? ' is-open' : ''}`}
      aria-expanded={open === which}
      onClick={() => toggle(which)}
    >
      <span>
        <small>{label}</small>
        <b className={value ? '' : 'is-empty'}>
          {value ?? t('chooseTime')}
          {which === 'end' && value && startTime && value <= startTime ? ` (${t('nextDay')})` : ''}
        </b>
      </span>
      <ChevronDown size={17} aria-hidden="true" />
    </button>
  )

  return (
    <div
      className={`sh-times${inline ? ' sh-times--inline' : ''}`}
      ref={rootRef}
      onKeyDown={e => {
        if (e.key === 'Escape' && open && !inline) setOpen(null)
      }}
    >
      <div className="sh-times-row">
        {half('start', t('start'), startTime)}
        {half('end', t('end'), endTime)}
      </div>
      {open && (
        <div className="sh-times-panel" ref={panelRef} role="group" aria-label={t(open === 'start' ? 'startTime' : 'endTime')}>
          <p>{t(options.length === 0 ? 'noTimes' : open === 'start' ? 'startTime' : 'endTime')}</p>
          <div className="sh-times-list">
            {options.map(time => (
              <button key={time} type="button" aria-pressed={time === selected} onClick={() => pick(time)}>
                {time}
                {open === 'end' && startTime && time <= startTime && <small>{t('nextDay')}</small>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

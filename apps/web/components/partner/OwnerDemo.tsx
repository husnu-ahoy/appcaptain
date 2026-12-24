'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import { Check, X } from 'lucide-react'
import { CalendarDays, Guests, Hourglass } from '@/components/icons/ahoyIcons'

const days = (t: Translate<'owners'>) => [t('days1'), t('days2'), t('days3'), t('days4'), t('days5'), t('days6'), t('days7')]
/** 6–19 Temmuz 2026: pazartesiden başlar. */
const DATES = Array.from({ length: 14 }, (_, i) => i + 6)
const REQUEST_DAY = 11

type Answer = 'wait' | 'yes' | 'no'

/**
 * Dokunulabilen örnek: talebi yanıtla, takvimde gün kapat. Gerçek bir hesaba bağlı değildir ("Örnek görünüm" yazar);
 * davranış Kaptan Paneli'ndekiyle aynıdır (onayla/reddet, kapalı güne talep gelmez).
 */
export default function OwnerDemo() {
  const t = useTranslations('owners')
  const [answer, setAnswer] = useState<Answer>('wait')
  const [closed, setClosed] = useState<number[]>([8, 16])
  const toggle = (d: number) => setClosed(prev => (prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]))

  return (
    <div className="sh-to-demo" role="group" aria-label={t('captainPanelSampleView')}>
      <p className="sh-to-demo-tag">{t('sampleViewTapTry')}</p>

      <div className="sh-to-card">
        <p className="sh-to-card-top" aria-live="polite">
          <b>{t('bookingRequest')}</b>
          <span className={`sh-to-state sh-to-state--${answer}`}>{answer === 'wait' ? t('awaitingReply') : answer === 'yes' ? t('approved') : t('declined')}</span>
        </p>
        <ul>
          <li>
            <CalendarDays size={22} /> {t('saturday11July')}
          </li>
          <li>
            <Hourglass size={22} /> 14.00–18.00
          </li>
          <li>
            <Guests size={22} /> {t('n6Guests')}
          </li>
        </ul>
        <div className="sh-to-card-act">
          {answer === 'wait' ? (
            <>
              <button type="button" className="sh-btn sh-btn--navy" onClick={() => setAnswer('yes')}>
                <Check size={17} strokeWidth={2.4} aria-hidden="true" /> {t('approve')}
              </button>
              <button type="button" className="sh-btn sh-btn--white" onClick={() => setAnswer('no')}>
                <X size={17} strokeWidth={2.4} aria-hidden="true" /> {t('decline')}
              </button>
            </>
          ) : (
            <button type="button" className="sh-btn sh-btn--white" onClick={() => setAnswer('wait')}>
              {t('startAgain')}
            </button>
          )}
        </div>
      </div>

      <div className="sh-to-card">
        <p className="sh-to-card-top">
          <b>{t('calendar')}</b>
          <span className="sh-to-card-note">{t('july')}</span>
        </p>
        <div className="sh-to-cal">
          {days(t).map(d => (
            <span key={d} aria-hidden="true">
              {d}
            </span>
          ))}
          {DATES.map(d => {
            const booked = d === REQUEST_DAY && answer === 'yes'
            const off = closed.includes(d)
            const day = booked ? t('demo.dayBooked', { d }) : off ? t('demo.dayClosed', { d }) : t('demo.dayOpen', { d })
            return (
              <button
                key={d}
                type="button"
                className={booked ? 'is-booked' : undefined}
                aria-pressed={off}
                disabled={booked}
                aria-label={day}
                onClick={() => toggle(d)}
              >
                {d}
              </button>
            )
          })}
        </div>
        <p className="sh-to-legend" aria-hidden="true">
          <span>
            <i /> {t('open')}
          </span>
          <span>
            <i className="is-off" /> {t('closed')}
          </span>
          <span>
            <i className="is-booked" /> {t('booked')}
          </span>
        </p>
      </div>
    </div>
  )
}

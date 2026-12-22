'use client'

import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { CalendarDays, Guests, Hourglass } from '@/components/icons/ahoyIcons'

const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
/** 6–19 Temmuz 2026: pazartesiden başlar. */
const DATES = Array.from({ length: 14 }, (_, i) => i + 6)
const REQUEST_DAY = 11

type Answer = 'wait' | 'yes' | 'no'

/**
 * Dokunulabilen örnek: talebi yanıtla, takvimde gün kapat. Gerçek bir hesaba bağlı değildir ("Örnek görünüm" yazar);
 * davranış Kaptan Paneli'ndekiyle aynıdır (onayla/reddet, kapalı güne talep gelmez).
 */
export default function OwnerDemo() {
  const [answer, setAnswer] = useState<Answer>('wait')
  const [closed, setClosed] = useState<number[]>([8, 16])
  const toggle = (d: number) => setClosed(prev => (prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]))

  return (
    <div className="sh-to-demo" role="group" aria-label="Kaptan Paneli, örnek görünüm">
      <p className="sh-to-demo-tag">Örnek görünüm, dokunup dene</p>

      <div className="sh-to-card">
        <p className="sh-to-card-top" aria-live="polite">
          <b>Rezervasyon talebi</b>
          <span className={`sh-to-state sh-to-state--${answer}`}>{answer === 'wait' ? 'Yanıtını bekliyor' : answer === 'yes' ? 'Onaylandı' : 'Reddedildi'}</span>
        </p>
        <ul>
          <li>
            <CalendarDays size={22} /> 11 Temmuz Cumartesi
          </li>
          <li>
            <Hourglass size={22} /> 14.00–18.00
          </li>
          <li>
            <Guests size={22} /> 6 misafir
          </li>
        </ul>
        <div className="sh-to-card-act">
          {answer === 'wait' ? (
            <>
              <button type="button" className="sh-btn sh-btn--navy" onClick={() => setAnswer('yes')}>
                <Check size={17} strokeWidth={2.4} aria-hidden="true" /> Onayla
              </button>
              <button type="button" className="sh-btn sh-btn--white" onClick={() => setAnswer('no')}>
                <X size={17} strokeWidth={2.4} aria-hidden="true" /> Reddet
              </button>
            </>
          ) : (
            <button type="button" className="sh-btn sh-btn--white" onClick={() => setAnswer('wait')}>
              Başa al
            </button>
          )}
        </div>
      </div>

      <div className="sh-to-card">
        <p className="sh-to-card-top">
          <b>Takvim</b>
          <span className="sh-to-card-note">Temmuz</span>
        </p>
        <div className="sh-to-cal">
          {DAYS.map(d => (
            <span key={d} aria-hidden="true">
              {d}
            </span>
          ))}
          {DATES.map(d => {
            const booked = d === REQUEST_DAY && answer === 'yes'
            const off = closed.includes(d)
            return (
              <button
                key={d}
                type="button"
                className={booked ? 'is-booked' : undefined}
                aria-pressed={off}
                disabled={booked}
                aria-label={`${d} Temmuz, ${booked ? 'dolu' : off ? 'kapalı' : 'açık'}`}
                onClick={() => toggle(d)}
              >
                {d}
              </button>
            )
          })}
        </div>
        <p className="sh-to-legend" aria-hidden="true">
          <span>
            <i /> Açık
          </span>
          <span>
            <i className="is-off" /> Kapalı
          </span>
          <span>
            <i className="is-booked" /> Dolu
          </span>
        </p>
      </div>
    </div>
  )
}

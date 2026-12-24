'use client'

import { useLocale, useTranslations } from 'next-intl'
import { CircleCheck, Clock3, Info, Languages, MapPin } from 'lucide-react'
import type { ExperienceDTO } from '@ahoy/shared'
import { SUPPORT } from '@/lib/account'
import { formatLongDate } from '@/lib/boatFormat'
import {
  cancellationTitle,
  durationLabel,
  estimate,
  formatDayTime,
  freeCancelUntil,
  isFreeCancellation,
  meetingTimes,
  money,
  panelValue,
  partySize,
  pickupText,
  startAt,
  type Party,
} from '@/lib/experienceFormat'
import { partyText } from './ExperienceBookingCard'

interface Props {
  exp: ExperienceDTO
  sample: boolean
  party: Party
  date: Date
  language: string | null
  time: string | null
  setTime: (t: string) => void
  pickup: boolean
  setPickup: (v: boolean) => void
  onEdit: () => void
}

const isClock = (t: string | null | undefined) => !!t && /^\d{2}:\d{2}$/.test(t)

/**
 * "Uygunluk durumu"ndan sonra açılan seçim paneli (GetYourGuide'daki seçenek kartı):
 * başlangıç saati, otelden alınma, tahmini tutar ve ücretsiz iptal süresi. Deneyimler
 * için çevrimiçi rezervasyon olmadığından talep WhatsApp destek hattına hazır mesajla gider.
 */
export default function ExperienceAvailability({ exp, sample, party, date, language, time, setTime, pickup, setPickup, onEdit }: Props) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const times = meetingTimes(exp.meetingTime)
  const selected = time && times.includes(time) ? time : times[0] ?? null
  const clock = isClock(selected)
  const est = estimate(exp, party, date, t, locale)
  const until = freeCancelUntil(exp, startAt(date, clock ? selected : null))
  const total = partySize(party)
  const underMin = exp.minParticipants > 1 && total < exp.minParticipants
  const fields = [...exp.customerInfoFields].sort((a, b) => a.sortOrder - b.sortOrder)
  const guide = language ? panelValue(language, t, locale) : null
  const pickupFee = exp.pickupFee ? money(exp.pickupFee, exp.currency, locale) : null
  const who = partyText(exp, party, t)

  const message = [
    t('availability.message.intro', { title: exp.title }),
    t('availability.message.date', { date: `${formatLongDate(date, locale)}${clock ? `, ${selected}` : ''}` }),
    t('availability.message.people', { who }),
    guide ? t('availability.message.language', { language: guide }) : null,
    exp.pickupOffered ? t(pickup ? 'availability.message.pickupYes' : 'availability.message.pickupNo') : null,
    t('availability.message.total', { amount: money(est.total, exp.currency, locale) }),
    ...fields.map(f => `${f.label}: `),
  ]
    .filter(Boolean)
    .join('\n')
  const whatsappHref = `${SUPPORT.whatsapp.href}?text=${encodeURIComponent(message)}`

  const cancelLine = until ? (
    <p className="sh-xa-cancel is-ok">
      <CircleCheck size={18} strokeWidth={2} aria-hidden="true" /> {t('availability.until', { date: formatDayTime(until, clock, locale) })}
    </p>
  ) : isFreeCancellation(exp.cancellationPolicy) ? (
    <p className="sh-xa-cancel">
      <Info size={18} strokeWidth={2} aria-hidden="true" /> {t('availability.late')}
    </p>
  ) : (
    <p className="sh-xa-cancel">
      <Info size={18} strokeWidth={2} aria-hidden="true" /> {cancellationTitle(exp.cancellationPolicy, exp.cancellationPolicyText, t)}
    </p>
  )

  return (
    <section id="uygunluk" className="sh-xa" aria-labelledby="xa-title" tabIndex={-1}>
      <header className="sh-xa-head">
        <div>
          <h2 id="xa-title">{t('availability.title')}</h2>
          <p>
            {formatDayTime(date, false, locale)} · {who}
            {guide ? ` · ${guide}` : ''}
          </p>
        </div>
        <button type="button" className="sh-xa-edit" onClick={onEdit}>
          {t('availability.change')}
        </button>
      </header>

      <div className="sh-xa-opt">
        <div className="sh-xa-main">
          <h3>{exp.title}</h3>
          <ul className="sh-xa-facts">
            <li>
              <Clock3 size={17} strokeWidth={1.9} aria-hidden="true" /> {durationLabel(exp.durationMinutes, t)}
            </li>
            {guide && (
              <li>
                <Languages size={17} strokeWidth={1.9} aria-hidden="true" /> {t('availability.guide', { language: guide })}
              </li>
            )}
            {exp.meetingPoint && (
              <li>
                <MapPin size={17} strokeWidth={1.9} aria-hidden="true" /> {t('availability.meeting', { place: exp.meetingPoint })}
              </li>
            )}
          </ul>

          {times.length > 0 && (
            <div className="sh-xa-times">
              <p id="xa-times-label">{t('availability.startTime')}</p>
              <div role="radiogroup" aria-labelledby="xa-times-label">
                {times.map(t => (
                  <button key={t} type="button" role="radio" aria-checked={t === selected} className={`sh-xa-time${t === selected ? ' is-on' : ''}`} onClick={() => setTime(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {exp.pickupOffered && (
            <label className="sh-xa-pickup">
              <input type="checkbox" checked={pickup} onChange={e => setPickup(e.target.checked)} />
              <span>
                <b>{t('availability.pickup')}</b>
                <small>
                  {pickupText(exp, t) ?? t('availability.pickupAsk')}
                  {` · ${pickupFee ? t('pickup.fee', { amount: pickupFee }) : t('pickup.free')}`}
                </small>
              </span>
            </label>
          )}

          {cancelLine}
        </div>

        <div className="sh-xa-side">
          <dl className="sh-xa-lines">
            {est.lines.map(l => (
              <div key={l.label}>
                <dt>{l.label}</dt>
                <dd>{money(l.amount, exp.currency, locale)}</dd>
              </div>
            ))}
          </dl>
          <div className="sh-xa-total">
            <span>{t('availability.total')}</span>
            <b>{money(est.total, exp.currency, locale)}</b>
          </div>
          {est.season && <p className="sh-xa-small">{t('availability.season', { season: est.season })}</p>}
          {exp.pickupOffered && pickup && pickupFee && (
            <p className="sh-xa-small">{t('availability.pickupNote', { amount: pickupFee })}</p>
          )}
          {underMin && <p className="sh-xa-warn">{t('availability.min', { count: exp.minParticipants })}</p>}
          {sample ? (
            <button type="button" className="sh-xa-cta" disabled>
              {t('sample')}
            </button>
          ) : (
            <a className="sh-xa-cta" href={whatsappHref} target="_blank" rel="noopener noreferrer">
              {t('availability.send')}
            </a>
          )}
          <p className="sh-xa-note">
            {t(sample ? 'availability.sampleNote' : 'availability.note')}
          </p>
        </div>
      </div>

      {fields.length > 0 && (
        <div className="sh-xa-info">
          <b>{t('availability.fields')}</b>
          <ul>
            {fields.map(f => (
              <li key={f.id}>
                {f.label} <small>{t(f.required ? 'detail.required' : 'detail.optional')}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

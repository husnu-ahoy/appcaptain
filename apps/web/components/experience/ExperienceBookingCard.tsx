'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, Check, ChevronDown, CircleCheck, Languages, Minus, Plus, User } from 'lucide-react'
import { ageGroupPriceOn, ageRangeText, type ExperienceDTO } from '@ahoy/shared'
import RangeCalendar from '@/components/sh/RangeCalendar'
import { ageGroupsOf, estimate, formatDayTime, fromPrice, isFreeCancellation, money, otherAgesText, panelValue, partySize, priceUnitLabel, type ExperienceText, type Party } from '@/lib/experienceFormat'

type Pop = 'party' | 'date' | 'lang' | null

/** Kart, mobil kopyası ve uygunluk paneli aynı seçimi paylaşır (ExperienceDetail tutar). */
export interface BookingState {
  party: Party
  setParty: (p: Party) => void
  date: Date | null
  setDate: (d: Date | null) => void
  language: string | null
  setLanguage: (l: string) => void
}

/** Yaş gruplu deneyimde seçilen kişiler; boş gruplar yazılmaz. */
function groupList(exp: ExperienceDTO, p: Party, adults: (n: number) => string, ages: (range: string, n: number) => string): string {
  const parts = ageGroupsOf(exp).flatMap((g, i) => (p.groups?.[i] ? [ages(ageRangeText(g), p.groups[i])] : []))
  return [...(p.adults > 0 ? [adults(p.adults)] : []), ...parts].join(', ')
}

/** "Yetişkin x 2, Çocuk x 1" — grup fiyatında yalnızca toplam kişi. */
export function partyLabel(exp: ExperienceDTO, p: Party, t: ExperienceText): string {
  if (exp.pricingType === 'PER_GROUP') return t('booking.people', { count: p.adults + p.children })
  if (p.groups) return groupList(exp, p, count => t('booking.adultsX', { adults: count }), (ages, count) => t('booking.agesX', { ages, count }))
  return p.children > 0 ? t('booking.partyX', { adults: p.adults, children: p.children }) : t('booking.adultsX', { adults: p.adults })
}

/** "2 yetişkin, 1 çocuk" */
export function partyText(exp: ExperienceDTO, p: Party, t: ExperienceText): string {
  if (exp.pricingType === 'PER_GROUP') return t('booking.people', { count: p.adults + p.children })
  if (p.groups) return groupList(exp, p, count => t('booking.adults', { adults: count }), (ages, count) => t('booking.ages', { ages, count }))
  return p.children > 0 ? t('booking.party', { adults: p.adults, children: p.children }) : t('booking.adults', { adults: p.adults })
}

function Stepper({
  label,
  hint,
  value,
  min,
  canAdd,
  onChange,
}: {
  label: string
  hint?: string
  value: number
  min: number
  canAdd: boolean
  onChange: (v: number) => void
}) {
  const t = useTranslations('experience.booking')
  return (
    <div className="sh-xb-row">
      <span>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <div className="sh-stepper sh-stepper--sm">
        <button type="button" aria-label={t('decrease', { label })} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus size={15} />
        </button>
        <output aria-live="polite">{value}</output>
        <button type="button" aria-label={t('increase', { label })} disabled={!canAdd} onClick={() => onChange(value + 1)}>
          <Plus size={15} />
        </button>
      </div>
    </div>
  )
}

/**
 * Rezervasyon kartı: başlangıç fiyatı, kişi / tarih / dil seçicileri ve "Uygunluk durumu".
 * Masaüstünde yan sütunda yapışkan (variant="aside"): fiyat ile düğme en üstte yan yana,
 * seçimler altında etiketli kutular. Telefonda alttan açılan pencerede (variant="sheet"):
 * fiyat, seçimler, düğme; gün seçilmemişse takvim açık gelir.
 */
export default function ExperienceBookingCard({
  exp,
  variant,
  state,
  onCheck,
}: {
  exp: ExperienceDTO
  variant: 'aside' | 'sheet'
  state: BookingState
  onCheck: () => void
}) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const { party, setParty, date, setDate, language, setLanguage } = state
  const [pop, setPop] = useState<Pop>(variant === 'sheet' && !date ? 'date' : null)
  const [needDate, setNeedDate] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const uid = useId()

  useEffect(() => {
    if (!pop) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setPop(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPop(null)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [pop])

  const perPerson = exp.pricingType !== 'PER_GROUP'
  const ageGroups = ageGroupsOf(exp)
  const childAllowed = perPerson && !!exp.childDiscountPercent && ageGroups.length === 0
  const max = exp.maxParticipants || 20
  const total = partySize(party)
  const grownUps = party.adults + ageGroups.reduce((n, g, i) => n + (g.minAge >= 18 ? (party.groups?.[i] ?? 0) : 0), 0)
  const est = estimate(exp, party, date, t, locale)
  const price = date ? est.price : fromPrice(exp)
  const toggle = (p: Exclude<Pop, null>) => setPop(cur => (cur === p ? null : p))
  const free = isFreeCancellation(exp.cancellationPolicy)

  const check = () => {
    if (!date) {
      setNeedDate(true)
      setPop('date')
      return
    }
    setPop(null)
    onCheck()
  }

  const aside = variant === 'aside'
  const cta = (
    <button type="button" className="sh-xb-cta" onClick={check}>
      {t('booking.check')}
    </button>
  )

  return (
    <aside className={`sh-xb sh-xb--${variant}`} aria-label={t('booking.label')}>
      <div className="sh-xb-head">
        <div className="sh-xb-price">
          <small>{date ? (est.season ? t('booking.seasonPrice', { season: est.season }) : t('booking.dayPrice')) : t('booking.from')}</small>
          <p>
            <b>{money(price, exp.currency, locale)}</b> <span>{priceUnitLabel(exp.pricingType, t)}</span>
          </p>
          {aside && free && <span className="sh-xb-free">{t('freeCancellation')}</span>}
        </div>
        {aside && cta}
      </div>

      <div className="sh-xb-fields" ref={ref}>
        {/* kişi sayısı */}
        <div className="sh-xb-field">
          <button
            type="button"
            className={`sh-xb-select${pop === 'party' ? ' is-open' : ''}`}
            aria-expanded={pop === 'party'}
            aria-controls={`${uid}-party`}
            onClick={() => toggle('party')}
          >
            <User size={20} strokeWidth={1.8} aria-hidden="true" />
            {/* Üç ve daha çok yaş grubu düğmeye sığmaz: yalnız toplam yazılır, dökümü açılan kutudadır. */}
            <span>
              <small className="sh-xb-lab">{t('booking.participants')}</small>
              <span className="sh-xb-val">{(party.groups ?? []).filter(Boolean).length > 1 ? t('booking.people', { count: total }) : partyLabel(exp, party, t)}</span>
            </span>
            <ChevronDown size={18} strokeWidth={2.4} className="sh-xb-caret" aria-hidden="true" />
          </button>
          {pop === 'party' && (
            <div className="sh-xb-pop" id={`${uid}-party`} role="group" aria-label={t('booking.participants')}>
              <Stepper
                label={t(perPerson ? 'booking.adult' : 'booking.peopleCount')}
                hint={ageGroups.length > 0 ? t('booking.ageRange', { ages: otherAgesText(exp) }) : !childAllowed && exp.minAge ? t('booking.age', { age: exp.minAge }) : undefined}
                value={party.adults}
                // En az bir yetişkin kalır; o kişi 65+ gibi bir yaş grubunda da olabilir.
                min={grownUps > party.adults ? 0 : 1}
                canAdd={total < max}
                onChange={adults => setParty({ ...party, adults })}
              />
              {ageGroups.map((g, i) => {
                const count = party.groups?.[i] ?? 0
                const each = ageGroupPriceOn(g.price, exp.basePrice, est.price)
                return (
                  <Stepper
                    key={g.minAge}
                    label={t('booking.ageRange', { ages: ageRangeText(g) })}
                    hint={each ? money(each, exp.currency, locale) : t('pickup.free')}
                    value={count}
                    min={g.minAge >= 18 && grownUps === count ? 1 : 0}
                    canAdd={total < max}
                    onChange={n => setParty({ ...party, groups: ageGroups.map((_, k) => (k === i ? n : (party.groups?.[k] ?? 0))) })}
                  />
                )
              })}
              {childAllowed && (
                <Stepper
                  label={t('booking.child')}
                  hint={[t('booking.childDiscount', { percent: exp.childDiscountPercent ?? 0 }), exp.minAge ? t('booking.age', { age: exp.minAge }) : null].filter(Boolean).join(' · ')}
                  value={party.children}
                  min={0}
                  canAdd={total < max}
                  onChange={children => setParty({ ...party, children })}
                />
              )}
              <p className="sh-xb-pop-note">
                {exp.minParticipants > 1 ? t('booking.maxMin', { max, min: exp.minParticipants }) : t('booking.max', { max })}
              </p>
              <button type="button" className="sh-xb-done" onClick={() => setPop(null)}>
                {t('booking.done')}
              </button>
            </div>
          )}
        </div>

        {/* tarih */}
        <div className="sh-xb-field">
          <button
            type="button"
            className={`sh-xb-select${pop === 'date' ? ' is-open' : ''}${needDate && !date ? ' is-alert' : ''}`}
            aria-expanded={pop === 'date'}
            aria-controls={`${uid}-date`}
            onClick={() => toggle('date')}
          >
            <CalendarDays size={20} strokeWidth={1.8} aria-hidden="true" />
            <span className={date ? undefined : 'is-empty'}>
              <small className="sh-xb-lab">{t('booking.date')}</small>
              <span className="sh-xb-val">{date ? formatDayTime(date, false, locale) : t('booking.chooseDate')}</span>
            </span>
            <ChevronDown size={18} strokeWidth={2.4} className="sh-xb-caret" aria-hidden="true" />
          </button>
          {pop === 'date' && (
            <div className="sh-xb-pop sh-xb-pop--cal" id={`${uid}-date`} role="group" aria-label={t('booking.date')}>
              <RangeCalendar
                single
                value={{ start: date, end: date }}
                onChange={r => {
                  setDate(r.start)
                  if (r.start) {
                    setNeedDate(false)
                    setPop(null)
                  }
                }}
              />
            </div>
          )}
          {needDate && !date && pop !== 'date' && <p className="sh-xb-hint">{t('booking.needDate')}</p>}
        </div>

        {/* dil */}
        {exp.languages.length > 1 ? (
          <div className="sh-xb-field">
            <button
              type="button"
              className={`sh-xb-select${pop === 'lang' ? ' is-open' : ''}`}
              aria-expanded={pop === 'lang'}
              aria-haspopup="listbox"
              aria-controls={`${uid}-lang`}
              onClick={() => toggle('lang')}
            >
              <Languages size={20} strokeWidth={1.8} aria-hidden="true" />
              <span>
                <small className="sh-xb-lab">{t('booking.language')}</small>
                <span className="sh-xb-val">{language ? panelValue(language, t, locale) : t('booking.chooseLanguage')}</span>
              </span>
              <ChevronDown size={18} strokeWidth={2.4} className="sh-xb-caret" aria-hidden="true" />
            </button>
            {pop === 'lang' && (
              <ul className="sh-xb-pop sh-xb-pop--list" id={`${uid}-lang`} role="listbox" aria-label={t('booking.language')}>
                {exp.languages.map(l => (
                  <li key={l}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={l === language}
                      onClick={() => {
                        setLanguage(l)
                        setPop(null)
                      }}
                    >
                      {panelValue(l, t, locale)}
                      {l === language && <Check size={16} strokeWidth={2.6} aria-hidden="true" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : exp.languages.length === 1 ? (
          <div className="sh-xb-field">
            <p className="sh-xb-select sh-xb-select--static">
              <Languages size={20} strokeWidth={1.8} aria-hidden="true" />
              <span>
                <small className="sh-xb-lab">{t('booking.language')}</small>
                <span className="sh-xb-val">{panelValue(exp.languages[0] ?? '', t, locale)}</span>
              </span>
            </p>
          </div>
        ) : null}
      </div>

      {!aside && cta}

      <ul className="sh-xb-perks">
        {free && !aside && (
          <li>
            <CircleCheck size={22} strokeWidth={1.8} aria-hidden="true" />
            <div>
              <b>{t('freeCancellation')}</b>
              <p>{t('booking.freeText', { hours: exp.cancellationPolicy === 'FREE_48H' ? 48 : 24 })}</p>
            </div>
          </li>
        )}
        <li>
          <CircleCheck size={22} strokeWidth={1.8} aria-hidden="true" />
          <div>
            <b>{t('booking.requestFirst')}</b>
            <p>{t('booking.requestFirstText')}</p>
          </div>
        </li>
      </ul>
    </aside>
  )
}

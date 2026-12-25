'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { ageGroupPriceOn, ageRangeText, type ExperienceDTO } from '@ahoy/shared'
import { SUPPORT } from '@/lib/account'
import { formatDayMonth, formatLongDate } from '@/lib/boatFormat'
import {
  ageGroupsOf,
  dayFromISO,
  endTime,
  estimate,
  freeCancelUntil,
  fromPrice,
  isClock,
  meetingTimes,
  money,
  otherAgesText,
  panelValue,
  partySize,
  startAt,
  type ExperienceText,
  type Party,
} from '@/lib/experienceFormat'

/** Kişi seçicinin bir satırı: tek satırda "Misafir", yaşa göre fiyatta her yaş için bir satır. */
export interface GuestRow {
  key: string
  label: string
  hint: string
  value: number
  min: number
  canAdd: boolean
  onChange: (value: number) => void
}

/** "2 yetişkin, 1 çocuk"; boş yaş grupları yazılmaz. */
function partyText(exp: ExperienceDTO, p: Party, t: ExperienceText): string {
  if (exp.pricingType === 'PER_GROUP') return t('booking.people', { count: p.adults + p.children })
  if (p.groups) {
    const parts = ageGroupsOf(exp).flatMap((g, i) => (p.groups?.[i] ? [t('booking.ages', { ages: ageRangeText(g), count: p.groups[i] })] : []))
    return [...(p.adults > 0 ? [t('booking.adults', { adults: p.adults })] : []), ...parts].join(', ')
  }
  return p.children > 0 ? t('booking.party', { adults: p.adults, children: p.children }) : t('booking.adults', { adults: p.adults })
}

/**
 * Deneyimin rezervasyon durumu. Masaüstündeki kart, telefondaki alt çubuk, seçim penceresi ve
 * "Yakın tarihler" aynı seçimi paylaşır; bu yüzden ExperienceDetail'de tutulur (teknedeki useBookingState gibi).
 * Deneyimler için çevrimiçi ödeme olmadığından talep WhatsApp destek hattına hazır mesajla gider.
 */
export function useExperienceBooking(exp: ExperienceDTO, sample: boolean, initialDay: string | null) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const times = meetingTimes(exp.meetingTime)
  const ageGroups = ageGroupsOf(exp)
  const max = exp.maxParticipants || 20

  const [party, setParty] = useState<Party>({ adults: Math.max(1, Math.min(2, max)), children: 0, ...(ageGroups.length > 0 ? { groups: ageGroups.map(() => 0) } : {}) })
  const [date, setDate] = useState<Date | null>(() => (initialDay ? dayFromISO(initialDay) : null))
  const [language, setLanguage] = useState<string | null>(exp.languages[0] ?? null)
  // Tek saat varsa sorulmaz.
  const [time, setTime] = useState<string | null>(times.length === 1 ? times[0]! : null)
  const [pickup, setPickup] = useState(false)

  const est = estimate(exp, party, date, t, locale)
  const total = partySize(party)
  const ends = endTime(time, exp.durationMinutes)
  const until = date ? freeCancelUntil(exp, startAt(date, time)) : null
  const guide = language ? panelValue(language, t, locale) : null
  const pickupFee = exp.pickupFee ? money(exp.pickupFee, exp.currency, locale) : null
  const ready = !!date && (times.length === 0 || !!time)

  /* ---------- kişi satırları ---------- */
  const perPerson = exp.pricingType !== 'PER_GROUP'
  const childAllowed = perPerson && !!exp.childDiscountPercent && ageGroups.length === 0
  const grownUps = party.adults + ageGroups.reduce((n, g, i) => n + (g.minAge >= 18 ? (party.groups?.[i] ?? 0) : 0), 0)
  const canAdd = total < max
  const limit = exp.minParticipants > 1 ? t('booking.maxMin', { max, min: exp.minParticipants }) : t('booking.max', { max })
  const split = ageGroups.length > 0 || childAllowed
  const guests: GuestRow[] = [
    {
      key: 'adults',
      label: t(split ? 'booking.adult' : 'booking.guest'),
      hint: ageGroups.length > 0 ? t('booking.ageRange', { ages: otherAgesText(exp) }) : limit,
      value: party.adults,
      // En az bir yetişkin kalır; o kişi 65+ gibi bir yaş grubunda da olabilir.
      min: grownUps > party.adults ? 0 : 1,
      canAdd,
      onChange: adults => setParty({ ...party, adults }),
    },
    ...ageGroups.map((g, i) => {
      const value = party.groups?.[i] ?? 0
      const each = ageGroupPriceOn(g.price, exp.basePrice, est.price)
      return {
        key: `${g.minAge}`,
        label: t('booking.ageRange', { ages: ageRangeText(g) }),
        hint: each ? money(each, exp.currency, locale) : t('booking.free'),
        value,
        min: g.minAge >= 18 && grownUps === value ? 1 : 0,
        canAdd,
        onChange: (n: number) => setParty({ ...party, groups: ageGroups.map((_, k) => (k === i ? n : (party.groups?.[k] ?? 0))) }),
      }
    }),
    ...(childAllowed
      ? [
          {
            key: 'children',
            label: t('booking.child'),
            hint: [t('booking.childDiscount', { percent: exp.childDiscountPercent ?? 0 }), exp.minAge ? t('booking.age', { age: exp.minAge }) : null].filter(Boolean).join(' · '),
            value: party.children,
            min: 0,
            canAdd,
            onChange: (children: number) => setParty({ ...party, children }),
          },
        ]
      : []),
  ]

  /** "29 Ara · 17:00–20:00"; gün seçilmediyse null. */
  const when = date ? [formatDayMonth(date, locale), time ? `${time}${ends ? `–${ends}` : ''}` : null].filter(Boolean).join(' · ') : null

  const message = date
    ? [
        t('booking.message.intro', { title: exp.title }),
        t('booking.message.date', { date: `${formatLongDate(date, locale)}${isClock(time) ? `, ${time}` : ''}` }),
        t('booking.message.people', { who: partyText(exp, party, t) }),
        guide ? t('booking.message.language', { language: guide }) : null,
        exp.pickupOffered ? t(pickup ? 'booking.message.pickupYes' : 'booking.message.pickupNo') : null,
        t('booking.message.total', { amount: money(est.total, exp.currency, locale) }),
        ...[...exp.customerInfoFields].sort((a, b) => a.sortOrder - b.sortOrder).map(f => `${f.label}: `),
      ]
        .filter(Boolean)
        .join('\n')
    : ''

  return {
    exp,
    sample,
    times,
    date,
    setDate,
    time,
    setTime,
    /** Tahmini bitiş saati; süre bir günü aşıyorsa ya da saat serbest metinse null. */
    ends,
    language,
    setLanguage,
    pickup,
    setPickup,
    pickupFee,
    guests,
    total,
    /** Bu deneyim için gereken en az kişiye ulaşılmadıysa uyarı. */
    minWarning: exp.minParticipants > 1 && total < exp.minParticipants ? t('booking.min', { count: exp.minParticipants }) : null,
    est,
    /** Gün seçilmeden başlangıç fiyatı, seçilince o günün fiyatı. */
    price: date ? est.price : fromPrice(exp),
    until,
    ready,
    when,
    /** Talep adresi; örnek deneyimde ve seçim tamamlanmadan yoktur. */
    href: ready && !sample ? `${SUPPORT.whatsapp.href}?text=${encodeURIComponent(message)}` : null,
  }
}

export type ExperienceBooking = ReturnType<typeof useExperienceBooking>

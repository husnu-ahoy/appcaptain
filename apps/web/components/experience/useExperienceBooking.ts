'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import type { ExperienceDTO } from '@ahoy/shared'
import { SUPPORT } from '@/lib/account'
import { formatDayMonth, formatLongDate } from '@/lib/boatFormat'
import { dayFromISO, endTime, estimate, freeCancelUntil, fromPrice, hasAgePrices, isClock, meetingTimes, money, startAt } from '@/lib/experienceFormat'

/**
 * Deneyimin rezervasyon durumu. Masaüstündeki kart, telefondaki alt çubuk, seçim penceresi ve
 * "Yakın tarihler" aynı seçimi paylaşır; bu yüzden ExperienceDetail'de tutulur (teknedeki useBookingState gibi).
 * Tek kişi sayısı vardır, çocuklar da ona dahildir.
 * Deneyimler için çevrimiçi ödeme olmadığından talep WhatsApp destek hattına hazır mesajla gider.
 */
export function useExperienceBooking(exp: ExperienceDTO, sample: boolean, initialDay: string | null) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const times = meetingTimes(exp.meetingTime)
  const max = exp.maxParticipants || 20

  const [guests, setGuests] = useState(Math.min(2, max))
  const [date, setDate] = useState<Date | null>(() => (initialDay ? dayFromISO(initialDay) : null))
  // Tek saat varsa sorulmaz.
  const [time, setTime] = useState<string | null>(times.length === 1 ? times[0]! : null)
  const [pickup, setPickup] = useState(false)

  const est = estimate(exp, guests, date, t, locale)
  const pickupFee = exp.pickupFee ? money(exp.pickupFee, exp.currency, locale) : null
  const ready = !!date && (times.length === 0 || !!time)
  const agePrices = hasAgePrices(exp)

  /** "17:00–20:00"; süre bir günü aşıyorsa ya da saat serbest metinse yalnız saat. */
  const span = (at: string) => [at, endTime(at, exp.durationMinutes)].filter(Boolean).join('–')
  /** "29 Ara · 17:00–20:00"; saat seçilmediyse "29 Ara · Saat seçin", gün seçilmediyse null. */
  const when = date ? [formatDayMonth(date, locale), time ? span(time) : times.length > 1 ? t('booking.chooseTime') : null].filter(Boolean).join(' · ') : null

  const message = date
    ? [
        t('booking.message.intro', { title: exp.title }),
        t('booking.message.date', { date: `${formatLongDate(date, locale)}${isClock(time) ? `, ${time}` : ''}` }),
        t('booking.message.people', { who: t('booking.people', { count: guests }) }),
        agePrices ? t('booking.message.ages') : null,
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
    span,
    date,
    setDate,
    time,
    setTime,
    pickup,
    setPickup,
    pickupFee,
    guests,
    setGuests,
    max,
    /** Bu deneyim için gereken en az kişiye ulaşılmadıysa uyarı. */
    minWarning: exp.minParticipants > 1 && guests < exp.minParticipants ? t('booking.min', { count: exp.minParticipants }) : null,
    agePrices,
    est,
    /** Gün seçilmeden başlangıç fiyatı, seçilince o günün fiyatı. */
    price: date ? est.price : fromPrice(exp),
    until: date ? freeCancelUntil(exp, startAt(date, time)) : null,
    ready,
    when,
    /** Talep adresi; örnek deneyimde ve seçim tamamlanmadan yoktur. */
    href: ready && !sample ? `${SUPPORT.whatsapp.href}?text=${encodeURIComponent(message)}` : null,
  }
}

export type ExperienceBooking = ReturnType<typeof useExperienceBooking>

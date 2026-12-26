/*
 * Rezervasyon durumları (dil dosyasında bookings.status) ve tarih biçimleri: Mesajlar ve Rezervasyonlarım ortak kullanır.
 * Metinler rezervasyon formundaki akışla aynı: ödeme onaydan sonra, ekip iletişime geçerek alınır.
 */

import type { useTranslations } from 'next-intl'
import { INTL_LOCALE, type Locale } from '@/i18n/config'

export type BookingsText = ReturnType<typeof useTranslations<'bookings'>>
export type StatusTone = 'pending' | 'ok' | 'bad' | 'muted' | 'done'

interface StatusCopy {
  label: string
  tone: StatusTone
  title: string
  text: string
}

const STATUS_TONE = {
  PENDING: 'pending',
  OFFERED: 'pending',
  APPROVED: 'ok',
  REJECTED: 'bad',
  CANCELLED: 'muted',
  EXPIRED: 'muted',
  COMPLETED: 'done',
} as const satisfies Record<string, StatusTone>

export function bookingStatus(status: string | null | undefined, t: BookingsText): StatusCopy {
  if (status && status in STATUS_TONE) {
    const key = status as keyof typeof STATUS_TONE
    return { label: t(`status.${key}.label`), tone: STATUS_TONE[key], title: t(`status.${key}.title`), text: t(`status.${key}.text`) }
  }
  const label = status ?? t('unknown')
  return { label, tone: 'muted', title: label, text: '' }
}

const RENTAL_TYPES = ['HOURLY', 'DAILY', 'WEEKLY', 'STAY'] as const

/** "Saatlik", "Günlük"…; bilinmeyen tür için null. */
export function rentalTypeLabel(type: string | null | undefined, t: BookingsText): string | null {
  const key = RENTAL_TYPES.find(k => k === type)
  return key ? t(`types.${key}`) : null
}

/**
 * Rezervasyon tarihleri gün bazındadır (gece yarısı UTC olarak saklanır). Tarayıcının
 * saat dilimi günü kaydırmasın diye ISO metnin tarih kısmından yerel tarih kurulur.
 */
export function dayOf(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return y && m && d ? new Date(y, m - 1, d) : new Date(iso)
}


export function isSameDay(startIso: string, endIso: string): boolean {
  return dayOf(startIso).getTime() === dayOf(endIso).getTime()
}

/** "29 Kas – 3 Ara", aynı ay: "21–23 Ara", aynı gün: "29 Kas"; withYear ile sona yıl eklenir. */
function range(startIso: string, endIso: string, withYear: boolean, locale: Locale): string {
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString(INTL_LOCALE[locale], opts)
  const s = dayOf(startIso)
  const e = dayOf(endIso)
  const year = withYear ? { year: 'numeric' as const } : {}
  if (s.getTime() === e.getTime()) return fmt(s, { day: 'numeric', month: 'short', ...year })
  const end = fmt(e, { day: 'numeric', month: 'short', ...year })
  if (s.getFullYear() !== e.getFullYear()) return `${fmt(s, { day: 'numeric', month: 'short', year: 'numeric' })} – ${end}`
  if (s.getMonth() === e.getMonth()) return `${s.getDate()}–${end}`
  return `${fmt(s, { day: 'numeric', month: 'short' })} – ${end}`
}

/** "29 Kas – 3 Ara 2026", "21–23 Ara 2026", "29 Kas 2026" */
export function formatRange(startIso: string, endIso: string, locale: Locale): string {
  return range(startIso, endIso, true, locale)
}

/** Bu yılın tarihlerinde yıl yazılmaz: "29 Kas – 3 Ara" */
export function formatRangeShort(startIso: string, endIso: string, locale: Locale): string {
  const thisYear = new Date().getFullYear()
  const inThisYear = dayOf(startIso).getFullYear() === thisYear && dayOf(endIso).getFullYear() === thisYear
  return range(startIso, endIso, !inThisYear, locale)
}

/** "29 Kasım 2026 Pazar" */
export function formatDayLong(iso: string, locale: Locale): string {
  return dayOf(iso).toLocaleDateString(INTL_LOCALE[locale], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

/** Bugün ya da sonrasında biten rezervasyon "yaklaşan" sayılır. */
export function isUpcoming(endIso: string): boolean {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return dayOf(endIso).getTime() >= today.getTime()
}

/** Yazıldığı gibi bir numara ("0532 123 45 67", "+90 (532) …") → arama bağlantısı; numaraya benzemiyorsa null. */
export function phoneHref(phone: string): string | null {
  const trimmed = phone.trim()
  const digits = trimmed.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15 ? `tel:${trimmed.startsWith('+') ? '+' : ''}${digits}` : null
}

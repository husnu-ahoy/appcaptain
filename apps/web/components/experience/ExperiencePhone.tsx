'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { ArrowLeft, MessageCircle, Share } from 'lucide-react'
import type { ExperienceDTO, PublicBoatOwnerDTO } from '@ahoy/shared'
import HostAvatar from '@/components/listing/HostAvatar'
import Link from '@/i18n/Link'
import { SUPPORT } from '@/lib/account'
import { INTL_LOCALE } from '@/i18n/config'
import { endTime, meetingTimes, money, priceUnitLabel } from '@/lib/experienceFormat'
import type { ExperienceBooking } from './useExperienceBooking'

/**
 * Deneyim sayfasının yalnız telefonda görünen parçaları: üstteki geri/paylaş çubuğu, "Yakın tarihler",
 * düzenleyen bölümü ve alttaki rezervasyon çubuğu. Masaüstünde gizlidirler (.sh-xm-*, ahoy-experience.css).
 */

/** Üst çubuk: geri, "yer · tür", paylaş. Telefonda site başlığının yerini alır. */
export function PhoneTop({ label, onShare }: { label: string; onShare: () => void }) {
  const t = useTranslations('experience')
  // Sayfa kayınca çubuğun alt çizgisi belirir.
  const [moved, setMoved] = useState(false)
  useEffect(() => {
    const read = () => setMoved(window.scrollY > 8)
    read()
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [])
  return (
    <div className={`sh-xm-top${moved ? ' is-stuck' : ''}`}>
      <Link
        href="/deneyimler"
        className="sh-xm-icon"
        aria-label={t('phone.back')}
        onClick={e => {
          // Siteden gelindiyse listeye süzgeçleriyle döner; doğrudan açıldıysa bağlantı deneyimler sayfasına gider.
          const nav = (window as { navigation?: { canGoBack?: boolean } }).navigation
          if (!nav?.canGoBack) return
          e.preventDefault()
          window.history.back()
        }}
      >
        <ArrowLeft size={22} strokeWidth={2} aria-hidden="true" />
      </Link>
      <p>{label}</p>
      <button type="button" className="sh-xm-icon" onClick={onShare} aria-label={t('detail.share')}>
        <Share size={20} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}

const SLOT_COUNT = 8

/**
 * Yarından başlayarak seçilebilecek gün ve saatler; dokununca rezervasyon penceresi o günle açılır.
 * Kaptanın yazdığı başlangıç saatlerinden üretilir: kalan yer bilgisi olmadığı için gösterilmez.
 */
export function UpcomingDays({ exp, onPick }: { exp: ExperienceDTO; onPick: (date: Date, time: string | null) => void }) {
  const t = useTranslations('experience')
  const locale = useLocale()
  // Bugünün tarihi ziyaretçinin saatine göredir; sunucudaki çizimle çakışmasın diye sonradan yazılır.
  const [today, setToday] = useState<Date | null>(null)
  useEffect(() => {
    const now = new Date()
    setToday(new Date(now.getFullYear(), now.getMonth(), now.getDate()))
  }, [])
  const times = meetingTimes(exp.meetingTime)
  const slots = Array.from({ length: SLOT_COUNT }, (_, i) => {
    const perDay = Math.max(1, times.length)
    const offset = 1 + Math.floor(i / perDay)
    return { offset, time: times[i % perDay] ?? null }
  })

  return (
    <section className="sh-xd-sec sh-xm-only" aria-labelledby="xp-days">
      <h2 className="sh-xd-h2" id="xp-days">
        {t('phone.upcoming')}
      </h2>
      <div className="sh-xm-days">
        {today &&
          slots.map(({ offset, time }) => {
            const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
            return (
              <button key={`${offset}-${time}`} type="button" onClick={() => onPick(day, time)}>
                <b>
                  {day.toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long' })}{' '}
                  {offset === 1 ? t('phone.tomorrow') : day.toLocaleDateString(INTL_LOCALE[locale], { weekday: 'long' })}
                </b>
                <span>{time ? [time, endTime(time, exp.durationMinutes)].filter(Boolean).join('–') : t('detail.startAsk')}</span>
              </button>
            )
          })}
      </div>
    </section>
  )
}

/** Deneyimi düzenleyen kaptan ve soru sorma düğmesi (deneyim soruları WhatsApp destek hattına gider). */
export function HostSection({ owner, since, title }: { owner: PublicBoatOwnerDTO; since: string; title: string }) {
  const t = useTranslations('experience')
  if (!owner.name) return null
  return (
    <section className="sh-xd-sec sh-xm-only" aria-labelledby="xp-host">
      <h2 className="sh-xd-h2" id="xp-host">
        {t('phone.hostTitle')}
      </h2>
      <div className="sh-xm-host">
        <HostAvatar name={owner.name} src={owner.avatarUrl} size={96} />
        <b>{owner.name}</b>
        <p>{since}</p>
      </div>
      <a
        className="sh-xm-ask"
        href={`${SUPPORT.whatsapp.href}?text=${encodeURIComponent(t('phone.askText', { title }))}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={18} strokeWidth={2} aria-hidden="true" /> {t('phone.ask')}
      </a>
      <p className="sh-xm-ask-note">{t('phone.askNote')}</p>
    </section>
  )
}

/** Alttaki çubuk: tekne ilanındakiyle aynı (sh-bk-bar). Sol blok da düğme de seçim penceresini açar. */
export function PhoneBar({ booking, onOpen }: { booking: ExperienceBooking; onOpen: () => void }) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const { exp, price, ready, when } = booking
  return (
    <div className="sh-bk-bar">
      <button type="button" className="sh-bk-bar-info" onClick={onOpen}>
        <span className="sh-bk-price">
          <b>{money(price, exp.currency, locale)}</b>
          <span> {priceUnitLabel(exp.pricingType, t)}</span>
        </span>
        <span className="sh-bk-bar-dates">{ready ? when : t('booking.pickDate')}</span>
      </button>
      <button type="button" className="sh-btn sh-btn--navy" onClick={onOpen}>
        {t('booking.book')}
      </button>
    </div>
  )
}

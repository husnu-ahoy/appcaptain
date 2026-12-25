'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { ArrowLeft, MessageCircle, Share } from 'lucide-react'
import type { ExperienceDTO, PublicBoatOwnerDTO } from '@ahoy/shared'
import { CalendarCheck } from '@/components/icons/ahoyIcons'
import HostAvatar from '@/components/listing/HostAvatar'
import Link from '@/i18n/Link'
import { SUPPORT } from '@/lib/account'
import { INTL_LOCALE } from '@/i18n/config'
import { formatLongDate } from '@/lib/boatFormat'
import { fromPrice, isFreeCancellation, meetingTimes, money, priceUnitLabel } from '@/lib/experienceFormat'

/**
 * Deneyim sayfasının yalnız telefonda görünen parçaları: üstteki geri/paylaş çubuğu, "Yakın tarihler",
 * düzenleyen bölümü ve altta yüzen fiyat kapsülü. Masaüstünde gizlidirler (.sh-xm-*, ahoy-experience.css).
 */

const isClock = (t: string | null) => !!t && /^\d{2}:\d{2}$/.test(t)

/** Sayfa ne kadar kaydı: çubuğun alt çizgisi ve kapsülün arkasındaki not buna göre değişir. */
function useScrolled() {
  const [state, setState] = useState({ moved: false, past: false })
  useEffect(() => {
    const read = () => {
      const moved = window.scrollY > 8
      const past = window.scrollY > window.innerHeight
      setState(s => (s.moved === moved && s.past === past ? s : { moved, past }))
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [])
  return state
}

/** Üst çubuk: geri, "yer · tür", paylaş. Telefonda site başlığının yerini alır. */
export function PhoneTop({ label, onShare }: { label: string; onShare: () => void }) {
  const t = useTranslations('experience')
  const { moved } = useScrolled()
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

/** "17:00" + 180 dk → "17:00–20:00"; bir günü aşan deneyimde yalnız başlangıç. */
function timeRange(start: string, minutes: number): string {
  if (minutes <= 0 || minutes >= 1440) return start
  const [h, m] = start.split(':').map(Number)
  const end = ((h ?? 0) * 60 + (m ?? 0) + minutes) % 1440
  return `${start}–${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`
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
                <span>{time ? (isClock(time) ? timeRange(time, exp.durationMinutes) : time) : t('detail.startAsk')}</span>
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

/** Altta yüzen kapsül: fiyat ve "Tarihleri göster"; ilk ekranda arkasında ücretsiz iptal notu durur. */
export function PhoneDock({
  exp,
  date,
  price,
  chosen,
  onOpen,
}: {
  exp: ExperienceDTO
  date: Date | null
  price: number
  /** Uygunluğa bakıldı: düğme seçime geri götürür. */
  chosen: boolean
  onOpen: () => void
}) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const { past } = useScrolled()
  const free = isFreeCancellation(exp.cancellationPolicy)
  return (
    <div className="sh-xm-dock">
      {free && (
        <div className={`sh-xm-note${past ? ' is-gone' : ''}`} aria-hidden={past}>
          <p>
            <b>{t('freeCancellation')}</b>
            <span>{t('phone.freeUntil', { hours: exp.cancellationPolicy === 'FREE_48H' ? 48 : 24 })}</span>
          </p>
          <CalendarCheck size={28} />
        </div>
      )}
      <div className="sh-xm-pill">
        <div>
          <p>
            {date ? formatLongDate(date, locale) : t('booking.from')} <b>{money(date ? price : fromPrice(exp), exp.currency, locale)}</b>
          </p>
          <small>{priceUnitLabel(exp.pricingType, t)}</small>
          {free && past && <em>{t('freeCancellation')}</em>}
        </div>
        <button type="button" className="sh-xb-cta" onClick={onOpen}>
          {t(chosen ? 'detail.seeChoice' : 'phone.showDates')}
        </button>
      </div>
    </div>
  )
}

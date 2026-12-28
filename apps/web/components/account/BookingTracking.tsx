'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState, type FormEvent } from 'react'
import { Sailboat, Star } from 'lucide-react'
import { REVIEW_ASPECTS, type BookingReviewDTO, type BookingTrackingDTO, type ReviewScores } from '@ahoy/shared'
import Link from '@/i18n/Link'
import { INTL_LOCALE } from '@/i18n/config'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { CalendarDays, CaptainHat, Guests, MeetingPin } from '@/components/icons/ahoyIcons'
import { ApiError, trackBooking } from '@/lib/api'
import { formatMoney, offerName } from '@/lib/boatFormat'
import { bookingStatus, formatDayLong, formatRange, isSameDay, phoneHref } from '@/lib/bookingDisplay'
import { AccountLoading } from './AccountGate'

const BRING = ['id', 'clothes', 'sun', 'swim', 'shoes'] as const

/** Tek rezervasyonun sayfası: e-postadaki bağlantıyla açılır, üyelik gerekmez. */
export default function BookingTracking({ code }: { code: string }) {
  const t = useTranslations('bookings')
  const [booking, setBooking] = useState<BookingTrackingDTO | null>(null)
  const [missing, setMissing] = useState<'notFound' | 'offline' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    trackBooking(code)
      .then(b => alive && setBooking(b))
      .catch(e => alive && setMissing(e instanceof ApiError && e.status === 404 ? 'notFound' : 'offline'))
    return () => {
      alive = false
    }
  }, [code])

  const act = async (step: 'accept' | 'cancel' | 'review', body?: { rating: number; comment: string | null; scores?: ReviewScores }) => {
    setBusy(true)
    setError(null)
    try {
      setBooking(await trackBooking(code, step, body))
    } catch (e) {
      // Bu arada durum değişmiş olabilir (süre doldu, kaptan yanıtladı): sayfa güncel hâline döner.
      setError(t(e instanceof ApiError && e.status === 409 ? 'track.changed' : 'track.failed'))
      trackBooking(code).then(setBooking).catch(() => {})
    } finally {
      setBusy(false)
    }
  }

  if (missing) {
    return (
      <div className="sh-acc-page">
        <div className="sh-container sh-trk sh-trk-missing">
          <DolphinMascot mood="sad" className="sh-trk-mascot" />
          <h1>{t(`track.${missing}.title`)}</h1>
          <p>{t(`track.${missing}.text`)}</p>
          <Link href="/iletisim" className="sh-btn sh-btn--white">
            {t('track.contact')}
          </Link>
        </div>
      </div>
    )
  }
  if (!booking) return <AccountLoading />

  return (
    <div className="sh-acc-page">
      <div className="sh-container sh-trk">
        <Status b={booking} />
        {error && (
          <p className="sh-trk-error" role="alert">
            {error}
          </p>
        )}
        {booking.status === 'OFFERED' && <Offer b={booking} busy={busy} act={act} />}
        {booking.boarding && <BoardingCard b={booking} boarding={booking.boarding} />}
        <Reviews b={booking} busy={busy} act={act} />
        <Details b={booking} />
        {booking.canCancel && booking.status !== 'OFFERED' && <Cancel b={booking} busy={busy} act={act} />}
        <p className="sh-trk-foot">{t.rich('track.help', { a: text => <Link href="/iletisim">{text}</Link> })}</p>
      </div>
    </div>
  )
}

type Act = (step: 'accept' | 'cancel' | 'review', body?: { rating: number; comment: string | null; scores?: ReviewScores }) => Promise<void>
interface PartProps {
  b: BookingTrackingDTO
  busy: boolean
  act: Act
}

function useTexts(b: BookingTrackingDTO) {
  const t = useTranslations('bookings')
  const locale = useLocale()
  const days = isSameDay(b.startDate, b.endDate) ? formatDayLong(b.startDate, locale) : formatRange(b.startDate, b.endDate, locale)
  const hours = b.startTime && b.endTime ? `${b.startTime}–${b.endTime}${b.endTime <= b.startTime ? ` (${t('nextDay')})` : ''}` : null
  const deadline = b.respondBy
    ? new Date(b.respondBy).toLocaleString(INTL_LOCALE[locale], { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    : null
  return { t, locale, days, hours, deadline, money: (n: number) => formatMoney(n, b.currency, locale) }
}

function Status({ b }: { b: BookingTrackingDTO }) {
  const { t, deadline } = useTexts(b)
  const status = bookingStatus(b.status, t)
  const text =
    b.status === 'PENDING' && deadline
      ? t('track.pendingUntil', { time: deadline })
      : b.status === 'EXPIRED' && b.closedBy === 'GUEST'
        ? t('track.offerExpired')
        : b.status === 'CANCELLED' && b.paid
          ? t('track.refund')
          : status.text
  return (
    <header className="sh-trk-head">
      <div>
        <p className="sh-rsv-status">
          <i className={`sh-ib-dot is-${status.tone}`} aria-hidden="true" />
          {status.label}
        </p>
        <h1>{status.title}</h1>
        <p>{text}</p>
        {b.rejectionNote && <p className="sh-rsv-note">{t('captainNote', { note: b.rejectionNote })}</p>}
        {(b.status === 'REJECTED' || b.status === 'EXPIRED') && (
          <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
            {t('explore')}
          </Link>
        )}
      </div>
      {(b.status === 'APPROVED' || b.status === 'REJECTED') && (
        <DolphinMascot mood={b.status === 'APPROVED' ? 'happy' : 'sad'} className="sh-trk-mascot" />
      )}
    </header>
  )
}

/** Kaptan, misafirin gördüğü tahminden başka bir fiyat yazdı: karar misafirin. */
function Offer({ b, busy, act }: PartProps) {
  const { t, deadline, money } = useTexts(b)
  return (
    <section className="sh-trk-box">
      <h2>{t('track.offer.title')}</h2>
      <dl className="sh-trk-prices">
        {b.estimatedPrice != null && (
          <div>
            <dt>{t('track.offer.before')}</dt>
            <dd>{money(b.estimatedPrice)}</dd>
          </div>
        )}
        <div className="is-new">
          <dt>{t('track.offer.now')}</dt>
          <dd>{b.totalPrice != null ? money(b.totalPrice) : '—'}</dd>
        </div>
      </dl>
      <p>{t('track.offer.text', { time: deadline ?? '' })}</p>
      <div className="sh-trk-actions">
        <button type="button" className="sh-btn sh-btn--navy" disabled={busy} onClick={() => act('accept')}>
          {t('track.offer.accept')}
        </button>
        <button type="button" className="sh-btn sh-btn--white" disabled={busy} onClick={() => act('cancel')}>
          {t('track.offer.decline')}
        </button>
      </div>
    </section>
  )
}

/** Biniş kartı: yer, saat, kaptan ve yanına alınacaklar tek ekranda. */
function BoardingCard({ b, boarding }: { b: BookingTrackingDTO; boarding: NonNullable<BookingTrackingDTO['boarding']> }) {
  const { t, days, hours } = useTexts(b)
  const spot = boarding.latitude != null && boarding.longitude != null ? `${boarding.latitude},${boarding.longitude}` : boarding.place
  const map = spot ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot)}` : null
  return (
    <section className="sh-trk-box sh-trk-card">
      <div className="sh-trk-card-head">
        <h2>{t('track.boarding.title')}</h2>
        <span>{b.reference}</span>
      </div>
      <ul className="sh-trk-facts">
        <li>
          <CalendarDays size={24} />
          <div>
            <small>{t('track.boarding.when')}</small>
            <b>{days}</b>
            <span>{hours ?? t('track.boarding.noHours')}</span>
          </div>
        </li>
        <li>
          <MeetingPin size={24} />
          <div>
            <small>{t('track.boarding.where')}</small>
            <b>{boarding.place ?? t('track.boarding.noPlace')}</b>
            {map && (
              <a href={map} target="_blank" rel="noopener noreferrer">
                {t('track.boarding.map')}
              </a>
            )}
          </div>
        </li>
        <li>
          <CaptainHat size={24} />
          <div>
            <small>{t('track.boarding.captain')}</small>
            <b>{boarding.captainName ?? t('track.boarding.noCaptain')}</b>
            <span>{b.boat.name}</span>
            {(boarding.captainPhone || boarding.captainEmail) && (
              <div className="sh-trk-contact">
                {boarding.captainPhone && (
                  <a href={phoneHref(boarding.captainPhone) ?? undefined} aria-label={t('track.boarding.call', { phone: boarding.captainPhone })}>
                    {boarding.captainPhone}
                  </a>
                )}
                {boarding.captainEmail && (
                  <a href={`mailto:${boarding.captainEmail}`} aria-label={t('track.boarding.mail', { email: boarding.captainEmail })}>
                    {boarding.captainEmail}
                  </a>
                )}
              </div>
            )}
          </div>
        </li>
        <li>
          <Guests size={24} />
          <div>
            <small>{t('track.boarding.guests')}</small>
            <b>{t('guests', { count: b.guestCount })}</b>
            <span>{b.guestName}</span>
          </div>
        </li>
      </ul>
      <div className="sh-trk-bring">
        <h3>{t('track.boarding.bring')}</h3>
        <ul>
          {BRING.map(k => (
            <li key={k}>{t(`track.bring.${k}`)}</li>
          ))}
        </ul>
      </div>
      {boarding.calendarUrl && (
        <a href={boarding.calendarUrl} target="_blank" rel="noopener noreferrer" className="sh-btn sh-btn--white">
          {t('addToCalendar')}
        </a>
      )}
    </section>
  )
}

function Stars({ value }: { value: number }) {
  const t = useTranslations('bookings')
  return (
    <span className="sh-trk-stars" role="img" aria-label={t('track.review.of5', { rating: value })}>
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} size={18} strokeWidth={1.6} className={n <= value ? 'is-on' : ''} aria-hidden="true" />
      ))}
    </span>
  )
}

function Reviews({ b, busy, act }: PartProps) {
  const t = useTranslations('bookings')
  const [rating, setRating] = useState(0)
  const [scores, setScores] = useState<ReviewScores>({})
  const [comment, setComment] = useState('')
  const { canReview, mine, theirs } = b.reviews
  if (!canReview && !mine && !theirs) return null
  const shown = (title: string, r: BookingReviewDTO) => (
    <div className="sh-trk-review">
      <h3>{title}</h3>
      <Stars value={r.rating} />
      {r.comment && <p>{r.comment}</p>}
    </div>
  )
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (rating) void act('review', { rating, comment: comment.trim() || null, scores })
  }
  return (
    <section className="sh-trk-box">
      <h2>{t(canReview ? 'track.review.title' : 'track.review.titleDone')}</h2>
      {canReview && (
        <form onSubmit={send}>
          <p>{t('track.review.text')}</p>
          <fieldset className="sh-trk-rate">
            <legend className="sr-only">{t('track.review.choose')}</legend>
            {[1, 2, 3, 4, 5].map(n => (
              <label key={n} className={n <= rating ? 'is-on' : ''}>
                <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
                <Star size={32} strokeWidth={1.5} aria-hidden="true" />
                <span className="sr-only">{t('track.review.of5', { rating: n })}</span>
              </label>
            ))}
          </fieldset>
          {rating > 0 && (
            <div className="sh-trk-aspects">
              <p>{t('track.review.aspects')}</p>
              {REVIEW_ASPECTS.map(key => (
                <fieldset key={key}>
                  <legend>{t(`track.review.aspect.${key}`)}</legend>
                  <div className="sh-trk-rate">
                    {[1, 2, 3, 4, 5].map(n => (
                      <label key={n} className={n <= (scores[key] ?? 0) ? 'is-on' : ''}>
                        <input type="radio" name={key} value={n} checked={scores[key] === n} onChange={() => setScores({ ...scores, [key]: n })} className="sr-only" />
                        <Star size={24} strokeWidth={1.5} aria-hidden="true" />
                        <span className="sr-only">{t('track.review.of5', { rating: n })}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
          <label className="sh-co-field">
            <span className="sr-only">{t('track.review.comment')}</span>
            <textarea value={comment} maxLength={1000} onChange={e => setComment(e.target.value)} placeholder={t('track.review.comment')} />
          </label>
          <button type="submit" className="sh-btn sh-btn--navy" disabled={busy || !rating}>
            {t('track.review.send')}
          </button>
        </form>
      )}
      {mine && shown(t('track.review.mine'), mine)}
      {theirs && shown(t('track.review.theirs'), theirs)}
      {mine && !theirs && <p>{t('track.review.waiting')}</p>}
    </section>
  )
}

function Details({ b }: { b: BookingTrackingDTO }) {
  const { t, locale, days, hours, money } = useTexts(b)
  const boatT = useTranslations('boat')
  const agreed = b.totalPrice != null && b.status !== 'PENDING'
  /** Dökümü API Türkçe yazar: "Tavuk Izgara Menü, 4 kişi", "Servis ücreti". */
  const lineLabel = (label: string) => {
    if (label === 'Servis ücreti') return t('track.serviceFee')
    const [, name, people] = label.match(/^(.+), (\d+) kişi$/) ?? []
    return name && people ? `${offerName(name, boatT, locale)} · ${t('people', { count: people })}` : offerName(label, boatT, locale)
  }
  return (
    <section className="sh-trk-details">
      <Link href={`/listing/${b.boat.id}`} className="sh-rsv-photo" tabIndex={-1} aria-hidden="true">
        {b.boat.coverPhoto ? <Image src={b.boat.coverPhoto} alt="" fill sizes="132px" /> : <Sailboat size={26} strokeWidth={1.4} />}
      </Link>
      <div>
        <h2>
          <Link href={`/listing/${b.boat.id}`}>{b.boat.name}</Link>
        </h2>
        <p>
          {days}
          {hours ? ` · ${hours}` : ''}
        </p>
        <p>
          {t('guests', { count: b.guestCount })} · {t('track.reference', { ref: b.reference })}
        </p>
      </div>
      {(b.estimateLines?.length || agreed) && (
        <dl>
          {/* Kaptan başka bir fiyat yazdıysa eski döküm toplamı tutmaz. */}
          {(!agreed || b.totalPrice === b.estimatedPrice) &&
            b.estimateLines?.map((l, i) => (
              <div key={i}>
                <dt>{i === 0 && locale !== 'tr' ? t('track.rental') : lineLabel(l.label)}</dt>
                <dd>{money(l.amount)}</dd>
              </div>
            ))}
          <div className="is-total">
            <dt>{t(agreed ? 'track.total' : 'track.estimate')}</dt>
            <dd>{money(agreed ? b.totalPrice! : (b.estimatedPrice ?? 0))}</dd>
          </div>
        </dl>
      )}
    </section>
  )
}

function Cancel({ b, busy, act }: PartProps) {
  const t = useTranslations('bookings')
  const [asking, setAsking] = useState(false)
  const kind = b.status === 'PENDING' ? 'request' : 'booking'
  if (!asking) {
    return (
      <button type="button" className="sh-trk-cancel" onClick={() => setAsking(true)}>
        {t(`track.cancel.${kind}`)}
      </button>
    )
  }
  return (
    <section className="sh-trk-box">
      <h2>{t(`track.cancel.${kind}Title`)}</h2>
      <p>{t(b.paid ? 'track.cancel.paid' : kind === 'request' ? 'track.cancel.requestText' : 'track.cancel.bookingText')}</p>
      <div className="sh-trk-actions">
        <button type="button" className="sh-btn sh-btn--navy" disabled={busy} onClick={() => act('cancel').then(() => setAsking(false))}>
          {t('track.cancel.yes')}
        </button>
        <button type="button" className="sh-btn sh-btn--white" disabled={busy} onClick={() => setAsking(false)}>
          {t('track.cancel.no')}
        </button>
      </div>
    </section>
  )
}

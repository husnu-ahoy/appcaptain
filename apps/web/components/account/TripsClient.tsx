'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { useEffect, useState } from 'react'
import { Sailboat } from 'lucide-react'
import type { BookingDTO } from '@ahoy/shared'
import { fetchMyBookings, fetchMyConversations } from '@/lib/api'
import { useSessionUser } from '@/lib/favorites'
import { formatMoney } from '@/lib/boatFormat'
import { bookingStatus, dayOf, formatRange, isUpcoming, rentalTypeLabel } from '@/lib/bookingDisplay'
import AccountGate, { AccountLoading } from './AccountGate'
import { TripsArt } from './AccountArt'

interface Trip {
  booking: BookingDTO
  conversationId: string | null
}

const byStart = (a: Trip, b: Trip) => dayOf(a.booking.startDate).getTime() - dayOf(b.booking.startDate).getTime()

export default function TripsClient() {
  const t = useTranslations('bookings')
  const { user, ready } = useSessionUser()
  const [trips, setTrips] = useState<Trip[] | null>(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    Promise.all([fetchMyBookings(), fetchMyConversations().catch(() => [])]).then(([bookings, convs]) => {
      if (!alive) return
      const threadOf = new Map(convs.filter(c => c.bookingId).map(c => [c.bookingId as string, c.id]))
      setTrips(bookings.map(b => ({ booking: b, conversationId: threadOf.get(b.id) ?? null })))
    })
    return () => {
      alive = false
    }
  }, [user])

  if (!ready) return <AccountLoading />
  if (!user) {
    return (
      <div className="sh-acc-page">
        <AccountGate art={<TripsArt />} title={t('title')} text={t('signIn')} />
      </div>
    )
  }

  const closed = (t: Trip) => ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(t.booking.status)
  const upcoming = (trips ?? []).filter(t => !closed(t) && t.booking.status !== 'COMPLETED' && isUpcoming(t.booking.endDate)).sort(byStart)
  const past = (trips ?? []).filter(t => !closed(t) && !upcoming.includes(t)).sort((a, b) => byStart(b, a))
  const ended = (trips ?? []).filter(closed).sort((a, b) => byStart(b, a))

  return (
    <div className="sh-acc-page">
      <div className="sh-container">
        <header className="sh-acc-head">
          <h1>{t('title')}</h1>
        </header>

        {trips === null ? (
          <ul className="sh-rsv-list" aria-busy="true" aria-label={t('loading')}>
            {[0, 1].map(i => (
              <li key={i} className="sh-rsv is-skel" aria-hidden="true">
                <span className="sh-rsv-photo" />
                <span className="sh-rsv-main">
                  <i />
                  <i />
                  <i />
                </span>
              </li>
            ))}
          </ul>
        ) : trips.length === 0 ? (
          <div className="sh-acc-empty">
            <div className="sh-acc-art" aria-hidden="true">
              <TripsArt />
            </div>
            <h2>{t('emptyTitle')}</h2>
            <p>{t('emptyText')}</p>
            <Link href="/tekne-kiralama" className="sh-acc-cta">
              {t('explore')}
            </Link>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && (
              <section className="sh-rsv-sect" aria-labelledby="trips-upcoming">
                <h2 id="trips-upcoming">{t('upcoming')}</h2>
                <ul className="sh-rsv-list">
                  {upcoming.map(trip => (
                    <TripRow key={trip.booking.id} trip={trip} large />
                  ))}
                </ul>
              </section>
            )}
            {upcoming.length === 0 && (
              <section className="sh-rsv-sect">
                <div className="sh-rsv-next">
                  <div>
                    <b>{t('noUpcoming')}</b>
                    <p>{t('noUpcomingText')}</p>
                  </div>
                  <Link href="/tekne-kiralama" className="sh-acc-cta sh-acc-cta--ghost">
                    {t('explore')}
                  </Link>
                </div>
              </section>
            )}
            {past.length > 0 && (
              <section className="sh-rsv-sect" aria-labelledby="trips-past">
                <h2 id="trips-past">{t('past')}</h2>
                <ul className="sh-rsv-list">
                  {past.map(trip => (
                    <TripRow key={trip.booking.id} trip={trip} />
                  ))}
                </ul>
              </section>
            )}
            {ended.length > 0 && (
              <section className="sh-rsv-sect" aria-labelledby="trips-ended">
                <h2 id="trips-ended">{t('ended')}</h2>
                <ul className="sh-rsv-list">
                  {ended.map(trip => (
                    <TripRow key={trip.booking.id} trip={trip} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function TripRow({ trip, large = false }: { trip: Trip; large?: boolean }) {
  const t = useTranslations('bookings')
  const boatT = useTranslations('boat')
  const locale = useLocale()
  const { booking: b, conversationId } = trip
  const status = bookingStatus(b.status, t)
  const name = b.boat?.name ?? boatT('boat')
  const thread = conversationId ? `/mesajlarim?c=${encodeURIComponent(conversationId)}` : '/mesajlarim'
  const page = b.trackingPath ?? thread
  const details = [t('guests', { count: b.guestCount }), rentalTypeLabel(b.rentalType, t)].filter(Boolean).join(' · ')
  const price =
    b.totalPrice != null && (b.status === 'OFFERED' || b.status === 'APPROVED' || b.status === 'COMPLETED')
      ? t('total', { amount: formatMoney(b.totalPrice, b.currency, locale) })
      : b.status === 'PENDING'
        ? b.estimatedPrice != null
          ? t('estimate', { amount: formatMoney(b.estimatedPrice, b.currency, locale) })
          : t('pricePending')
        : null

  return (
    <li className={`sh-rsv${large ? ' is-large' : ''}`}>
      <Link href={page} className="sh-rsv-photo" tabIndex={-1} aria-hidden="true">
        {b.boat?.coverPhoto ? (
          <Image src={b.boat.coverPhoto} alt="" fill sizes={large ? '(max-width: 860px) 100vw, 280px' : '120px'} />
        ) : (
          <Sailboat size={large ? 34 : 24} strokeWidth={1.4} />
        )}
      </Link>
      <div className="sh-rsv-main">
        <p className="sh-rsv-status">
          <i className={`sh-ib-dot is-${status.tone}`} aria-hidden="true" />
          {status.label}
        </p>
        <h3>
          <Link href={page}>{name}</Link>
        </h3>
        <p className="sh-rsv-dates">
          {formatRange(b.startDate, b.endDate, locale)}
          {b.startTime && b.endTime ? ` · ${b.startTime}–${b.endTime}${b.endTime <= b.startTime ? ` (${t('nextDay')})` : ''}` : ''}
        </p>
        <p className="sh-rsv-meta">{details}</p>
        {price && <p className="sh-rsv-price">{price}</p>}
        {b.status === 'REJECTED' && b.rejectionNote && <p className="sh-rsv-note">{t('captainNote', { note: b.rejectionNote })}</p>}
        <div className="sh-rsv-actions">
          <Link href={page} className="sh-rsv-btn">
            {t(b.status === 'OFFERED' ? 'answerOffer' : b.status === 'APPROVED' ? 'boardingCard' : 'details')}
          </Link>
          <Link href={thread} className="sh-rsv-link">
            {t('messages')}
          </Link>
          {b.boatId && (
            <Link href={`/listing/${b.boatId}`} className="sh-rsv-link">
              {t('viewListing')}
            </Link>
          )}
        </div>
        {b.calendarUrl && (
          <p className="sh-rsv-cal">
            {t('calendarMissing')}{' '}
            <a href={b.calendarUrl} target="_blank" rel="noopener noreferrer">
              {t('addToCalendar')}
            </a>
          </p>
        )}
      </div>
    </li>
  )
}

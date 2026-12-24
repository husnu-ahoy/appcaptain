'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { INTL_LOCALE } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import Link from '@/i18n/Link'
import { useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock3,
  Headset,
  MapPin,
  MessageCircle,
  Sailboat,
  X,
} from 'lucide-react'
import type { BookingDTO, GuestConversationDTO, PublicBoatOwnerDTO } from '@ahoy/shared'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { SUPPORT } from '@/lib/account'
import type { BoatView } from '@/lib/boatView'
import { bookingStatus, formatDayLong, isSameDay, rentalTypeLabel, type StatusTone } from '@/lib/bookingDisplay'
import { formatMoney } from '@/lib/boatFormat'

/** İlan sayfasının herkese açık verisinden türetilen tekne bilgisi. */
export interface BoatInfo {
  model: BoatView
  owner: PublicBoatOwnerDTO | null
}

const STATUS_ICON: Record<StatusTone, ReactNode> = {
  pending: <Clock3 size={22} strokeWidth={1.8} />,
  ok: <CircleCheck size={22} strokeWidth={1.8} />,
  bad: <CircleX size={22} strokeWidth={1.8} />,
  muted: <CircleX size={22} strokeWidth={1.8} />,
  done: <CalendarCheck size={22} strokeWidth={1.8} />,
}

interface Props {
  conversation: GuestConversationDTO | null
  booking: BookingDTO | undefined
  /** undefined: yükleniyor, null: ilan artık yayında değil */
  boat: BoatInfo | null | undefined
  onClose: () => void
}

export default function InboxDetails({ conversation, booking, boat, onClose }: Props) {
  const t = useTranslations('inbox.panel')
  const bookingsT = useTranslations('bookings')
  const boatT = useTranslations('boat')
  const locale = useLocale()
  const ref = conversation?.booking ?? null
  const status = ref ? bookingStatus(ref.status, bookingsT) : null
  const model = boat?.model
  const title = model?.title ?? conversation?.boat?.name ?? booking?.boat?.name ?? boatT('boat')
  const photos = model?.gallery.length ? model.gallery.map(g => g.url) : booking?.boat?.coverPhoto ? [booking.boat.coverPhoto] : []
  const place = model?.location ? [model.location.marina, model.location.city].filter(Boolean).join(', ') || model.location.summary : null
  const facts = model?.stats ?? []
  const boatId = conversation?.boatId ?? booking?.boatId ?? null

  return (
    <div className="sh-ibd">
      <header className="sh-ibd-head">
        <button type="button" className="sh-ib-icon sh-ibd-back" onClick={onClose} aria-label={t('back')}>
          <ArrowLeft size={20} />
        </button>
        <h2>{t('title')}</h2>
        <button type="button" className="sh-ib-icon sh-ibd-close" onClick={onClose} aria-label={t('close')}>
          <X size={20} />
        </button>
      </header>

      <div className="sh-ibd-body">
        <Gallery photos={photos} title={title} />

        <section className="sh-ibd-boat">
          <h3>{title}</h3>
          {boat === undefined && boatId && (
            <span className="sh-ibd-skel" aria-hidden="true">
              <i />
              <i />
            </span>
          )}
          {(model?.subtitle || model?.boatTypeLabel) && <p>{[model.subtitle, model.boatTypeLabel].filter(Boolean).join(' · ')}</p>}
          {place && (
            <p className="sh-ibd-place">
              <MapPin size={16} strokeWidth={1.8} aria-hidden="true" /> {placeName(place, locale)}
            </p>
          )}
          {facts.length > 0 && <p className="sh-ibd-facts">{facts.join(' · ')}</p>}
          {boat === null && <p className="sh-ibd-muted">{t('offline')}</p>}
          {boatId && boat !== null && (
            <Link href={`/listing/${boatId}`} className="sh-ibd-link">
              {t('viewListing')}
            </Link>
          )}
        </section>

        {status ? (
          <section className={`sh-ibd-status is-${status.tone}`}>
            {/* onaylanan talepte sevinen, onaylanmayanda üzgün yunus; diğer durumlarda simge */}
            {status.tone === 'ok' || status.tone === 'bad' ? (
              <DolphinMascot mood={status.tone === 'ok' ? 'happy' : 'sad'} className="sh-ibd-mascot" />
            ) : (
              <span className="sh-ibd-status-ico" aria-hidden="true">
                {STATUS_ICON[status.tone]}
              </span>
            )}
            <div>
              <b>{status.title}</b>
              {status.text && <p>{status.text}</p>}
              {ref?.status === 'REJECTED' && booking?.rejectionNote && <p className="sh-ibd-quote">“{booking.rejectionNote}”</p>}
              {booking?.trackingPath && (
                <Link href={booking.trackingPath} className="sh-ibd-link">
                  {bookingsT(ref?.status === 'OFFERED' ? 'answerOffer' : 'details')}
                </Link>
              )}
              {ref?.status === 'REJECTED' && (
                <Link href="/tekne-kiralama" className="sh-ibd-link">
                  {t('similar')}
                </Link>
              )}
            </div>
          </section>
        ) : (
          <section className="sh-ibd-status is-muted">
            <span className="sh-ibd-status-ico" aria-hidden="true">
              <CalendarClock size={22} strokeWidth={1.8} />
            </span>
            <div>
              <b>{t('noRequest')}</b>
              <p>{t('noRequestText')}</p>
              {boatId && boat !== null && (
                <Link href={`/listing/${boatId}`} className="sh-ibd-btn">
                  {t('chooseDate')}
                </Link>
              )}
            </div>
          </section>
        )}

        {ref && (
          <section className="sh-ibd-sect">
            <h3>{t('booking')}</h3>
            <dl className="sh-ibd-dl">
              {isSameDay(ref.startDate, ref.endDate) ? (
                <>
                  <div>
                    <dt>{t('date')}</dt>
                    <dd>{formatDayLong(ref.startDate, locale)}</dd>
                  </div>
                  {booking?.startTime && booking.endTime && (
                    <div>
                      <dt>{t('time')}</dt>
                      <dd>
                        {booking.startTime}–{booking.endTime}
                      </dd>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <dt>{t('start')}</dt>
                    <dd>
                      {formatDayLong(ref.startDate, locale)}
                      {booking?.startTime ? `, ${booking.startTime}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('end')}</dt>
                    <dd>
                      {formatDayLong(ref.endDate, locale)}
                      {booking?.endTime ? `, ${booking.endTime}` : ''}
                    </dd>
                  </div>
                </>
              )}
              {booking && (
                <div>
                  <dt>{t('guest')}</dt>
                  <dd>{t('guests', { count: booking.guestCount })}</dd>
                </div>
              )}
              {rentalTypeLabel(booking?.rentalType, bookingsT) && (
                <div>
                  <dt>{t('rental')}</dt>
                  <dd>{rentalTypeLabel(booking?.rentalType, bookingsT)}</dd>
                </div>
              )}
              {booking && (
                <div>
                  <dt>{t('requested')}</dt>
                  <dd>{new Date(booking.createdAt).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })}</dd>
                </div>
              )}
            </dl>
          </section>
        )}

        {ref && (ref.status === 'PENDING' || ref.status === 'OFFERED' || ref.status === 'APPROVED' || ref.status === 'COMPLETED') && (
          <section className="sh-ibd-sect">
            <h3>{t('price')}</h3>
            {booking?.totalPrice != null && ref.status !== 'PENDING' ? (
              <dl className="sh-ibd-dl">
                <div className="is-total">
                  <dt>{t('total')}</dt>
                  <dd>{formatMoney(booking.totalPrice, booking.currency, locale)}</dd>
                </div>
              </dl>
            ) : (
              <p className="sh-ibd-muted">
                {t(ref.status === 'PENDING' ? 'pricePending' : 'priceAsk')}
              </p>
            )}
          </section>
        )}

        {model?.cancellationLabel && (
          <section className="sh-ibd-sect">
            <h3>{t('cancellation')}</h3>
            <p className="sh-ibd-text">{t.rich('cancellationText', { policy: model.cancellationLabel, b: text => <b>{text}</b> })}</p>
          </section>
        )}

        <section className="sh-ibd-sect">
          <h3>{t('help')}</h3>
          <ul className="sh-ibd-help">
            <li>
              <a href={SUPPORT.whatsapp.href} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={20} strokeWidth={1.7} aria-hidden="true" />
                <span>
                  {t('whatsapp')}
                  <small>{SUPPORT.whatsapp.label}</small>
                </span>
              </a>
            </li>
            <li>
              <a href={SUPPORT.phone.href}>
                <Headset size={20} strokeWidth={1.7} aria-hidden="true" />
                <span>
                  {t('phone')}
                  <small>{SUPPORT.phone.label}</small>
                </span>
              </a>
            </li>
          </ul>
        </section>
      </div>
    </div>
  )
}

function Gallery({ photos, title }: { photos: string[]; title: string }) {
  const t = useTranslations('inbox.panel')
  const [index, setIndex] = useState(0)
  const count = photos.length
  if (count === 0) {
    return (
      <div className="sh-ibd-gallery is-empty" aria-hidden="true">
        <Sailboat size={40} strokeWidth={1.4} />
      </div>
    )
  }
  const i = Math.min(index, count - 1)
  const src = photos[i] ?? photos[0]!
  return (
    <div className="sh-ibd-gallery">
      <Image key={src} src={src} alt={i === 0 ? title : ''} fill sizes="(max-width: 860px) 100vw, 360px" />
      {count > 1 && (
        <>
          <button type="button" className="sh-ibd-nav is-prev" onClick={() => setIndex((i - 1 + count) % count)} aria-label={t('previousPhoto')}>
            <ChevronLeft size={18} strokeWidth={2.2} />
          </button>
          <button type="button" className="sh-ibd-nav is-next" onClick={() => setIndex((i + 1) % count)} aria-label={t('nextPhoto')}>
            <ChevronRight size={18} strokeWidth={2.2} />
          </button>
          <span className="sh-ibd-dots" aria-hidden="true">
            {photos.slice(0, 5).map((p, n) => (
              <i key={p} className={n === Math.min(i, 4) ? 'is-on' : undefined} />
            ))}
          </span>
        </>
      )}
    </div>
  )
}

'use client'

import Image from 'next/image'
import Link from '@/i18n/Link'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { CalendarCheck, Check, ChevronLeft, ChevronRight, Heart, MapPin, Star } from 'lucide-react'
import { CaptainHat as ShipWheel, Gift, InstantBolt as Zap, Medal } from '@/components/icons/ahoyIcons'
import type { ListingSurface } from '@ahoy/shared'
import type { PublicBoatSummary } from '@/lib/api'
import AuthModal from '@/components/auth/AuthModal'
import { INTL_LOCALE } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import { boatTypeLabel, cleanText, formatMoney, lowestPrice, priceUnit } from '@/lib/boatFormat'
import { setPendingFavorite, useFavorites } from '@/lib/favorites'
import { countListing } from '@/lib/listingStats'
import { listingPathOf } from '@/lib/listingUrl'
import { useListingSeen } from '@/lib/useListingSeen'

/** Kart galerisinde gösterilecek en fazla fotoğraf (nokta sayısı da bu kadar). */
const MAX_PHOTOS = 5

/**
 * Tekne kartı — kaydırmalı fotoğraf galerisi (noktalar + masaüstünde oklar),
 * rozetler, favori kalbi, marka · yıl · şehir satırı, kapasite satırı,
 * küçük özellik etiketleri ve fiyat alanı (Airbnb tarzı sade düzen).
 */
export default function BoatListCard({
  boat,
  query,
  onHover,
  active = false,
  mark,
  surface = 'list',
}: {
  boat: PublicBoatSummary
  /** ör. "start=2026-11-29&end=2026-12-03" */
  query?: string
  /** Search map: the card under the pointer lights up its marker (null on leave). */
  onHover?: (id: string | null) => void
  /** Search map: this boat's marker is selected or hovered. */
  active?: boolean
  /** Arananın yerine önerildiyse neden önerildiği: "Ertesi gün müsait · 13 Oca", "3 km uzakta · Bebek". */
  mark?: { kind: 'time' | 'place'; text: string }
  /** Kartın durduğu yer (ilan sayaçları). */
  surface?: ListingSurface
}) {
  const cardRef = useRef<HTMLElement>(null)
  useListingSeen(cardRef, boat.isSample ? null : boat.id, surface)
  const t = useTranslations('boat')
  const locale = useLocale()
  const href = `${listingPathOf(boat)}${query ? `?${query}` : ''}`
  const title = cleanText(boat.title ?? t('untitled'))
  const price = lowestPrice(boat.pricing)
  const type = boatTypeLabel(boat.boatType, t)
  const photos = (boat.photoUrls?.length ? boat.photoUrls : boat.coverPhotoUrl ? [boat.coverPhotoUrl] : []).slice(0, MAX_PHOTOS)

  const meta = [boat.brand ? cleanText(boat.brand) : type, boat.productionYear, boat.city ? placeName(cleanText(boat.city), locale) : null]
    .filter(Boolean)
    .join(' · ')
  // Kısa teknik satır: misafir · kabin · yatak · boy (her madde tek parça kalır, satır sonunda nokta kalmaz)
  const specs = [
    boat.capacity ? t('card.guests', { count: boat.capacity }) : null,
    boat.cabinCount ? t('card.cabins', { count: boat.cabinCount }) : null,
    boat.berths ? t('card.berths', { count: boat.berths }) : null,
    boat.length ? `${boat.length} m` : null,
  ].filter(Boolean) as string[]
  const chips = [
    boat.crewCount ? { key: 'crew', icon: <ShipWheel size={14} strokeWidth={1.8} aria-hidden="true" />, text: t('card.crewed') } : null,
    boat.freeCancellationDays === 1
      ? { key: 'cancel', icon: <Check size={14} strokeWidth={2.4} className="sh-bc-ok" aria-hidden="true" />, text: t('cancellation.title', { days: 1 }) }
      : null,
  ].filter(Boolean) as { key: string; icon: ReactNode; text: string }[]

  /* ---------- galeri ---------- */
  const trackRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const onScroll = useCallback(() => {
    const el = trackRef.current
    if (el) setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
  }, [])
  const go = (dir: number) => {
    const el = trackRef.current
    if (!el) return
    const next = Math.min(photos.length - 1, Math.max(0, index + dir))
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' })
  }

  /* ---------- favori + giriş ---------- */
  const fav = useFavorites()
  const saved = fav.isFavorite(boat.id)
  const [auth, setAuth] = useState(false)
  const closeAuth = useCallback(() => setAuth(false), [])
  const toggleFav = () => {
    if (!fav.ready) return
    if (!fav.user) {
      setPendingFavorite(boat.id)
      setAuth(true)
      return
    }
    void fav.toggle(boat.id, surface).catch(() => {})
  }

  return (
    <article
      ref={cardRef}
      onClickCapture={e => {
        if (!boat.isSample && (e.target as Element).closest('a')) countListing(boat.id, 'click', surface)
      }}
      className={`sh-bc${active ? ' is-active' : ''}`}
      onMouseEnter={onHover ? () => onHover(boat.id) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
    >
      <div className="sh-bc-media">
        {photos.length > 0 ? (
          <div className="sh-bc-track" ref={trackRef} onScroll={onScroll}>
            {photos.map((src, i) => (
              <Link key={src} href={href} className="sh-bc-slide" tabIndex={i === 0 ? 0 : -1} aria-label={i === 0 ? title : undefined} aria-hidden={i === 0 ? undefined : true}>
                <Image src={src} alt={i === 0 ? title : ''} fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 420px" />
              </Link>
            ))}
          </div>
        ) : (
          <Link href={href} className="sh-bc-noimg" aria-label={title} />
        )}

        <div className="sh-bc-badges">
          {boat.guestFavorite && (
            <span className="sh-bc-badge sh-bc-badge--fav">
              <Medal size={14} strokeWidth={2} aria-hidden="true" /> {t('card.guestFavorite')}
            </span>
          )}
          {boat.isSample && <span className="sh-bc-badge sh-bc-badge--sample">{t('sample')}</span>}
          {type && <span className="sh-bc-badge sh-bc-badge--type">{type}</span>}
          {boat.instantBooking && !boat.isSample && (
            <span className="sh-bc-badge">
              <Zap size={12} strokeWidth={2.4} aria-hidden="true" /> {t('approval.instant')}
            </span>
          )}
        </div>

        <button
          type="button"
          className={`sh-bc-heart${saved ? ' is-saved' : ''}`}
          onClick={toggleFav}
          aria-pressed={saved}
          aria-label={t(saved ? 'card.removeFavorite' : 'card.addFavorite')}
        >
          <Heart size={26} strokeWidth={2} fill={saved ? 'currentColor' : 'rgba(0,0,0,0.25)'} aria-hidden="true" />
        </button>

        {photos.length > 1 && (
          <>
            <button type="button" className="sh-bc-nav sh-bc-prev" onClick={() => go(-1)} disabled={index === 0} aria-label={t('card.previousPhoto')}>
              <ChevronLeft size={18} strokeWidth={2.4} />
            </button>
            <button type="button" className="sh-bc-nav sh-bc-next" onClick={() => go(1)} disabled={index >= photos.length - 1} aria-label={t('card.nextPhoto')}>
              <ChevronRight size={18} strokeWidth={2.4} />
            </button>
            <div className="sh-bc-dots" aria-hidden="true">
              {photos.map((src, i) => (
                <span key={src} className={i === index ? 'is-active' : undefined} />
              ))}
            </div>
          </>
        )}
      </div>

      <Link href={href} className="sh-bc-body">
        {mark && (
          <p className="sh-bc-mark">
            {mark.kind === 'time' ? <CalendarCheck size={15} strokeWidth={2} aria-hidden="true" /> : <MapPin size={15} strokeWidth={2} aria-hidden="true" />}
            {mark.text}
          </p>
        )}
        <div className="sh-bc-row">
          <p className="sh-bc-meta">{meta || title}</p>
          <span className="sh-bc-rate">
            <Star size={14} strokeWidth={0} fill="currentColor" aria-hidden="true" />
            {boat.rating ? boat.rating.toLocaleString(INTL_LOCALE[locale], { maximumFractionDigits: 2 }) : t('card.new')}
            {!!boat.reviewCount && <small>({boat.reviewCount})</small>}
          </span>
        </div>
        {specs.length > 0 && (
          <p className="sh-bc-specs">
            {specs.map(s => (
              <span key={s}>{s}</span>
            ))}
          </p>
        )}
        {chips.length > 0 && (
          <ul className="sh-bc-chips">
            {chips.map(c => (
              <li key={c.key}>
                {c.icon}
                {c.text}
              </li>
            ))}
          </ul>
        )}
      </Link>

      <div className="sh-bc-foot">
        <Link href={href} className="sh-bc-price">
          {price
            ? t.rich('card.price', { price: formatMoney(price.price, price.currency, locale), unit: priceUnit(price.listingModelKey, t), b: text => <b>{text}</b> })
            : t('card.noPrice')}
        </Link>
        {fav.user ? (
          <p className="sh-bc-perk">
            <Gift size={14} strokeWidth={1.9} aria-hidden="true" /> {t('card.cashback')}
          </p>
        ) : (
          <button type="button" className="sh-bc-perk sh-bc-perk--btn" onClick={() => setAuth(true)}>
            <Gift size={14} strokeWidth={1.9} aria-hidden="true" /> {t('card.cashbackSignIn')}
          </button>
        )}
      </div>

      {auth && <AuthModal reason={t('card.signInReason')} onClose={closeAuth} />}
    </article>
  )
}

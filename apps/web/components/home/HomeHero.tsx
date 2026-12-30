'use client'

import imageLoader from '@/lib/imageLoader'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { useLocale, useTranslations } from 'next-intl'
import { INTL_LOCALE } from '@/i18n/config'
import { useRouter } from '@/i18n/navigation'
import { foldText } from '@/i18n/text'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, CalendarDays, Headset, Lock, MapPin, Search, ShieldCheck, X } from 'lucide-react'
import { cmsImageUrl, HOME_IMAGE_FILES, isCmsImageUrl, type HomeImageKey } from '@ahoy/shared'
import { NearMeRow } from '@/components/search/NearMe'
import RangeCalendar from '@/components/sh/RangeCalendar'
import { toISODate } from '@/lib/boatFormat'
import { NEAR_PARAM } from '@/lib/myLocation'
import { HERO, HERO_C, HERO_SUGGESTIONS, HERO_TABS, PROMOS, type HeroTab } from './content'
import DealBanner from './DealBanner'
import { HomeImage, useHomeImage, type HomeImageData } from './HomeImages'
import PickerSheet from '@/components/sh/PickerSheet'
import type { HeroTicket } from './heroTicket'
import { destinationByName } from '@/lib/destinations'

/** İki sekmede de tek tarih alanı: seçilen gün (teknede giriş günü). */
type Picker = 'day'
/** Alttan açılan pencereler: tarih seçimi ve telefonda yer seçimi. */
type Sheet = Picker | 'place'
type Field = 'location' | Picker | null

/** Bu genişlikte tarih seçimi alttan açılan pencerede yapılır (ahoy.css ile aynı kırılım). */
const MOBILE = '(max-width: 860px)'
/** Hero C: her fotoğraf bu kadar ekranda kalır; diğer fotoğraflar ilk fotoğraftan bu kadar sonra yüklenir. */
/** Sanity'deki fotoğrafı Sanity'nin CDN'i, sitedeki yedek dosyanın boyları derlemede hazırdır (lib/imageLoader). */
const optimized = (src: string, w: number) => (isCmsImageUrl(src) ? cmsImageUrl(src, w) : imageLoader({ src, width: w }))
const optimizedSet = (src: string, widths: number[]) => widths.map(w => `${optimized(src, w)} ${w}w`).join(', ')

const SLIDE_MS = 6500
const SLIDES_AFTER_MS = 2500

const TRUST_ICONS = [ShieldCheck, Lock, Headset]

/** Pencere başlıkları: home.hero anahtarları. */
const PICKER_TITLE = { day: 'pickDay', place: 'whereTo' } as const satisfies Record<Sheet, string>

/**
 * Ana sayfa hero'su (tasarım: "Hero B · bilet fiyatına denize çık").
 * Solda başlık ve sekmeli arama, sağda bilet fiyatlı fotoğraf kartı.
 *   Tekneler   → yer, giriş günü → /tekne-kiralama?start=…
 *   Deneyimler → yer, gün        → /deneyimler?tarih=…
 * Seçilen gün ilan/deneyim sayfasındaki rezervasyon kartına taşınır; teknede çıkış
 * günü ve saatler orada seçilir. Gün iki sekme arasında korunur.
 *
 * variant "c" (deneme): aynı arama, tam genişlik koy fotoğrafının üstünde; altında
 * arama kutusunu dolduran popüler rotalar, köşede bilet fiyatı.
 */
export default function HomeHero({
  ticket,
  variant = 'b',
  destinations = [],
}: {
  ticket: HeroTicket
  variant?: 'b' | 'c'
  /** Published destinations: a matching place opens its page (/tekne-kiralama/{slug}). */
  destinations?: Array<{ name: string; slug: string }>
}) {
  const t = useTranslations('home.hero')
  const b = useTranslations('home.heroB')
  const promo = useTranslations('home.promos')
  const locale = useLocale()
  const router = useRouter()
  const cmsImage = useHomeImage()
  // Sanity'nin fotoğrafı açılmazsa hero sitedeki yedek dosyalara döner (HomeImage'daki kuralın aynısı).
  const [ownPhotos, setOwnPhotos] = useState(false)
  const image = (place: HomeImageKey): HomeImageData => (ownPhotos ? { src: HOME_IMAGE_FILES[place] } : cmsImage(place))
  const firstPhoto = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const el = firstPhoto.current
    if (el?.complete && el.currentSrc && el.naturalWidth === 0) setOwnPhotos(true)
  }, [])
  const [tab, setTab] = useState<HeroTab>('rental')
  const [field, setField] = useState<Field>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  // Alttan açılan pencere kapanınca klavye odağı onu açan alana döner (yoksa sayfanın başına düşüyordu).
  const sheetOpener = useRef<HTMLElement | null>(null)
  const returningFocus = useRef(false)
  const openSheet = useCallback((next: Sheet) => {
    sheetOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setSheet(next)
  }, [])
  // Telefon düzeni: yer ve tarih seçimleri alttan açılan pencerede (ilk boyamada masaüstü varsayılır).
  const [mobile, setMobile] = useState(false)
  const [location, setLocation] = useState('')
  const [day, setDay] = useState<Date | null>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const placeRef = useRef<HTMLInputElement>(null)
  const closeSheet = useCallback(() => {
    setSheet(null)
    const el = sheetOpener.current
    if (!el) return
    returningFocus.current = true // yer alanına odak dönünce pencere yeniden açılmasın
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true })
      setTimeout(() => (returningFocus.current = false), 0)
    })
  }, [])

  // Hero C fotoğrafları: ilki sayfayla gelir (LCP); diğerleri biraz sonra yüklenir ve yüklenince sıraya girer.
  // Yeni fotoğraf öncekinin üstünde belirir (önceki altta tam görünür kalır, arada koyu zemin görünmez).
  const [slide, setSlide] = useState(0)
  const [prevSlide, setPrevSlide] = useState<number | null>(null)
  const [moreSlides, setMoreSlides] = useState(false)
  const slideReady = useRef<boolean[]>(HERO_C.slides.map((_, i) => i === 0))
  // Sekme arka plandayken ya da sıradaki fotoğraf inmemişken sayaç yeniden kurulur.
  const [slideWait, setSlideWait] = useState(0)
  const showSlide = (i: number) => {
    if (i === slide) return
    setPrevSlide(slide)
    setSlide(i)
  }

  useEffect(() => {
    // Hareket azaltma tercihinde ilk fotoğraf sabit kalır (diğerleri hiç yüklenmez).
    if (variant !== 'c' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setTimeout(() => setMoreSlides(true), SLIDES_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [variant])

  useEffect(() => {
    if (!moreSlides) return
    const t = window.setTimeout(() => {
      const next = (slide + 1) % HERO_C.slides.length
      if (document.hidden || !slideReady.current[next]) {
        setSlideWait(w => w + 1)
        return
      }
      setPrevSlide(slide)
      setSlide(next)
    }, SLIDE_MS)
    return () => window.clearTimeout(t)
  }, [moreSlides, slide, slideWait])

  useEffect(() => {
    const mq = window.matchMedia(MOBILE)
    const apply = () => setMobile(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setField(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setField(null)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const openPicker = (p: Picker) => {
    if (window.matchMedia(MOBILE).matches) {
      setField(null)
      openSheet(p)
    } else {
      setField(f => (f === p ? null : p))
    }
  }

  const places = HERO_SUGGESTIONS.map(s => ({ city: s.city, label: t(`places.${s.key}.name`), sub: t(`places.${s.key}.sub`) }))

  /** "Konumun" seçildi: yer adı yerine misafirin konumuna göre aranır. */
  const nearLabel = useTranslations('nav.near')('value')
  const isNear = location === nearLabel

  const submit = () => {
    const qs = new URLSearchParams()
    // Türkçe dışında yer adı ilanlardaki yazılışıyla aranır ("Istanbul" → "İstanbul").
    const typed = location.trim()
    const known = locale === 'tr' ? undefined : places.find(p => foldText(p.label, locale) === foldText(typed, locale))
    const place = known?.city ?? typed
    // A boat search for a published destination goes to its page; experiences keep the place filter.
    const destination = tab !== 'experience' && !isNear ? destinationByName(destinations, place) : undefined
    if (isNear) qs.set(NEAR_PARAM, '1')
    else if (place && !destination) qs.set('city', place)
    let path = destination ? `/tekne-kiralama/${destination.slug}` : '/tekne-kiralama'
    if (tab === 'rental') {
      if (day) qs.set('start', toISODate(day))
    } else {
      path = '/deneyimler'
      if (day) qs.set('tarih', toISODate(day))
    }
    setField(null)
    const query = qs.toString()
    router.push(query ? `${path}?${query}` : path)
  }

  const suggestions = places.filter(s => !location || isNear || foldText(s.label, locale).includes(foldText(location, locale)))

  /** Telefonda yer seçimi: pencerede arama kutusu ve öneriler. */
  const placeBody = (close: () => void): ReactNode => (
    <div className="sh-hb-place">
      <label className="sh-hb-place-input">
        <Search size={20} strokeWidth={2} aria-hidden="true" />
        <input
          autoFocus
          value={location}
          onChange={e => setLocation(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              close()
              submit()
            }
          }}
          placeholder={t('placeExample')}
          aria-label={t('place')}
          autoComplete="off"
          enterKeyHint="search"
        />
        {location && (
          <button type="button" className="sh-hb-place-clear" onClick={() => setLocation('')} aria-label={t('clear')}>
            <X size={16} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </label>
      {(!location || isNear) && (
        <div className="sh-hb-place-list">
          <NearMeRow
            mode={tab}
            onLocated={() => {
              setLocation(nearLabel)
              close()
            }}
          />
        </div>
      )}
      <p className="sh-hb-place-title">{location && !isNear ? t('matching') : t('popular')}</p>
      <div className="sh-hb-place-list">
        {suggestions.length === 0 && <p className="sh-hb-note">{t('noSuggestion')}</p>}
        {suggestions.map(s => (
          <button
            key={s.label}
            type="button"
            className="sh-pop-item"
            onClick={() => {
              setLocation(s.label)
              close()
            }}
          >
            <MapPin size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>
              <b>{s.label}</b>
              <span>{s.sub}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="sh-hb-pick-foot">
        <button type="button" className="sh-btn sh-btn--navy" onClick={close}>
          {t('done')}
        </button>
      </div>
    </div>
  )

  /** Tek gün takvimi: masaüstünde açılır kutuda, telefonda alttan açılan pencerede; gün seçilince kapanır. */
  const pickerBody = (close: () => void): ReactNode => (
    <RangeCalendar
      single
      value={{ start: day, end: day }}
      onChange={r => {
        setDay(r.start)
        if (r.start) close()
      }}
    />
  )

  const dateField = (p: Picker, label: string, value: string | null, empty: string) => (
    <button
      type="button"
      className={`sh-hb-field${field === p ? ' is-active' : ''}`}
      aria-haspopup="dialog"
      aria-expanded={field === p || sheet === p}
      onClick={() => openPicker(p)}
    >
      <CalendarDays className="sh-hb-ico" size={24} strokeWidth={1.9} aria-hidden="true" />
      <span className="sh-hb-text">
        <span className="sh-hb-label">{label}</span>
        <span className={`sh-hb-value${value ? '' : ' is-empty'}`}>{value ?? empty}</span>
      </span>
    </button>
  )

  // data-hero-search: header bu kutu ekrandan çıkınca kompakt aramaya geçer (iki düzende de)
  const search = (
    <div className="sh-hb-search" data-hero-search>
      <div className="sh-hb-tabs" role="tablist" aria-label={t('searchType')}>
        {HERO_TABS.map(key => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? 'is-active' : undefined}
            onClick={() => {
              setTab(key)
              setField(null)
            }}
          >
            {t(`tabs.${key}`)}
          </button>
        ))}
      </div>

      <div className="sh-hb-bar" ref={barRef} role="search" aria-label={t(`search.${tab}`)}>
        <div
          className={`sh-hb-field sh-hb-field--place${field === 'location' ? ' is-active' : ''}`}
          onClick={() => (mobile ? openSheet('place') : placeRef.current?.focus())}
        >
          <MapPin className="sh-hb-ico" size={24} fill="currentColor" stroke="#fff" strokeWidth={1.6} aria-hidden="true" />
          <span className="sh-hb-text">
            <label className="sh-hb-label" htmlFor="sh-hb-place">
              {t('place')}
            </label>
            <input
              id="sh-hb-place"
              ref={placeRef}
              className="sh-hb-value"
              value={location}
              onChange={e => setLocation(e.target.value)}
              onFocus={e => {
                if (returningFocus.current) return
                if (isNear) e.currentTarget.select()
                if (mobile) {
                  sheetOpener.current = placeRef.current
                  placeRef.current?.blur()
                  setSheet('place')
                } else setField('location')
              }}
              onKeyDown={e => {
                if (e.key === 'Enter') submit()
              }}
              placeholder={t('placeExample')}
              autoComplete="off"
              enterKeyHint="search"
              readOnly={mobile}
              aria-haspopup={mobile ? 'dialog' : undefined}
            />
          </span>
          {!mobile && field === 'location' && suggestions.length > 0 && (
            <div className="sh-pop sh-pop-list" onClick={e => e.stopPropagation()}>
              {(!location || isNear) && (
                <NearMeRow
                  mode={tab}
                  onLocated={() => {
                    setLocation(nearLabel)
                    setField('day')
                  }}
                />
              )}
              {suggestions.map(s => (
                <button
                  key={s.label}
                  type="button"
                  className="sh-pop-item"
                  onClick={() => {
                    setLocation(s.label)
                    if (window.matchMedia(MOBILE).matches) setField(null)
                    else setField('day')
                  }}
                >
                  <b>{s.label}</b>
                  <span>{s.sub}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {dateField('day', t('date'), day ? day.toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' }) : null, t('pickDay'))}

        <button type="button" className="sh-hb-go" onClick={() => submit()} aria-label={t(`search.${tab}`)}>
          <Search size={22} strokeWidth={2.2} aria-hidden="true" />
          <span>{t(`search.${tab}`)}</span>
        </button>

        {field && field !== 'location' && (
          <div className="sh-pop sh-pop--center sh-hb-pop" role="dialog" aria-label={t(PICKER_TITLE[field])}>
            <p className="sh-pop-title">{t(PICKER_TITLE[field])}</p>
            {pickerBody(() => setField(null))}
          </div>
        )}
      </div>

    </div>
  )

  const heroC = (
    <div className="sh-hc">
      <div className="sh-hc-media" aria-hidden="true">
        {/* Telefonda kart 300 px yüksek, fotoğraf ≈600 px genişlikte çizilir; 861–1023 px'de kutudan ≈1,2 kat geniş. */}
        {HERO_C.slides.map((s, i) =>
          i === 0 || moreSlides ? (
            <div
              key={s.desktop}
              className={`sh-hc-slide${i === slide ? ' is-active' : i === prevSlide ? ' is-prev' : ''}`}
              style={{ '--pos': image(s.desktop).position ?? s.pos, '--pos-m': image(s.phone).position ?? s.mob } as CSSProperties}
            >
              {/* Telefon ve masaüstü için ayrı fotoğraf (sanat yönetimi): <picture> yalnız uyan kaynağı indirir.
                  Boyutlar Sanity'nin CDN'inden gelir. */}
              <picture>
                <source media="(max-width: 860px)" srcSet={optimizedSet(image(s.phone).src, [640, 828, 1080])} sizes="100vw" />
                <img
                  ref={i === 0 ? firstPhoto : undefined}
                  onError={() => setOwnPhotos(true)}
                  src={optimized(image(s.desktop).src, 1920)}
                  srcSet={optimizedSet(image(s.desktop).src, [1080, 1920, 2560])}
                  sizes="100vw"
                  alt=""
                  decoding="async"
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : undefined}
                  onLoad={() => {
                    slideReady.current[i] = true
                  }}
                />
              </picture>
            </div>
          ) : null,
        )}
      </div>
      {moreSlides && (
        <div className="sh-hc-dots" role="group" aria-label={t('photos')}>
          {HERO_C.slides.map((s, i) => (
            <button
              key={s.desktop}
              type="button"
              className={i === slide ? 'is-active' : undefined}
              aria-label={t('photo', { number: i + 1, total: HERO_C.slides.length })}
              aria-current={i === slide ? 'true' : undefined}
              onClick={() => showSlide(i)}
            >
              <span className="sh-hc-dot">
                {/* Aktif noktanın dolgusu fotoğrafın ekranda kalma süresince uzar. */}
                {i === slide && <span key={`${slide}-${slideWait}`} className="sh-hc-dot-fill" style={{ animationDuration: `${SLIDE_MS}ms` }} />}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="sh-container sh-hc-inner">
        {/* Telefonda da fotoğraf bütün bloğun arkasındadır: başlık, arama kartı ve popüler rotalar fotoğrafın üstünde. */}
        <div className="sh-hc-copy">
          <h1 className="sh-hc-title">
            <span className="l1">{t('title1')}</span> <span className="l2">{t('title2')}</span>
          </h1>
          <p className="sh-hc-lede">{t('lede')}</p>
        </div>

        {search}

        <div
          className={`sh-hc-places${!mobile && field && (field !== 'location' || suggestions.length > 0) ? ' is-dim' : ''}`}
          role="group"
          aria-label={t('routes')}
        >
          <span className="sh-hc-places-label">{t('routes')}</span>
          {HERO_C.places.map(place => (
            <button
              key={place}
              type="button"
              className={location === place ? 'is-on' : undefined}
              aria-pressed={location === place}
              onClick={() => {
                // Yer arama kutusuna yazılır; aramayı misafir "Ara" ile başlatır (Hüsnü, 12-23).
                setLocation(place)
                setField(null)
              }}
            >
              <MapPin size={15} strokeWidth={2} aria-hidden="true" />
              {place}
            </button>
          ))}
        </div>

      </div>

    </div>
  )

  return (
    <section className={`sh-hero${variant === 'c' ? ' sh-hero--c' : ''}`} aria-label="AhoyBoat">
      {variant === 'c' ? (
        heroC
      ) : (
        <div className="sh-container sh-hb">
          <div className="sh-hb-copy">
            <p className="sh-hb-chip">{b('chip')}</p>
            <h1 className="sh-hb-title">
              <span className="l1">{b('title1')}</span>
              <span className="l2">{b('title2')}</span>
            </h1>
            <p className="sh-hb-lede">{b('lede')}</p>

            {search}

            <ul className="sh-hb-trust">
              {HERO.trust.map((key, i) => {
                const Icon = TRUST_ICONS[i] ?? ShieldCheck
                return (
                  <li key={key}>
                    <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                    {b(`trust.${key}`)}
                  </li>
                )
              })}
            </ul>
          </div>

          <Link href={HERO.ticket.href} className="sh-hb-photo">
            <Image src={HERO.ticket.img} alt={b('photoAlt')} fill priority sizes="(max-width: 1023px) 100vw, 485px" />
            <span className="sh-hb-ticket">
              <span className="sh-hb-ticket-main">
                <span className="sh-hb-kicker">
                  {b('ticketLabel')}
                  {ticket.sample && <em>{b('sample')}</em>}
                </span>
                <span className="sh-hb-ticket-title">{b('ticketTitle')}</span>
              </span>
              <span className="sh-hb-ticket-price">
                {ticket.price ? (
                  <>
                    <b>{ticket.price}</b>
                    <small>{b('perTicket')}</small>
                  </>
                ) : (
                  <>
                    <b>{b('tours')}</b>
                    <small>
                      {b('look')} <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                    </small>
                  </>
                )}
              </span>
            </span>
          </Link>
        </div>
      )}

      <div className="sh-container sh-promos">
        {PROMOS.map(p => (
          <div key={p.key} className="sh-promo">
            <HomeImage place={p.image} alt="" fill sizes="(max-width: 860px) 84vw, 405px" />
            <p className="sh-promo-title">
              {promo(`${p.key}.line1`)}
              <br />
              {promo(`${p.key}.line2`)}
            </p>
            <Link href={p.href} className="sh-btn sh-btn--white">
              {promo(`${p.key}.cta`)}
            </Link>
          </div>
        ))}
      </div>

      <DealBanner />

      {sheet && (
        <PickerSheet title={t(PICKER_TITLE[sheet])} onClose={closeSheet}>
          {sheet === 'place' ? placeBody(closeSheet) : pickerBody(closeSheet)}
        </PickerSheet>
      )}
    </section>
  )
}

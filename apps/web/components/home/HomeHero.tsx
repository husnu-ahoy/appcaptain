'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, CalendarDays, Headset, Lock, MapPin, Search, ShieldCheck, X } from 'lucide-react'
import { cmsImageUrl, HOME_IMAGE_FILES, isCmsImageUrl, type HomeImageKey } from '@ahoy/shared'
import RangeCalendar from '@/components/sh/RangeCalendar'
import { toISODate } from '@/lib/boatFormat'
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
/** Sanity'deki fotoğrafı Sanity'nin CDN'i, sitedeki yedek dosyayı next/image'ın uç noktası küçültür. */
const optimized = (src: string, w: number) => (isCmsImageUrl(src) ? cmsImageUrl(src, w) : `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`)
const optimizedSet = (src: string, widths: number[]) => widths.map(w => `${optimized(src, w)} ${w}w`).join(', ')

const SLIDE_MS = 6500
const SLIDES_AFTER_MS = 2500

const fmtDate = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })

const TRUST_ICONS = [ShieldCheck, Lock, Headset]

const PICKER_TITLE: Record<Sheet, string> = {
  day: 'Gün seç',
  place: 'Nereye?',
}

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

  const active = HERO_TABS.find(t => t.key === tab) ?? HERO_TABS[0]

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

  const submit = () => {
    const qs = new URLSearchParams()
    const place = location.trim()
    // A boat search for a published destination goes to its page; experiences keep the place filter.
    const destination = tab !== 'experience' ? destinationByName(destinations, place) : undefined
    if (place && !destination) qs.set('city', place)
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

  const suggestions = HERO_SUGGESTIONS.filter(
    s => !location || s.label.toLocaleLowerCase('tr').includes(location.toLocaleLowerCase('tr')),
  )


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
          placeholder={active.place}
          aria-label="Yer"
          autoComplete="off"
          enterKeyHint="search"
        />
        {location && (
          <button type="button" className="sh-hb-place-clear" onClick={() => setLocation('')} aria-label="Temizle">
            <X size={16} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </label>
      <p className="sh-hb-place-title">{location ? 'Eşleşen yerler' : 'Popüler yerler'}</p>
      <div className="sh-hb-place-list">
        {suggestions.length === 0 && <p className="sh-hb-note">Bu adla bir öneri yok; yazdığın yerle arayabilirsin.</p>}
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
          Tamam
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
      <div className="sh-hb-tabs" role="tablist" aria-label="Arama türü">
        {HERO_TABS.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={tab === t.key ? 'is-active' : undefined}
            onClick={() => {
              setTab(t.key)
              setField(null)
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="sh-hb-bar" ref={barRef} role="search" aria-label={active.search}>
        <div
          className={`sh-hb-field sh-hb-field--place${field === 'location' ? ' is-active' : ''}`}
          onClick={() => (mobile ? openSheet('place') : placeRef.current?.focus())}
        >
          <MapPin className="sh-hb-ico" size={24} fill="currentColor" stroke="#fff" strokeWidth={1.6} aria-hidden="true" />
          <span className="sh-hb-text">
            <label className="sh-hb-label" htmlFor="sh-hb-place">
              Yer
            </label>
            <input
              id="sh-hb-place"
              ref={placeRef}
              className="sh-hb-value"
              value={location}
              onChange={e => setLocation(e.target.value)}
              onFocus={() => {
                if (returningFocus.current) return
                if (mobile) {
                  sheetOpener.current = placeRef.current
                  placeRef.current?.blur()
                  setSheet('place')
                } else setField('location')
              }}
              onKeyDown={e => {
                if (e.key === 'Enter') submit()
              }}
              placeholder={active.place}
              autoComplete="off"
              enterKeyHint="search"
              readOnly={mobile}
              aria-haspopup={mobile ? 'dialog' : undefined}
            />
          </span>
          {!mobile && field === 'location' && suggestions.length > 0 && (
            <div className="sh-pop sh-pop-list" onClick={e => e.stopPropagation()}>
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

        {dateField('day', 'Tarih', day ? fmtDate(day) : null, 'Gün seç')}

        <button type="button" className="sh-hb-go" onClick={() => submit()} aria-label={active.search}>
          <Search size={22} strokeWidth={2.2} aria-hidden="true" />
          <span>{active.search}</span>
        </button>

        {field && field !== 'location' && (
          <div className="sh-pop sh-pop--center sh-hb-pop" role="dialog" aria-label={PICKER_TITLE[field]}>
            <p className="sh-pop-title">{PICKER_TITLE[field]}</p>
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
                <source media="(max-width: 860px)" srcSet={optimizedSet(image(s.phone).src, [750, 1080])} sizes="100vw" />
                <img
                  ref={i === 0 ? firstPhoto : undefined}
                  onError={() => setOwnPhotos(true)}
                  src={optimized(image(s.desktop).src, 1920)}
                  srcSet={optimizedSet(image(s.desktop).src, [1200, 1920, 3840])}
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
        <div className="sh-hc-dots" role="group" aria-label="Hero fotoğrafları">
          {HERO_C.slides.map((s, i) => (
            <button
              key={s.desktop}
              type="button"
              className={i === slide ? 'is-active' : undefined}
              aria-label={`Fotoğraf ${i + 1} / ${HERO_C.slides.length}`}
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
            <span className="l1">{HERO_C.title[0]}</span> <span className="l2">{HERO_C.title[1]}</span>
          </h1>
          <p className="sh-hc-lede">{HERO_C.lede}</p>
        </div>

        {search}

        <div
          className={`sh-hc-places${!mobile && field === 'location' && suggestions.length > 0 ? ' is-dim' : ''}`}
          role="group"
          aria-label="Popüler rotalar"
        >
          <span className="sh-hc-places-label">Popüler rotalar</span>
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
            <p className="sh-hb-chip">{HERO.chip}</p>
            <h1 className="sh-hb-title">
              <span className="l1">{HERO.title[0]}</span>
              <span className="l2">{HERO.title[1]}</span>
            </h1>
            <p className="sh-hb-lede">{HERO.lede}</p>

            {search}

            <ul className="sh-hb-trust">
              {HERO.trust.map((text, i) => {
                const Icon = TRUST_ICONS[i] ?? ShieldCheck
                return (
                  <li key={text}>
                    <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                    {text}
                  </li>
                )
              })}
            </ul>
          </div>

          <Link href={HERO.ticket.href} className="sh-hb-photo">
            <Image src={HERO.ticket.img} alt="Denizde akşam yemeği servisi yapılan tur teknesi" fill priority sizes="(max-width: 1023px) 100vw, 485px" />
            <span className="sh-hb-ticket">
              <span className="sh-hb-ticket-main">
                <span className="sh-hb-kicker">
                  {HERO.ticket.label}
                  {ticket.sample && <em>Örnek</em>}
                </span>
                <span className="sh-hb-ticket-title">{HERO.ticket.title}</span>
              </span>
              <span className="sh-hb-ticket-price">
                {ticket.price ? (
                  <>
                    <b>{ticket.price}</b>
                    <small>/ bilet</small>
                  </>
                ) : (
                  <>
                    <b>Turlar</b>
                    <small>
                      göz at <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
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
          <div key={p.cta} className="sh-promo">
            <HomeImage place={p.image} alt="" fill sizes="(max-width: 860px) 84vw, 405px" />
            <p className="sh-promo-title">
              {p.title[0]}
              <br />
              {p.title[1]}
            </p>
            <Link href={p.href} className="sh-btn sh-btn--white">
              {p.cta}
            </Link>
          </div>
        ))}
      </div>

      <DealBanner />

      {sheet && (
        <PickerSheet title={PICKER_TITLE[sheet]} onClose={closeSheet}>
          {sheet === 'place' ? placeBody(closeSheet) : pickerBody(closeSheet)}
        </PickerSheet>
      )}
    </section>
  )
}

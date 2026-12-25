'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Star } from 'lucide-react'
import { reviewTopics, type PublicReviewDTO, type RatingBreakdown, type ReviewAspect, type ReviewTopic } from '@ahoy/shared'
import {
  type AhoyIcon,
  CaptainHat,
  ChatBubble,
  CircleCheck,
  Compass,
  FoodService,
  Guests,
  MeetingPin,
  Music,
  Party,
  ShipWheel,
  Sofa,
  Sparkle,
  Sun,
  Swimmer,
  Tag,
} from '@/components/icons/ahoyIcons'
import { INTL_LOCALE } from '@/i18n/config'

const PREVIEW = 6
/** Telefonda yana kayan sıraya giren yorum sayısı; masaüstü ilk PREVIEW kadarını gösterir (ahoy-suggestions.css). */
const SWIPE = 12
const DAY = 86_400_000
const FIVE = [1, 2, 3, 4, 5]
/** Baş harf yuvarlağının renk sayısı (ahoy-suggestions.css: .sh-rv-ava[data-tone]). */
const TONES = 5

const ASPECT_ICON: Record<ReviewAspect, AhoyIcon> = {
  cleanliness: Sparkle,
  accuracy: CircleCheck,
  boarding: ShipWheel,
  communication: ChatBubble,
  location: MeetingPin,
  value: Tag,
}
const TOPIC_ICON: Record<ReviewTopic, AhoyIcon> = {
  captain: CaptainHat,
  route: Compass,
  cleanliness: Sparkle,
  comfort: Sofa,
  view: Sun,
  food: FoodService,
  swimming: Swimmer,
  music: Music,
  family: Guests,
  celebration: Party,
}

const score = (n: number, locale: string) => n.toLocaleString(INTL_LOCALE[locale as keyof typeof INTL_LOCALE], { minimumFractionDigits: 1 })
/** Sırayla belirme: öğenin gecikmesi (CSS'te --d). */
const after = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties
/** Hareket istemeyen ziyaretçide ve eski tarayıcıda her şey yerinde, hareketsiz durur. */
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)

function Stars({ size }: { size: number }) {
  return (
    <>
      {FIVE.map(n => (
        <Star key={n} size={size} strokeWidth={0} fill="currentColor" aria-hidden="true" />
      ))}
    </>
  )
}

/** Ortalama kadar dolan yıldız sırası: 4,9'da son yıldızın ucu boş kalır. */
function StarMeter({ value, label }: { value: number; label: string }) {
  return (
    <span className="sh-rv-meter" role="img" aria-label={label}>
      <span>
        <Stars size={20} />
      </span>
      <span style={{ width: `${(value / 5) * 100}%` }}>
        <Stars size={20} />
      </span>
    </span>
  )
}

/** Puan, ekrana girdiğinde sıfırdan kendi değerine sayar. */
function CountUp({ value, locale }: { value: number; locale: string }) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(value)
  useEffect(() => {
    const el = ref.current
    if (!el || still()) return
    let frame = 0
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        seen.disconnect()
        const start = performance.now()
        const tick = (now: number) => {
          const done = Math.min((now - start) / 1000, 1)
          setShown(Math.round(value * (1 - (1 - done) ** 3) * 10) / 10)
          if (done < 1) frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      },
      { threshold: 0.6 },
    )
    seen.observe(el)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [value])
  return <b ref={ref}>{score(shown, locale)}</b>
}

/** Başlığın altındaki krem bant: logodaki eğik etiketle rozet, bir cümle ve puan. Yalnız "Misafirlerin favorisi" teknelerde. */
export function FavoriteBand({ rating, count }: { rating: number; count: number }) {
  const t = useTranslations('listing.reviews')
  const locale = useLocale()
  return (
    <a href="#yorumlar" className="sh-fv">
      <span className="sh-fv-pill">{t('favoriteName')}</span>
      <span className="sh-fv-text">{t('favoriteText')}</span>
      <span className="sh-fv-score">
        <Star size={16} strokeWidth={0} fill="currentColor" aria-hidden="true" />
        <b>{score(rating, locale)}</b>
        <u>{t('count', { count })}</u>
      </span>
    </a>
  )
}

/** Uzun yorum üç satırda kesilir; düğme yalnız gerçekten kesildiyse çıkar. */
function ReviewText({ text }: { text: string }) {
  const t = useTranslations('listing.reviews')
  const ref = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [cut, setCut] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || open) return
    const watch = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1))
    watch.observe(el)
    return () => watch.disconnect()
  }, [open])
  return (
    <>
      <p ref={ref} className={`sh-rv-text${open ? '' : ' is-cut'}`}>
        {text}
      </p>
      {cut && !open && (
        <button type="button" className="sh-rv-more" onClick={() => setOpen(true)}>
          {t('more')}
        </button>
      )}
    </>
  )
}

interface Props {
  rating: number
  count: number
  favorite: boolean
  breakdown?: RatingBreakdown
  reviews: PublicReviewDTO[]
}

/**
 * Turunu tamamlayan misafirlerin yorumları: krem bantta özet (puan, dağılım, başlık başlık puanlar),
 * yorumlarda geçen konular ve yorumlar. Yalnız puan bırakanlar ortalamaya girer, listede yer tutmaz.
 *
 * Hareket: `data-rise` taşıyan her parça ekrana girince `is-in` sınıfını alır ve yerine oturur; puan sayar,
 * yıldızlar ve çubuklar dolar. Kurallar ahoy-suggestions.css'te `.sh-rv.is-live` altında; sınıfı yalnız
 * tarayıcı ekler, yani JavaScript'siz ve "hareketi azalt" açıkken bölüm hazır, hareketsiz görünür.
 */
export default function ListingReviews({ rating, count, favorite, breakdown, reviews }: Props) {
  const t = useTranslations('listing.reviews')
  const locale = useLocale()
  const root = useRef<HTMLElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [all, setAll] = useState(false)
  const [topic, setTopic] = useState<ReviewTopic | null>(null)
  const [how, setHow] = useState(false)
  const written = useMemo(() => reviews.filter(r => r.comment).map(r => ({ ...r, topics: reviewTopics(r.comment) })), [reviews])
  const topics = useMemo(() => {
    const counts = new Map<ReviewTopic, number>()
    for (const r of written) for (const key of r.topics) counts.set(key, (counts.get(key) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1])
  }, [written])
  const chosen = topic ? written.filter(r => r.topics.includes(topic)) : written

  useEffect(() => {
    const el = root.current
    if (!el || still()) return
    el.classList.add('is-live')
    const seen = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add('is-in')
          seen.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -8% 0px' }, // eşik yok: yana kayan sırada ucu görünen parça da sayılır
    )
    for (const part of el.querySelectorAll('[data-rise]:not(.is-in)')) seen.observe(part)
    return () => seen.disconnect()
  }, [all, topic, reviews]) // yeni açılan yorumlar da izlensin

  // konu değişince yana kayan sıra başa döner
  useEffect(() => {
    list.current?.scrollTo({ left: 0 })
  }, [topic])

  const when = (iso: string) => {
    const days = Math.floor((Date.now() - Date.parse(iso)) / DAY)
    if (days >= 30) return new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
    const ago = new Intl.RelativeTimeFormat(INTL_LOCALE[locale], { numeric: 'auto' })
    return days >= 7 ? ago.format(-Math.floor(days / 7), 'week') : ago.format(-Math.max(days, 0), 'day')
  }
  return (
    <section ref={root} className="sh-ld-sec sh-ld-wide sh-rv" id="yorumlar">
      <h2 className="sh-ld-h2">{t('title')}</h2>

      <div className="sh-rv-sum">
        <div className="sh-rv-score" data-rise>
          <p className="sh-rv-num">
            <CountUp value={rating} locale={locale} />
            <span aria-hidden="true">/ 5</span>
          </p>
          <p className="sh-rv-count">
            <StarMeter value={rating} label={t('of5', { rating: score(rating, locale) })} />
            {t('count', { count })}
          </p>
          {favorite && (
            <>
              <span className="sh-fv-pill">{t('favoriteName')}</span>
              <p className="sh-rv-note">{t('favoriteText')}</p>
            </>
          )}
        </div>
        {breakdown && (
          <div className="sh-rv-detail">
            <div className="sh-rv-dist" data-rise style={after(90)}>
              <h3>{t('distribution')}</h3>
              <ul className="sh-rv-bars">
                {breakdown.stars.map((n, i) => (
                  <li key={i} aria-label={t('starCount', { stars: 5 - i, count: n })}>
                    <span aria-hidden="true">{5 - i}</span>
                    <i aria-hidden="true">
                      <i style={{ width: `${(n / count) * 100}%` }} />
                    </i>
                    <small aria-hidden="true">{n}</small>
                  </li>
                ))}
              </ul>
            </div>
            {breakdown.aspects.length > 0 && (
              <div className="sh-rv-aspects" data-rise style={after(180)}>
                <h3>{t('details')}</h3>
                <ul>
                  {breakdown.aspects.map(({ key, rating: value }) => {
                    const Icon = ASPECT_ICON[key]
                    return (
                      <li key={key}>
                        <Icon size={22} />
                        <span>{t(`aspect.${key}`)}</span>
                        <b>{score(value, locale)}</b>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {topics.length > 0 && (
        <div className="sh-rv-topics" data-rise>
          <h3>{t('topicsTitle')}</h3>
          <div className="sh-rv-chips">
            {topics.map(([key, n]) => {
              const Icon = TOPIC_ICON[key]
              return (
                <button key={key} type="button" aria-pressed={topic === key} onClick={() => setTopic(topic === key ? null : key)}>
                  <Icon size={26} tone="blob" />
                  {t(`topic.${key}`)} <small>{n}</small>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {chosen.length > 0 && (
        <ul ref={list} className={`sh-rv-list${all ? ' is-all' : ''}`}>
          {(all ? chosen : chosen.slice(0, SWIPE)).map((r, i) => (
            <li key={r.id} data-rise style={after((i % 2) * 110)}>
              <div className="sh-rv-who">
                <span className="sh-rv-ava" data-tone={(r.name.codePointAt(0) ?? 0) % TONES} aria-hidden="true">
                  {r.name.charAt(0)}
                </span>
                <p>
                  <b>{r.name}</b>
                  <span>
                    {t('guests', { count: r.guestCount })} · {t(`rental.${r.rentalType}`)}
                  </span>
                </p>
              </div>
              <p className="sh-rv-meta">
                <span className="sh-rv-stars" role="img" aria-label={t('of5', { rating: r.rating })}>
                  {FIVE.map(n => (
                    <Star key={n} size={14} strokeWidth={0} fill="currentColor" className={n <= r.rating ? 'is-on' : undefined} style={{ '--n': n } as CSSProperties} aria-hidden="true" />
                  ))}
                </span>
                <span suppressHydrationWarning>· {when(r.createdAt)}</span>
              </p>
              <ReviewText text={r.comment!} />
            </li>
          ))}
        </ul>
      )}

      <div className="sh-rv-foot">
        {chosen.length > PREVIEW && !all && (
          <button type="button" className={`sh-ld-outline${chosen.length > SWIPE ? '' : ' sh-rv-all-wide'}`} onClick={() => setAll(true)}>
            {t('showAll', { count: chosen.length })}
          </button>
        )}
        <button type="button" className="sh-rv-how" aria-expanded={how} onClick={() => setHow(!how)}>
          {t('how')}
        </button>
      </div>
      {how && <p className="sh-rv-howtext">{t('howText')}</p>}
    </section>
  )
}

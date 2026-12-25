'use client'

import Link from '@/i18n/Link'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Navigation, Send } from 'lucide-react'
import type { HomeImageKey } from '@ahoy/shared'
import type { DestinationCard } from '@/lib/destinations'
import { subscribeEmail } from '@/lib/api'
import { useTurnstile } from '@/components/sh/Turnstile'
import { INTL_LOCALE } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import HomeMap from './HomeMap'
import { formatBlogDate, postHref } from '@/lib/blogFormat'
import CmsImage from '@/components/cms/CmsImage'
import {
  BOAT_SEARCHES,
  DESTINATION_SEARCHES,
  EXPERIENCE_SEARCHES,
  ISTANBUL_LOCATIONS,
  LOCATION_SEARCHES,
  PLAN_STEPS,
  POPULAR_RENTAL_LOCATIONS,
  RENTAL_SEARCHES,
  TESTIMONIALS,
} from './content'
import { HomeImage } from './HomeImages'

/* ---------- yatay ray + oklar ---------- */

function useRail() {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () =>
      setEdges({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      })
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const scroll = (dir: 1 | -1) => {
    const el = ref.current
    if (!el) return
    const card = el.firstElementChild as HTMLElement | null
    const step = card ? card.offsetWidth + 32 : el.clientWidth
    el.scrollBy({ left: dir * step, behavior: 'smooth' })
  }
  return { ref, edges, scroll }
}

function Arrows({
  edges,
  scroll,
  moreHref,
}: {
  edges: { start: boolean; end: boolean }
  scroll: (d: 1 | -1) => void
  moreHref?: string
}) {
  const t = useTranslations('common')
  return (
    <div className="sh-arrows">
      <button type="button" className="sh-arrow" disabled={edges.start} onClick={() => scroll(-1)} aria-label={t('previous')}>
        <ArrowLeft size={edges.start ? 16 : 22} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {edges.end && moreHref ? (
        // Kaydırılacak kart kalmadıysa sağ ok tüm listeye götürür (yalnızca moreHref verilen sırada: blog).
        // Tekne ve deneyim sıralarında verilmez: sonlarında "tümünü gör" kartı var, ok kimseyi sayfadan çıkarmaz.
        <Link href={moreHref} className="sh-arrow" aria-label={t('seeAll')}>
          <ArrowRight size={22} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      ) : (
        <button type="button" className="sh-arrow" disabled={edges.end} onClick={() => scroll(1)} aria-label={t('next')}>
          <ArrowRight size={edges.end ? 16 : 22} strokeWidth={1.8} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export function RailSection({
  id,
  title,
  subtitle,
  moreHref,
  children,
}: {
  id?: string
  title: string
  subtitle: string
  moreHref?: string
  children: ReactNode
}) {
  const { ref, edges, scroll } = useRail()
  return (
    <div className="sh-band" id={id}>
      <div className="sh-container">
        <div className="sh-section-head">
          <div>
            <h2 className="sh-h2">{title}</h2>
            <p className="sh-sub">{subtitle}</p>
          </div>
          <Arrows edges={edges} scroll={scroll} moreHref={moreHref} />
        </div>
        <div className="sh-rail" ref={ref}>
          {children}
        </div>
      </div>
    </div>
  )
}

/* ---------- popüler lokasyonlar ---------- */

interface LocationCard {
  key: string
  /** A managed destination's page; null for the designed list. */
  slug: string | null
  name: string
  region: string | null
  image: HomeImageKey
  /** "Deneyimler" sekmesinde kartın arkasında görünen fotoğraf. */
  imageExperience: HomeImageKey
  rentals: number | null
  experiences: number | null
  large: boolean
}

/**
 * Popüler Lokasyonlar: panelde tanımlı İstanbul semtleri (content.ts ISTANBUL_LOCATIONS). Tekne sayısı yayındaki
 * lokasyonun API sayısı (yayında değilse yok), deneyim sayısı ana sayfanın hesapladığı gerçek sayı. Yayında olan
 * semt kendi lokasyon sayfasına, olmayan şehir filtresine gider.
 */
function locationCards(published: DestinationCard[] | null | undefined, experienceCounts: Record<string, number> = {}): LocationCard[] {
  const live = new Map((published ?? []).map(d => [d.slug, d]))
  return ISTANBUL_LOCATIONS.map(l => {
    const d = live.get(l.slug)
    return {
      key: l.slug,
      slug: d ? l.slug : null,
      name: l.name,
      region: l.region,
      image: l.image,
      imageExperience: l.imageExperience,
      rentals: d ? d.boatCount : null,
      experiences: experienceCounts[l.name] ?? null,
      large: l.large,
    }
  })
}

export function PopularLocations({
  destinations,
  experienceCounts,
}: {
  /** Yayındaki lokasyonlar (tekne sayıları ve lokasyon sayfası bağlantıları için). */
  destinations?: DestinationCard[] | null
  /** Yer adı → yayındaki gerçek deneyim sayısı (0 da yazılır). */
  experienceCounts?: Record<string, number>
}) {
  const t = useTranslations('home.locations')
  const locale = useLocale()
  const [mode, setMode] = useState<'rental' | 'experience'>('rental')
  const base = mode === 'rental' ? '/tekne-kiralama' : '/deneyimler'
  const cards = useMemo(() => locationCards(destinations, experienceCounts), [destinations, experienceCounts])
  return (
    <section className="sh-sect sh-sect--cream sh-locs-wrap" id="lokasyonlar" aria-labelledby="lok-title">
      <div className="sh-container">
        <div className="sh-section-head">
          <div>
            <h2 className="sh-h2" id="lok-title">{t('title')}</h2>
            <p className="sh-sub">{t('subtitle')}</p>
          </div>
          <div className="sh-toggle" role="tablist" aria-label={t('type')}>
            <button type="button" role="tab" aria-selected={mode === 'rental'} onClick={() => setMode('rental')}>
              {t('boats')}
            </button>
            <button type="button" role="tab" aria-selected={mode === 'experience'} onClick={() => setMode('experience')}>
              {t('experiences')}
            </button>
          </div>
        </div>

        <div className="sh-loc-grid">
          {cards.map((l, i) => {
            const href = mode === 'rental' && l.slug ? `/tekne-kiralama/${l.slug}` : `${base}?city=${encodeURIComponent(l.name)}`
            return (
              /* İki yüzlü kart: "Deneyimler"e geçince arkasını döner, ikinci fotoğraf ve deneyim sayısı arkadan gelir.
                 --i: kartlar sırayla (70 ms arayla) dönsün. */
              <Link
                key={l.key}
                href={href}
                className={`sh-loc${l.large ? ' sh-loc--lg' : ''}${mode === 'experience' ? ' is-flipped' : ''}`}
                style={{ '--i': i } as CSSProperties}
              >
                <div className="sh-loc-3d">
                  {(['rental', 'experience'] as const).map(face => {
                    const count = face === 'rental' ? l.rentals : l.experiences
                    return (
                      <div key={face} className={`sh-loc-face sh-loc-face--${face}`} aria-hidden={face !== mode}>
                        <HomeImage
                          place={face === 'rental' ? l.image : l.imageExperience}
                          alt={[l.name, l.region, t('city')].filter(Boolean).join(', ')}
                          fill
                          sizes={l.large ? '(max-width: 860px) 100vw, 624px' : '(max-width: 860px) 100vw, 402px'}
                        />
                        <h3 className="sh-loc-name">
                          {l.name}
                          {l.region && <span className="sh-loc-region">{l.region}</span>}
                        </h3>
                        {/* Beyaz kutu: o yerdeki gerçek tekne (ya da deneyim) sayısı, 0 da yazılır. */}
                        {count != null && (
                          <div className="sh-thumbs">
                            <span className="more">
                              <b>{count.toLocaleString(INTL_LOCALE[locale])}</b>
                              <small>{t(face === 'rental' ? 'boatCount' : 'experienceCount', { count })}</small>
                            </span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </Link>
            )
          })}
        </div>

        <div className="sh-center">
          <Link href="/lokasyonlar" className="sh-btn sh-btn--white">
            {t('all')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- seyahatini planla ---------- */

export function PlanTrip({ publishedSlugs = [] }: { publishedSlugs?: string[] }) {
  const t = useTranslations('home.plan')
  const [active, setActive] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setActive(a => (a + 1) % PLAN_STEPS.length), 6000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="sh-plan-wrap" id="map-section">
      <div className="sh-container">
        <div className="sh-section-head">
          <div>
            <h2 className="sh-h2">{t('title')}</h2>
            <p className="sh-sub">{t('subtitle')}</p>
          </div>
          <Link href="/uygulama" className="sh-link-arrow">
            {t('appLink')} <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>

        <div className="sh-plan-grid">
          {/* İstanbul haritası, üstünde yayındaki lokasyonlar; işarete basınca lokasyon sayfası açılır. */}
          <HomeMap publishedSlugs={publishedSlugs}>
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              {t('boats')}
              <Navigation size={20} fill="currentColor" style={{ transform: 'rotate(0deg)' }} aria-hidden="true" />
            </Link>
          </HomeMap>
          {/* QR (görselin içinde): https://www.ahoyboat.com/uygulama — "çok yakında" sayfası. Kart da oraya gider. */}
          <Link href="/uygulama" className="sh-app" aria-label={t('appLabel')}>
            <HomeImage place="appCard" alt={t('appAlt')} fill sizes="402px" />
            <p className="sh-app-text">{t.rich('appText', { br: () => <br /> })}</p>
          </Link>
        </div>

        <div className="sh-steps">
          {PLAN_STEPS.map((s, i) => (
            <button
              key={s}
              type="button"
              className={`sh-step${i === active ? ' sh-step--active' : ''}`}
              onClick={() => setActive(i)}
            >
              <div className="sh-step-bar" />
              <h3 className="sh-step-title">{t(`steps.${s}.title`)}</h3>
              <p className="sh-step-desc">{t(`steps.${s}.text`)}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- partner yorumları ---------- */

export function Testimonials() {
  const t = useTranslations('home.testimonials')
  const { ref, scroll } = useRail()
  const [page, setPage] = useState(0)
  const pages = 4

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onScroll = () => {
      const max = el.scrollWidth - el.clientWidth
      setPage(max > 0 ? Math.round((el.scrollLeft / max) * (pages - 1)) : 0)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [ref])

  const goTo = (i: number) => {
    const el = ref.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    el.scrollTo({ left: (max * i) / (pages - 1), behavior: 'smooth' })
  }

  // Tasarımda 2 partner kartı var; karusel akışı için aynı kartlar tekrar edilir.
  const cards = [...TESTIMONIALS, ...TESTIMONIALS]
  const tones = ['blue', 'green', 'sand', 'lilac']

  return (
    <section className="sh-sect sh-sect--white sh-testi-wrap" aria-labelledby="testi-title">
      <div className="sh-container">
        <div className="sh-section-head">
          <div>
            <h2 className="sh-h2" id="testi-title">{t('title')}</h2>
            <p className="sh-sub">{t('subtitle')}</p>
          </div>
          <Link href="/tekne-sahipleri/profiller" className="sh-link-arrow">
            {t('all')} <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>

        <div className="sh-testi-rail" ref={ref}>
          {cards.map((c, i) => (
            <article key={i} className={`sh-testi sh-testi--${tones[i % tones.length]}`}>
              <div className="sh-testi-person">
                <div className="sh-testi-avatar">
                  <HomeImage place={c.avatar} alt={c.name} fill sizes="97px" />
                </div>
                <div>
                  <div className="sh-testi-name">{c.name}</div>
                  <div className="sh-testi-role">
                    {t(`${c.key}.role`)} @ <Link href="/tekne-sahipleri/profiller">{c.company}</Link>
                  </div>
                </div>
              </div>
              <p className="sh-testi-quote">{t(`${c.key}.quote`)}</p>
              <div className="sh-testi-rule" aria-hidden="true" />
              <div className="sh-testi-stat">
                <span className="sh-testi-num">{t(`${c.key}.stat`)}</span>
                <span className="sh-testi-num-desc">{t(`${c.key}.statText`)}</span>
                <Link href="/tekne-sahipleri/profiller" className="sh-btn sh-btn--white">
                  {t('read')} <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>

        <div className="sh-dots">
          <div className="sh-dots-inner">
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`sh-dot${i === page ? ' sh-dot--active' : ''}`}
                onClick={() => (i === page ? scroll(1) : goTo(i))}
                aria-label={t('page', { number: i + 1 })}
                aria-current={i === page}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- blog ---------- */

export interface BlogRailPost {
  slug: string
  title: string
  excerpt: string
  coverImageUrl: string | null
  coverPosition?: string
  publishedAt: string | null
}

/** Deniz Rehberi's newest posts (app/page.tsx reads them from the API and hides the section when there are none). */
export function BlogRail({ posts }: { posts: BlogRailPost[] }) {
  const t = useTranslations('home.blog')
  const locale = useLocale()
  const { ref, edges, scroll } = useRail()
  return (
    <section className="sh-blog-wrap" aria-labelledby="blog-title">
      <div className="sh-container">
        <div className="sh-section-head">
          <div>
            <h2 className="sh-h2" id="blog-title">{t('title')}</h2>
            <p className="sh-sub">{t('subtitle')}</p>
          </div>
          <Arrows edges={edges} scroll={scroll} moreHref="/blog" />
        </div>
        <div className="sh-blog-rail" ref={ref}>
          {posts.map(p => (
            // A post without a cover shows its excerpt where the photo would be, never an empty box.
            <Link key={p.slug} href={postHref(p.slug, locale)} className={`sh-post${p.coverImageUrl ? '' : ' sh-post--text'}`}>
              {p.coverImageUrl && (
                <div className="sh-post-img">
                  <CmsImage src={p.coverImageUrl} position={p.coverPosition} alt="" fill sizes="(max-width: 860px) 82vw, 400px" />
                </div>
              )}
              <div className="sh-post-body">
                <div>
                  <h3 className="sh-post-title">{p.title}</h3>
                  {!p.coverImageUrl && <p className="sh-post-excerpt">{p.excerpt}</p>}
                </div>
                {p.publishedAt && <span className="sh-post-date">{formatBlogDate(p.publishedAt, locale)}</span>}
              </div>
            </Link>
          ))}
        </div>
        <div className="sh-center">
          <Link href="/blog" className="sh-btn sh-btn--white">
            {t('all')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- popüler aramalar ---------- */

interface SearchLink {
  title: string
  sub: string
  href: string
}
type SearchTab = 'boat' | 'experience' | 'destinations' | 'rental' | 'location'

const cityHref = (city: string) => `/tekne-kiralama?city=${encodeURIComponent(city)}`

/** The destination tabs list published homepage destinations once there are any. */
function useSearchTabs(destinations?: DestinationCard[] | null): { key: SearchTab; items: SearchLink[] }[] {
  const t = useTranslations('home.searches')
  const locale = useLocale()
  return useMemo(() => {
    const link = (d: DestinationCard): SearchLink => ({ title: d.name, sub: d.subtitle ?? d.parent?.name ?? '', href: `/tekne-kiralama/${d.slug}` })
    const isArea = (d: DestinationCard) => d.kind === 'PROVINCE' || d.kind === 'REGION'
    const places = (destinations ?? []).filter(d => !isArea(d)).map(link)
    const areas = (destinations ?? []).filter(isArea).map(link)
    const city = ([name, sub]: readonly [string, string | null]): SearchLink => ({
      title: placeName(name, locale),
      sub: sub === null ? t('cities.istanbulSub') : placeName(sub, locale),
      href: cityHref(name),
    })
    return [
      { key: 'boat', items: BOAT_SEARCHES.map(k => ({ title: t(`boat.${k}.title`), sub: t(`boat.${k}.sub`), href: '/tekne-kiralama' })) },
      {
        key: 'experience',
        items: EXPERIENCE_SEARCHES.map(({ key: k, tur }) => ({ title: t(`experience.${k}.title`), sub: t(`experience.${k}.sub`), href: tur ? `/deneyimler?tur=${tur}` : '/deneyimler' })),
      },
      { key: 'destinations', items: places.length > 0 ? places : DESTINATION_SEARCHES.map(city) },
      { key: 'rental', items: RENTAL_SEARCHES.map(k => ({ title: t(`rental.${k}.title`), sub: t(`rental.${k}.sub`), href: '/tekne-kiralama' })) },
      { key: 'location', items: areas.length > 0 ? areas : LOCATION_SEARCHES.map(city) },
    ]
  }, [destinations, locale, t])
}

export function PopularSearches({ destinations }: { destinations?: DestinationCard[] | null }) {
  const t = useTranslations('home.searches')
  const locale = useLocale()
  const tabs = useSearchTabs(destinations)
  const [tab, setTab] = useState<SearchTab>('boat')
  const items = tabs.find(x => x.key === tab)?.items ?? []
  return (
    <div className="sh-pop-wrap">
      <div className="sh-container">
        <div className="sh-pop-block">
          <div className="sh-pop-head">
            <div>
              <h2 className="sh-h2">{t('title')}</h2>
              <p className="sh-sub">{t('subtitle')}</p>
            </div>
            <div className="sh-toggle" role="tablist" aria-label={t('category')}>
              {tabs.map(({ key }) => (
                <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
                  {t(`tabs.${key}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="sh-links-grid">
            {items.map((it, i) => (
              <Link key={`${it.title}-${i}`} href={it.href}>
                <b>{it.title}</b>
                <span>{it.sub}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="sh-pop-block">
          <h2 className="sh-h2">{t('rentalTitle')}</h2>
          <p className="sh-sub">{t('rentalSubtitle')}</p>
          <div className="sh-links-grid">
            {POPULAR_RENTAL_LOCATIONS.map(([city, near], i) => (
              <Link key={`${city}-${i}`} href={cityHref(city)}>
                <b>{placeName(city, locale)}</b>
                <span>{placeName(near, locale)}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- bülten ---------- */

export function Newsletter() {
  const t = useTranslations('home.newsletter')
  const locale = useLocale()
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const captcha = useTurnstile('subscribe', { appearance: 'interaction-only' })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || sending) return
    if (!captcha.check()) return
    setSending(true)
    setError(null)
    try {
      await subscribeEmail(email, 'newsletter', captcha.token)
      setDone(true)
      setEmail('')
    } catch (err) {
      setError(locale === 'tr' && err instanceof Error ? err.message : t('error'))
    } finally {
      setSending(false)
      captcha.reset()
    }
  }

  return (
    <div className="sh-nl-wrap">
      <div className="sh-container">
        <div className="sh-nl">
          <HomeImage className="sh-nl-dimg" place="newsletterDesktop" alt="" fill sizes="1280px" />
          {/* Mobil bant fotoğrafı: Bernd Dittrich, Unsplash (Sagres, Portekiz) — Unsplash Lisansı */}
          <HomeImage className="sh-nl-mimg" place="newsletterMobile" alt="" fill sizes="(max-width: 860px) 100vw, 1px" />
          <div className="sh-nl-card">
            <span className="sh-nl-badge">{t('badge')}</span>
            <h2 className="sh-nl-title">{t.rich('title', { br: () => <br /> })}</h2>
            <p className="sh-nl-desc">{t('text')}</p>
            <form className="sh-nl-form" onSubmit={submit}>
              <input
                type="email"
                required
                value={email}
                onChange={e => { setEmail(e.target.value); setDone(false) }}
                placeholder={t('placeholder')}
                aria-label={t('email')}
              />
              <button type="submit" aria-label={t('submit')} disabled={sending}>
                <Send size={22} fill="currentColor" strokeWidth={1.4} aria-hidden="true" />
              </button>
            </form>
            {/* Cloudflare kutusu hapın içinde değil, altında: göründüğünde alanın üstüne binmesin */}
            {captcha.widget && <div className="sh-nl-check">{captcha.widget}</div>}
            <p className="sh-nl-note" role="status">
              {error ?? (done ? t('done') : t('note'))}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

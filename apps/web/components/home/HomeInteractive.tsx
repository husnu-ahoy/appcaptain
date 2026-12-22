'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Navigation, Send } from 'lucide-react'
import type { DestinationCard } from '@/lib/destinations'
import { subscribeEmail, type PublicBoatSummary } from '@/lib/api'
import { useTurnstile } from '@/components/sh/Turnstile'
import HomeMap from './HomeMap'
import { canOptimizeImage, formatBlogDate, postHref } from '@/lib/blogFormat'
import {
  ISTANBUL_LOCATIONS,
  PLAN_STEPS,
  POPULAR_RENTAL_LOCATIONS,
  POPULAR_SEARCH_TABS,
  TESTIMONIALS,
  type LinkItem,
} from './content'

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
  return (
    <div className="sh-arrows">
      <button type="button" className="sh-arrow" disabled={edges.start} onClick={() => scroll(-1)} aria-label="Önceki">
        <ArrowLeft size={edges.start ? 16 : 22} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {edges.end && moreHref ? (
        // Kaydırılacak kart kalmadıysa sağ ok tüm listeye götürür.
        <Link href={moreHref} className="sh-arrow" aria-label="Tümünü gör">
          <ArrowRight size={22} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      ) : (
        <button type="button" className="sh-arrow" disabled={edges.end} onClick={() => scroll(1)} aria-label="Sonraki">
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
  region: string
  img: string
  /** "Deneyimler" sekmesinde kartın arkasında görünen fotoğraf. */
  imgExperience: string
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
      img: l.img,
      imgExperience: l.imgExperience,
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
  const [mode, setMode] = useState<'rental' | 'experience'>('rental')
  const base = mode === 'rental' ? '/tekne-kiralama' : '/deneyimler'
  const cards = useMemo(() => locationCards(destinations, experienceCounts), [destinations, experienceCounts])
  return (
    <section className="sh-sect sh-sect--cream sh-locs-wrap" id="lokasyonlar" aria-labelledby="lok-title">
      <div className="sh-container">
        <div className="sh-section-head">
          <div>
            <h2 className="sh-h2" id="lok-title">Popüler Lokasyonlar</h2>
            <p className="sh-sub">Deniz tutkunlarının tercihleriyle öne çıkan destinasyonlara göz at.</p>
          </div>
          <div className="sh-toggle" role="tablist" aria-label="Lokasyon türü">
            <button type="button" role="tab" aria-selected={mode === 'rental'} onClick={() => setMode('rental')}>
              Tekneler
            </button>
            <button type="button" role="tab" aria-selected={mode === 'experience'} onClick={() => setMode('experience')}>
              Deneyimler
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
                        <Image
                          src={face === 'rental' ? l.img : l.imgExperience}
                          alt={`${l.name}, ${l.region}`}
                          fill
                          sizes={l.large ? '(max-width: 860px) 100vw, 624px' : '(max-width: 860px) 100vw, 402px'}
                        />
                        <h3 className="sh-loc-name">
                          {l.name}
                          <span className="sh-loc-region">{l.region}</span>
                        </h3>
                        {/* Beyaz kutu: o yerdeki gerçek tekne (ya da deneyim) sayısı, 0 da yazılır. */}
                        {count != null && (
                          <div className="sh-thumbs">
                            <span className="more">
                              <b>{count.toLocaleString('tr-TR')}</b>
                              <small>{face === 'rental' ? 'tekne' : 'deneyim'}</small>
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

        {/* CC BY 2.0 lisansının şartı: fotoğrafçının adı ve lisans bağlantısı */}
        <p className="sh-loc-credit">
          Haydarpaşa fotoğrafı:{' '}
          <a href="https://www.flickr.com/photos/wm_archiv/2719081625/" target="_blank" rel="noopener noreferrer">
            Allie_Caulfield
          </a>
          ,{' '}
          <a href="https://creativecommons.org/licenses/by/2.0/deed.tr" target="_blank" rel="noopener noreferrer">
            CC BY 2.0
          </a>{' '}
          (kırpıldı, renkleri düzenlendi)
        </p>

        <div className="sh-center">
          <Link href={base} className="sh-btn sh-btn--white">
            Tüm lokasyonlara göz at <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- seyahatini planla ---------- */

export function PlanTrip({ boats = [], publishedSlugs = [] }: { boats?: PublicBoatSummary[]; publishedSlugs?: string[] }) {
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
            <h2 className="sh-h2">Bugün hangi AHOY’da buluşalım?</h2>
            <p className="sh-sub">Sana yakın kalkış noktalarındaki tekne seçeneklerine göz at.</p>
          </div>
          <Link href="/uygulama" className="sh-link-arrow">
            Uygulamamız hakkında daha fazla bilgi al <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>

        <div className="sh-plan-grid">
          {/* İstanbul haritası, üstünde yayındaki teknelerin konumları; Google Maps anahtarı yoksa eski görsel. */}
          <HomeMap boats={boats} publishedSlugs={publishedSlugs}>
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              Tekneleri gör
              <Navigation size={20} fill="currentColor" style={{ transform: 'rotate(0deg)' }} aria-hidden="true" />
            </Link>
          </HomeMap>
          {/* QR (görselin içinde): https://www.ahoyboat.com/uygulama — "çok yakında" sayfası. Kart da oraya gider. */}
          <Link href="/uygulama" className="sh-app" aria-label="AhoyBoat uygulaması: çok yakında">
            <Image src="/home/app-card-qr.webp" alt="AhoyBoat mobil uygulaması ve indirme QR kodu" fill sizes="402px" />
            <p className="sh-app-text">
              Uygulamamız ile
              <br />
              çok daha fazla
              <br />
              plan yap
            </p>
          </Link>
        </div>

        <div className="sh-steps">
          {PLAN_STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              className={`sh-step${i === active ? ' sh-step--active' : ''}`}
              onClick={() => setActive(i)}
            >
              <div className="sh-step-bar" />
              <h3 className="sh-step-title">{s.title}</h3>
              <p className="sh-step-desc">{s.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- partner yorumları ---------- */

export function Testimonials() {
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
            <h2 className="sh-h2" id="testi-title">Partnerlerimiz ne diyor?</h2>
            <p className="sh-sub">Tekne sahipleri, charter şirketleri ve sektör liderlerinden gerçek görüşler.</p>
          </div>
          <Link href="/tekne-sahipleri" className="sh-link-arrow">
            Partnerlerimizin tüm yorumlarını gör <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>

        <div className="sh-testi-rail" ref={ref}>
          {cards.map((t, i) => (
            <article key={i} className={`sh-testi sh-testi--${tones[i % tones.length]}`}>
              <div className="sh-testi-person">
                <div className="sh-testi-avatar">
                  <Image src={t.avatar} alt={t.name} fill sizes="97px" />
                </div>
                <div>
                  <div className="sh-testi-name">{t.name}</div>
                  <div className="sh-testi-role">
                    {t.role} @ <Link href="/tekne-sahipleri">{t.company}</Link>
                  </div>
                </div>
              </div>
              <p className="sh-testi-quote">{t.quote}</p>
              <div className="sh-testi-rule" aria-hidden="true" />
              <div className="sh-testi-stat">
                <span className="sh-testi-num">{t.stat}</span>
                <span className="sh-testi-num-desc">{t.statDesc}</span>
                <Link href="/tekne-sahipleri" className="sh-btn sh-btn--white">
                  Hikayeyi Oku <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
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
                aria-label={`${i + 1}. sayfa`}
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
  publishedAt: string | null
}

/** Deniz Rehberi's newest posts (app/page.tsx reads them from the API and hides the section when there are none). */
export function BlogRail({ posts }: { posts: BlogRailPost[] }) {
  const { ref, edges, scroll } = useRail()
  return (
    <section className="sh-blog-wrap" aria-labelledby="blog-title">
      <div className="sh-container">
        <div className="sh-section-head">
          <div>
            <h2 className="sh-h2" id="blog-title">Deniz Rehberi&apos;nden son yazılar</h2>
            <p className="sh-sub">Rota önerileri, kiralama ipuçları ve denizden hikâyeler.</p>
          </div>
          <Arrows edges={edges} scroll={scroll} moreHref="/blog" />
        </div>
        <div className="sh-blog-rail" ref={ref}>
          {posts.map(p => (
            // A post without a cover shows its excerpt where the photo would be, never an empty box.
            <Link key={p.slug} href={postHref(p.slug)} className={`sh-post${p.coverImageUrl ? '' : ' sh-post--text'}`}>
              {p.coverImageUrl && (
                <div className="sh-post-img">
                  <Image src={p.coverImageUrl} alt="" fill sizes="(max-width: 860px) 82vw, 400px" unoptimized={!canOptimizeImage(p.coverImageUrl)} />
                </div>
              )}
              <div className="sh-post-body">
                <div>
                  <h3 className="sh-post-title">{p.title}</h3>
                  {!p.coverImageUrl && <p className="sh-post-excerpt">{p.excerpt}</p>}
                </div>
                {p.publishedAt && <span className="sh-post-date">{formatBlogDate(p.publishedAt)}</span>}
              </div>
            </Link>
          ))}
        </div>
        <div className="sh-center">
          <Link href="/blog" className="sh-btn sh-btn--white">
            Tüm blog yazılarını keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- popüler aramalar ---------- */

/** The destination tabs list published homepage destinations once there are any. */
function searchTabs(destinations?: DestinationCard[] | null) {
  if (!destinations || destinations.length === 0) return POPULAR_SEARCH_TABS
  const link = (d: DestinationCard): LinkItem => ({ title: d.name, sub: d.subtitle ?? d.parent?.name ?? '', href: `/tekne-kiralama/${d.slug}` })
  const isArea = (d: DestinationCard) => d.kind === 'PROVINCE' || d.kind === 'REGION'
  const places = destinations.filter(d => !isArea(d)).map(link)
  const areas = destinations.filter(isArea).map(link)
  return POPULAR_SEARCH_TABS.map(t =>
    t.key === 'destinations' && places.length > 0 ? { ...t, items: places } : t.key === 'location' && areas.length > 0 ? { ...t, items: areas } : t,
  )
}

export function PopularSearches({ destinations }: { destinations?: DestinationCard[] | null }) {
  const tabs = useMemo(() => searchTabs(destinations), [destinations])
  const [tab, setTab] = useState(tabs[0]?.key ?? '')
  const items = tabs.find(t => t.key === tab)?.items ?? []
  return (
    <div className="sh-pop-wrap">
      <div className="sh-container">
        <div className="sh-pop-block">
          <div className="sh-pop-head">
            <div>
              <h2 className="sh-h2">Popüler aramalar</h2>
              <p className="sh-sub">Popüler aramaları keşfet ve aradığın aktiviteyi bul.</p>
            </div>
            <div className="sh-toggle" role="tablist" aria-label="Arama kategorisi">
              {tabs.map(t => (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
                  {t.label}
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
          <h2 className="sh-h2">Popüler kiralama konumları</h2>
          <p className="sh-sub">Popüler konumları keşfet ve aradığın lokasyona şimdi rezervasyon oluştur.</p>
          <div className="sh-links-grid" style={{ marginTop: 52 }}>
            {POPULAR_RENTAL_LOCATIONS.map((it, i) => (
              <Link key={`${it.title}-${i}`} href={it.href}>
                <b>{it.title}</b>
                <span>{it.sub}</span>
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
      setError(err instanceof Error ? err.message : 'Kayıt alınamadı. Lütfen biraz sonra tekrar dene.')
    } finally {
      setSending(false)
      captcha.reset()
    }
  }

  return (
    <div className="sh-nl-wrap">
      <div className="sh-container">
        <div className="sh-nl">
          <Image className="sh-nl-dimg" src="/home/newsletter.webp" alt="" fill sizes="1280px" />
          {/* Mobil bant fotoğrafı: Bernd Dittrich, Unsplash (Sagres, Portekiz) — Unsplash Lisansı */}
          <Image className="sh-nl-mimg" src="/home/newsletter-mobile.webp" alt="" fill sizes="(max-width: 860px) 100vw, 1px" />
          <div className="sh-nl-card">
            <span className="sh-nl-badge">DENİZ BÜLTENİ</span>
            <h2 className="sh-nl-title">
              Yeni rotaları, ilham veren{' '}
              <br />
              içerikleri ve özel fırsatları{' '}
              <br />
              kaçırmayın.
            </h2>
            <p className="sh-nl-desc">Özel fırsatlar, yeni rotalar ve deniz dünyasından haberler doğrudan gelen kutunuza gelsin.</p>
            <form className="sh-nl-form" onSubmit={submit}>
              <input
                type="email"
                required
                value={email}
                onChange={e => { setEmail(e.target.value); setDone(false) }}
                placeholder="E-posta adresinizi girin"
                aria-label="E-posta adresi"
              />
              <button type="submit" aria-label="Abone ol" disabled={sending}>
                <Send size={22} fill="currentColor" strokeWidth={1.4} aria-hidden="true" />
              </button>
              {captcha.widget}
            </form>
            <p className="sh-nl-note" role="status">
              {error ?? (done ? 'Teşekkürler! Deniz Bülteni’ne kaydınız alındı.' : 'Spam yok. İstediğiniz zaman çıkabilirsiniz. Gizliliğinize saygı duyuyoruz.')}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

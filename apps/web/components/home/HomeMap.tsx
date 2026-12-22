'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Anchor, ArrowRight, X } from 'lucide-react'
import type { PublicBoatSummary } from '@/lib/api'
import { cleanText, formatMoney, lowestPrice } from '@/lib/boatFormat'
import { listingPathOf } from '@/lib/listingUrl'
import { HOME_MAP_SIZE } from '@ahoy/shared'
import { BOSPHORUS_PLACES } from './content'
import { HomeImage } from './HomeImages'

/**
 * Ana sayfa "Seyahatini planla" haritası: Google kullanılmaz. Boğaz hattı (Sarıyer–Karaköy/Üsküdar) OpenStreetMap
 * verisinden tasarımın açık krem/mavi stilinde, hiç etiketsiz, bir kez çizildi (public/home/map-istanbul.webp,
 * 2026-12-18; çizim reçetesi mobile-home-ekran/harita-kaynak). Üstüne işaretler oturtulur (Web Mercator):
 *   - Boğaz durakları: panelde tanımlı lokasyonlardan seçilenler, "ahoy!" logolu yer işareti. Başta yalnız bunlar
 *     görünür (12-21, sahibin isteği: tekneler tek tek görünmesin);
 *   - bir durağa dokununca o durağın tekneleri: her tekne kalkış noktasına en yakın durağa aittir (en çok
 *     PLACE_KM uzakta). Haritada fiyat iğneleri ve altta liste kartı çıkar; listeden ilana, karttan lokasyon
 *     sayfasına gidilir. İğneye dokununca tek teknenin kartı açılır.
 * Görsel kutuya "cover" ile sığar; işaretler o kırpmaya göre hesaplanır, bu yüzden her ekranda doğru yerde durur.
 */
const IMG = { w: HOME_MAP_SIZE.width, h: HOME_MAP_SIZE.height }
/** Çizimin coğrafi sınırları (render sırasında haritadan okundu). */
const BOUNDS = { west: 28.808839863092118, south: 41.00500000000022, east: 29.271160136906616, north: 41.18500000000009 }

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
const Y0 = mercY(BOUNDS.north)
const Y1 = mercY(BOUNDS.south)
/** Konumun görsel içindeki yeri, 0–1 (dışındaysa null). */
function project(loc: { lat: number; lng: number }): { x: number; y: number } | null {
  const x = (loc.lng - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)
  const y = (Y0 - mercY(loc.lat)) / (Y0 - Y1)
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null
}

type Pinned = PublicBoatSummary & { location: { lat: number; lng: number } }

/** Bir teknenin bir durağa ait sayılması için en çok uzaklık (km); duraklar 2–4 km aralıklı. */
const PLACE_KM = 4

/** İki nokta arası yaklaşık uzaklık (km); Boğaz ölçeğinde düz yaklaşım yeterli. */
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = (a.lat - b.lat) * 110.574
  const dLng = (a.lng - b.lng) * 111.32 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180)
  return Math.hypot(dLat, dLng)
}

export default function HomeMap({
  boats,
  publishedSlugs,
  children,
}: {
  boats: PublicBoatSummary[]
  /** Yayındaki lokasyon slug'ları: Boğaz duraklarından yalnızca bunlar çizilir (sayfası olmayan işaret olmaz). */
  publishedSlugs: string[]
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [selected, setSelected] = useState<string | null>(null)
  const [place, setPlace] = useState<string | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      if (e) setBox({ w: e.contentRect.width, h: e.contentRect.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // object-fit: cover ile görselin kutudaki ölçeği ve kayması
  const fit = useMemo(() => {
    if (!box.w || !box.h) return null
    const s = Math.max(box.w / IMG.w, box.h / IMG.h)
    return { s, dx: (box.w - IMG.w * s) / 2, dy: (box.h - IMG.h * s) / 2 }
  }, [box])

  /** Yayındaki durakların her birine ait tekneler (en yakın durak, en çok PLACE_KM). */
  const boatsByPlace = useMemo(() => {
    const live = BOSPHORUS_PLACES.filter(pl => publishedSlugs.includes(pl.slug))
    const map = new Map<string, Pinned[]>()
    for (const b of boats) {
      if (!b.location) continue
      let best: { slug: string; d: number } | null = null
      for (const pl of live) {
        const d = km(b.location, pl)
        if (d <= PLACE_KM && (!best || d < best.d)) best = { slug: pl.slug, d }
      }
      if (best) map.set(best.slug, [...(map.get(best.slug) ?? []), b as Pinned])
    }
    return map
  }, [boats, publishedSlugs])

  const placeBoats = useMemo(() => (place ? (boatsByPlace.get(place) ?? []) : []), [place, boatsByPlace])

  const pins = useMemo(() => {
    if (!fit) return []
    return placeBoats
      .flatMap(b => {
        const p = project(b.location)
        if (!p) return []
        const left = fit.dx + p.x * IMG.w * fit.s
        const top = fit.dy + p.y * IMG.h * fit.s
        // kutunun dışına kırpılan kısımdaki iğneler gösterilmez
        if (left < 0 || top < 0 || left > box.w || top > box.h) return []
        return [{ boat: b, left, top }]
      })
  }, [placeBoats, fit, box])

  const places = useMemo(() => {
    if (!fit) return []
    const live = new Set(publishedSlugs)
    return BOSPHORUS_PLACES.filter(pl => live.has(pl.slug)).flatMap(pl => {
      const p = project(pl)
      if (!p) return []
      const left = fit.dx + p.x * IMG.w * fit.s
      const top = fit.dy + p.y * IMG.h * fit.s
      if (left < 0 || top < 0 || left > box.w || top > box.h) return []
      return [{ ...pl, left, top }]
    })
  }, [publishedSlugs, fit, box])

  const open = selected ? pins.find(p => p.boat.id === selected)?.boat : undefined
  const openPlace = place ? places.find(pl => pl.slug === place) : undefined
  const clear = () => {
    setSelected(null)
    setPlace(null)
  }

  return (
    <div className="sh-hmap">
      <div className={`sh-hmap-canvas${place ? ' has-place' : ''}`} ref={ref} onClick={clear}>
      <HomeImage place="map" alt="İstanbul Boğazı haritası" fill sizes="(max-width: 1199px) 100vw, 842px" />
      {places.map(pl => (
        <button
          key={pl.slug}
          type="button"
          className={`sh-hmap-place sh-hmap-place--${pl.side}${pl.phone ? '' : ' sh-hmap-place--lg'}${place === pl.slug ? ' is-active' : ''}`}
          style={{ left: pl.left, top: pl.top }}
          aria-pressed={place === pl.slug}
          aria-label={`${pl.name}: bu konumdaki tekneleri göster`}
          onClick={e => {
            e.stopPropagation()
            setSelected(null)
            setPlace(place === pl.slug ? null : pl.slug)
          }}
        >
          <Image src="/brand/ahoy-mark.png" alt="" width={1244} height={547} sizes="40px" />
          <span>{pl.name}</span>
        </button>
      ))}
      {pins.map(({ boat, left, top }) => {
        const price = lowestPrice(boat.pricing)
        const active = boat.id === selected
        return (
          <button
            key={boat.id}
            type="button"
            className={`sh-map-pin sh-hmap-pin${active ? ' is-active' : ''}`}
            style={{ left, top }}
            title={cleanText(boat.title ?? 'Tekne')}
            aria-label={`${cleanText(boat.title ?? 'Tekne')}${price ? `, ${formatMoney(price.price, price.currency)}` : ''}`}
            onClick={e => {
              e.stopPropagation()
              setSelected(active ? null : boat.id)
            }}
          >
            {price ? formatMoney(price.price, price.currency) : <Anchor size={14} aria-hidden="true" />}
          </button>
        )
      })}
      {open && <HomeMapCard boat={open} onClose={() => setSelected(null)} />}
      <small className="sh-hmap-credit">© OpenStreetMap katkıda bulunanlar</small>
      </div>
      {/* durağın tekne listesi: masaüstünde haritanın sol üstünde (duraklar Boğaz boyunca ortada), telefonda haritanın altında */}
      {!open && openPlace && <PlaceCard name={openPlace.name} slug={openPlace.slug} boats={placeBoats} onClose={clear} />}
      {/* "Seyahatini şimdi planla": masaüstünde haritanın sağ altında, telefonda haritanın altında */}
      {!open && children}
    </div>
  )
}

function HomeMapCard({ boat, onClose }: { boat: Pinned; onClose: () => void }) {
  const title = cleanText(boat.title ?? 'İsimsiz tekne')
  const price = lowestPrice(boat.pricing)
  const place = [boat.marina, boat.city].filter(Boolean).join(', ')
  return (
    <div className="sh-map-card" role="dialog" aria-label={title} onClick={e => e.stopPropagation()}>
      <button type="button" className="sh-map-card-x" onClick={onClose} aria-label="Kapat">
        <X size={16} />
      </button>
      <Link href={listingPathOf(boat)} className="sh-map-card-link">
        <span className="sh-map-card-img">
          {boat.coverPhotoUrl ? <Image src={boat.coverPhotoUrl} alt="" fill sizes="120px" /> : <Anchor size={22} aria-hidden="true" />}
        </span>
        <span className="sh-map-card-body">
          {boat.isSample && <span className="sh-map-card-sample">Örnek ilan</span>}
          <b>{title}</b>
          {place && <small>{cleanText(place)}</small>}
          {price && <em>{formatMoney(price.price, price.currency)}&apos;den</em>}
        </span>
      </Link>
    </div>
  )
}

/** Seçilen durağın tekneleri: kısa liste (en çok 3), ilana gider; altta lokasyon sayfası bağlantısı. */
function PlaceCard({ name, slug, boats, onClose }: { name: string; slug: string; boats: Pinned[]; onClose: () => void }) {
  const shown = boats.slice(0, 3)
  return (
    <div className="sh-map-card sh-hmap-list" role="dialog" aria-label={`${name} tekneleri`} onClick={e => e.stopPropagation()}>
      <button type="button" className="sh-map-card-x" onClick={onClose} aria-label="Kapat">
        <X size={16} />
      </button>
      <p className="sh-hmap-list-title">{name}</p>
      {shown.length > 0 ? (
        <ul>
          {shown.map(b => {
            const price = lowestPrice(b.pricing)
            return (
              <li key={b.id}>
                <Link href={listingPathOf(b)}>
                  <span className="sh-hmap-list-img">
                    {b.coverPhotoUrl ? <Image src={b.coverPhotoUrl} alt="" fill sizes="64px" /> : <Anchor size={18} aria-hidden="true" />}
                  </span>
                  <span className="sh-hmap-list-body">
                    <b>{cleanText(b.title ?? 'İsimsiz tekne')}</b>
                    {price && <em>{formatMoney(price.price, price.currency)}&apos;den</em>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="sh-hmap-list-empty">Bu konumda şu an yayında tekne yok.</p>
      )}
      <Link href={`/tekne-kiralama/${slug}`} className="sh-hmap-list-all">
        {name} sayfasına git <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
      </Link>
    </div>
  )
}

'use client'

import Image from 'next/image'
import Link from '@/i18n/Link'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { HOME_MAP_SIZE } from '@ahoy/shared'
import { BOSPHORUS_PLACES } from './content'
import { HomeImage } from './HomeImages'

/**
 * Ana sayfa "Seyahatini planla" haritası: Google kullanılmaz. Boğaz hattı (Sarıyer–Karaköy/Üsküdar) OpenStreetMap
 * verisinden tasarımın açık krem/mavi stilinde, hiç etiketsiz, bir kez çizildi (public/home/map-istanbul.webp,
 * 2026-12-18; çizim reçetesi mobile-home-ekran/harita-kaynak). Üstüne işaretler oturtulur (Web Mercator):
 * panelde tanımlı lokasyonlardan seçilen Boğaz durakları, "ahoy!" logolu yer işareti. İşarete basınca o
 * lokasyonun sayfası açılır; haritada tekne gösterilmez (Hüsnü, 12-23).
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

export default function HomeMap({
  publishedSlugs,
  children,
}: {
  /** Yayındaki lokasyon slug'ları: Boğaz duraklarından yalnızca bunlar çizilir (sayfası olmayan işaret olmaz). */
  publishedSlugs: string[]
  children: ReactNode
}) {
  const t = useTranslations('home.plan')
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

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

  return (
    <div className="sh-hmap">
      <div className="sh-hmap-canvas" ref={ref}>
      <HomeImage place="map" alt={t('mapAlt')} fill sizes="(max-width: 1199px) 100vw, 842px" />
      {places.map(pl => (
        <Link
          key={pl.slug}
          href={`/tekne-kiralama/${pl.slug}`}
          className={`sh-hmap-place sh-hmap-place--${pl.side}${pl.phone ? '' : ' sh-hmap-place--lg'}`}
          style={{ left: pl.left, top: pl.top }}
          aria-label={t('openPlace', { place: pl.name })}
        >
          <Image src="/brand/ahoy-mark.png" alt="" width={1244} height={547} sizes="40px" />
          <span>{pl.name}</span>
        </Link>
      ))}
      <small className="sh-hmap-credit">{t('mapCredit')}</small>
      </div>
      {/* "Seyahatini şimdi planla": masaüstünde haritanın sağ altında, telefonda haritanın altında */}
      {children}
    </div>
  )
}

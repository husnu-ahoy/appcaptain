'use client'

import { useCallback, useRef, useState } from 'react'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, Ship } from 'lucide-react'

/**
 * /hakkimizda açılışı (sayfa 2026-12-20'ye kadar /neden-ahoy idi): üç kareli İstanbul panoraması (Instagram kaydırmalı gönderi düzeni).
 * Masaüstünde her sahne tam genişlikte görünür, "Kaydır" bir sonraki sahneye geçer.
 * Telefonda her ekran bir kare (4:5) olur: sol başlık → tekne → sağ başlık, sonra yeni sahne.
 * Sınıflar sh-pc-pano- (ahoy-pages.css).
 */

/** credit: Unsplash fotoğraf kimliği (Unsplash Lisansı). Metinler Ahoy'un İstanbul kaydırmalı gönderilerinden. */
type Scene = { left: string; right: string; sub: string[]; image: string; alt: string; credit: string }

const SCENES: Scene[] = [
  {
    left: 'Bir yakadan…',
    right: '…öbür yakaya.',
    sub: ['Kıtalar arası en güzel yolculuk,', 'köprünün altından.'],
    image: '/pages/neden-kopru.webp',
    alt: 'Boğaz köprüsü ve altından geçen tekneler',
    credit: 'rSEJ3kn9kEY',
  },
  {
    left: 'Kız Kulesi’ni hep kıyıdan izledin…',
    right: '…bu akşam yanından geç.',
    sub: ['Gün batımı karşında,', 'kule yanı başında.'],
    image: '/pages/neden-kiz-kulesi.webp',
    alt: 'Gün batımında Kız Kulesi ve karşı kıyıda Galata',
    credit: '9v4NTjDU6jc',
  },
  {
    left: 'İstanbul’a karadan bakan çok…',
    right: '…denizden bakan az.',
    sub: ['Sen az olanlardan ol.'],
    image: '/pages/neden-eminonu.webp',
    alt: 'Gün batımında denizden Eminönü kıyısı ve camiler',
    credit: 'cqqmLxjClJY',
  },
]

/** Noktalı rota: başlangıç halkası → tekne (orta) → bitiş noktası. viewBox kare oranıyla aynı (2,4:1). */
function Route() {
  return (
    <svg className="sh-pc-pano-route" viewBox="0 0 2400 1000" aria-hidden="true">
      <path d="M415 806 C 650 784, 980 772, 1258 772 C 1560 772, 1900 762, 2206 786" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="0 17" />
      <circle cx="415" cy="806" r="15" fill="#fff" stroke="#14B0DB" strokeWidth="7" />
      <circle cx="2206" cy="786" r="12" fill="#fff" />
    </svg>
  )
}

export default function WhyPanorama() {
  const trackRef = useRef<HTMLDivElement>(null)
  const [atEnd, setAtEnd] = useState(false)

  const onScroll = useCallback(() => {
    const t = trackRef.current
    if (!t) return
    setAtEnd(t.scrollLeft + t.clientWidth >= t.scrollWidth - 4)
  }, [])

  /** Bir sonraki tutunma noktasına git (masaüstünde sahne, telefonda kare); sondaysa başa dön. */
  const next = useCallback(() => {
    const t = trackRef.current
    if (!t) return
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    const base = t.getBoundingClientRect().left - t.scrollLeft
    const stops = Array.from(t.querySelectorAll<HTMLElement>('.sh-pc-pano-snap'))
      .filter(a => getComputedStyle(a).scrollSnapAlign !== 'none')
      .map(a => Math.round(a.getBoundingClientRect().left - base))
    const max = t.scrollWidth - t.clientWidth
    const target = stops.find(x => x > t.scrollLeft + 4 && x <= max + 4)
    t.scrollTo({ left: target === undefined ? 0 : target, behavior })
  }, [])

  return (
    <div className="sh-pc-panel sh-pc-pano">
      <div className="sh-pc-pano-track" ref={trackRef} onScroll={onScroll} tabIndex={0} role="region" aria-label="İstanbul’u denizden gör: kaydırılabilir görseller">
        {SCENES.map((s, i) => (
          <div key={s.image} className="sh-pc-pano-slide" role="group" aria-roledescription="görsel" aria-label={`${i + 1} / ${SCENES.length}`}>
            <Image src={s.image} alt={s.alt} fill priority={i === 0} sizes="(max-width: 900px) 300vw, 100vw" />
            <span className="sh-pc-pano-snap" aria-hidden="true" />
            <span className="sh-pc-pano-snap sh-pc-pano-snap--2" aria-hidden="true" />
            <span className="sh-pc-pano-snap sh-pc-pano-snap--3" aria-hidden="true" />
            <p className="sh-pc-pano-left">{s.left}</p>
            <div className="sh-pc-pano-right">
              <p className="sh-pc-pano-right-title">{s.right}</p>
              <p className="sh-pc-pano-sub">
                {s.sub.map((line, j) => (
                  <span key={j}>{line}</span>
                ))}
              </p>
            </div>
            <Route />
            <span className="sh-pc-pano-boat" aria-hidden="true">
              <Ship strokeWidth={1.9} />
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="sh-pc-pano-next" onClick={next} aria-label={atEnd ? 'İlk görsele dön' : 'Sonraki görsel'}>
        {atEnd ? (
          <>
            <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" /> Başa dön
          </>
        ) : (
          <>
            Kaydır <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
          </>
        )}
      </button>
    </div>
  )
}

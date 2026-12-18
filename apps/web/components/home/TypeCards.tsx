'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import { BOAT_TYPE_ART, DEFAULT_BOAT_ART } from '@/app/tekne-kiralama/BoatTypeArt'
import { BOAT_TYPES, EXPERIENCES } from './content'

/**
 * Ana sayfa kartları (tekne tipleri, deneyimler). Masaüstünde efektler üzerine gelince (CSS :hover).
 * Dokunmatik ekranda üzerine gelme yok; orada aynı efektler şöyle çalışır:
 *   - tekne kartı: ilk dokunuş kartı çevirir (arka yüz), arka yüzdeki ikinci dokunuş sayfaya gider;
 *   - deneyim kartı: kart ekranın ortasına gelince canlanır (fotoğraf yaklaşır, rozet öne çıkar, ok belirir).
 */
const TOUCH = '(hover: none)'

function useTouch() {
  const [touch, setTouch] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(TOUCH)
    const sync = () => setTouch(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return touch
}

/** Dokunmatikte: ekranın orta bandına giren karta `is-live` sınıfı (deneyim kartı efekti). */
function useInView(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current
    if (!enabled || !root) return
    const cards = [...root.querySelectorAll<HTMLElement>('.sh-tcard--xp')]
    const io = new IntersectionObserver(
      entries => entries.forEach(e => e.target.classList.toggle('is-live', e.isIntersecting)),
      { rootMargin: '-35% 0px -35% 0px', threshold: 0 },
    )
    cards.forEach(c => io.observe(c))
    return () => io.disconnect()
  }, [enabled])
  return ref
}

export function BoatTypeCards() {
  const touch = useTouch()
  const [open, setOpen] = useState<string | null>(null)

  // Dokunmatikte başka yere dokununca açık kart kapanır.
  useEffect(() => {
    if (!touch || !open) return
    const close = (e: Event) => {
      if (!(e.target as HTMLElement).closest('.sh-tcard--flip.is-open')) setOpen(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [touch, open])

  const onClick = (key: string) => (e: MouseEvent) => {
    if (!touch) return
    if (open !== key) {
      e.preventDefault() // ilk dokunuş: çevir, gitme
      setOpen(key)
    }
  }

  return (
    <>
      {BOAT_TYPES.map(b => {
        const Art = BOAT_TYPE_ART[b.key] ?? DEFAULT_BOAT_ART
        const isOpen = touch && open === b.key
        return (
          <Link key={b.title} href={b.href} className={`sh-tcard sh-tcard--flip${isOpen ? ' is-open' : ''}`} onClick={onClick(b.key)} aria-expanded={touch ? isOpen : undefined}>
            <div className="sh-tcard-3d">
              <div className="sh-tcard-face sh-tcard-front">
                <div className="sh-tcard-img">
                  <Image src={b.img} alt={b.title} fill sizes="(max-width: 860px) 78vw, 296px" />
                </div>
                <h3 className="sh-tcard-title">{b.title}</h3>
                <p className="sh-tcard-meta">{b.meta}</p>
              </div>
              <div className="sh-tcard-face sh-tcard-back" aria-hidden={!isOpen}>
                <span className="sh-tcard-art">
                  <Art />
                </span>
                <p className="sh-tcard-back-title">{b.title}</p>
                <p className="sh-tcard-back-text">{b.back}</p>
                <ul className="sh-tcard-facts">
                  {b.facts.map(f => (
                    <li key={f}>
                      <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                </ul>
                <span className="sh-tcard-cta">
                  Tekneleri gör <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                </span>
              </div>
            </div>
          </Link>
        )
      })}
    </>
  )
}

export function ExperienceCards() {
  const touch = useTouch()
  const ref = useInView(touch)
  return (
    <div className="sh-tcards-xp" ref={ref} style={{ display: 'contents' }}>
      {EXPERIENCES.map(x => (
        <Link key={x.title} href={x.href} className="sh-tcard sh-tcard--xp">
          <div className="sh-tcard-img">
            <span className="sh-badge">{x.badge}</span>
            <Image src={x.img} alt={x.title} fill sizes="(max-width: 860px) 78vw, 296px" />
            <span className="sh-tcard-go" aria-hidden="true">
              <ArrowUpRight size={18} strokeWidth={2.2} />
            </span>
          </div>
          <h3 className="sh-tcard-title">{x.title}</h3>
          <p className="sh-tcard-desc">{x.desc}</p>
        </Link>
      ))}
    </div>
  )
}

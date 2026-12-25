'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react'

interface Photo {
  url: string
  alt: string
}

/** Izgara yerleşimi: dört fotoğrafta eşit dört kare; üç fotoğrafta kapak (m) üstte boydan boya, tek fotoğrafta tek başına. */
const AREAS: Record<number, string[]> = { 1: ['m'], 2: ['m', 'b'], 3: ['m', 'b', 'c'], 4: ['m', 'b', 'c', 'a'] }
/** Izgaranın tamamını kaplayan hücre: tek fotoğraf ya da üçlüde kapak. */
const isFull = (count: number, area: string) => area === 'm' && count !== 2 && count !== 4

/**
 * Deneyim galerisi: en çok dört fotoğraflık kare dizilim. Masaüstünde dokunulan fotoğraf büyür;
 * telefonda önce bütün fotoğraflar iki sütunlu bir pencerede açılır, oradan seçilen büyür.
 */
export default function ExperienceGallery({ photos, title }: { photos: Photo[]; title: string }) {
  const t = useTranslations('experience.gallery')
  const common = useTranslations('common')
  const [open, setOpen] = useState<number | null>(null)
  const [wall, setWall] = useState(false)
  const count = photos.length
  const show = (i: number) => (window.matchMedia('(max-width: 860px)').matches && count > 1 ? setWall(true) : setOpen(i))

  const go = useCallback((d: number) => setOpen(i => (i === null ? i : (i + d + count) % count)), [count])

  useEffect(() => {
    if (open === null && !wall) return
    const onKey = (e: KeyboardEvent) => {
      // Büyütülmüş fotoğraf duvarın üstündedir: Esc önce onu kapatır.
      if (e.key === 'Escape') return open !== null ? setOpen(null) : setWall(false)
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, wall, go])

  if (count === 0) return <div className="sh-xpg sh-xpg--empty">{t('empty')}</div>

  const shown = photos.slice(0, 4)
  const areas = AREAS[shown.length]!

  return (
    <>
      <div className={`sh-xpg sh-xpg--n${shown.length}`}>
        {shown.map((p, i) => (
          <button
            key={p.url + i}
            type="button"
            className={`sh-xpg-cell sh-xpg-cell--${areas[i]}`}
            onClick={() => show(i)}
            aria-label={t('enlarge', { index: i + 1, count })}
          >
            <Image
              src={p.url}
              alt={p.alt || title}
              fill
              priority={i === 0}
              sizes={isFull(shown.length, areas[i]!) ? '(max-width: 860px) 100vw, (max-width: 1280px) 62vw, 820px' : '(max-width: 860px) 50vw, (max-width: 1280px) 31vw, 410px'}
            />
          </button>
        ))}
        {count > 1 && (
          <button type="button" className="sh-xpg-all" onClick={() => show(0)}>
            <Images size={17} strokeWidth={1.9} aria-hidden="true" /> <span>{t('all')}</span>
          </button>
        )}
      </div>

      {/* telefon: bütün fotoğraflar iki sütunda */}
      {wall &&
        createPortal(
          <div className="sh-xpg-wall" role="dialog" aria-modal="true" aria-label={t('label')}>
            <button type="button" className="sh-xm-icon" onClick={() => setWall(false)} aria-label={common('close')} autoFocus>
              <X size={22} strokeWidth={2} aria-hidden="true" />
            </button>
            <div>
              {[0, 1].map(col => (
                <div key={col}>
                  {photos.map((p, i) =>
                    i % 2 === col ? (
                      <button key={p.url + i} type="button" onClick={() => setOpen(i)} aria-label={t('enlarge', { index: i + 1, count })}>
                        {/* Yükseklik fotoğrafın kendi oranından gelir (.sh-xpg-wall img); buradaki sayılar yüklenene kadarki yer tutucudur. */}
                        <Image src={p.url} alt={p.alt || title} width={600} height={450} sizes="50vw" />
                      </button>
                    ) : null,
                  )}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}

      {open !== null && (
        <div className="sh-lightbox" role="dialog" aria-modal="true" aria-label={t('label')} onClick={() => setOpen(null)}>
          <button type="button" className="sh-lb-close" onClick={() => setOpen(null)} aria-label={common('close')}>
            <X size={22} />
          </button>
          <span className="sh-lb-count">
            {open + 1} / {count}
          </span>
          <div className="sh-lb-stage" onClick={e => e.stopPropagation()}>
            <Image src={photos[open]!.url} alt={photos[open]!.alt || title} fill sizes="100vw" style={{ objectFit: 'contain' }} />
          </div>
          {count > 1 && (
            <>
              <button
                type="button"
                className="sh-lb-nav sh-lb-prev"
                onClick={e => {
                  e.stopPropagation()
                  go(-1)
                }}
                aria-label={t('previous')}
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                className="sh-lb-nav sh-lb-next"
                onClick={e => {
                  e.stopPropagation()
                  go(1)
                }}
                aria-label={t('next')}
              >
                <ChevronRight size={26} />
              </button>
            </>
          )}
        </div>
      )}
    </>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import DolphinMascot from '@/components/sh/DolphinMascot'

export const metadata: Metadata = {
  title: 'Sayfa bulunamadı | AhoyBoat',
}

/** 404: tasarımcının "Bu koy haritada yok." sayfası; sağda rotadan çıkmış bir teknenin deniz haritası. */
export default function NotFound() {
  return (
    <section className="ah-404" aria-labelledby="ah-404-title">
      <div className="sh-container ah-404-inner">
        <div className="ah-404-copy">
          <DolphinMascot mood="sad" className="ah-404-mascot" />
          <p className="ah-404-eyebrow">Sayfa bulunamadı</p>
          <h1 className="ah-404-title" id="ah-404-title">
            <span className="l1">Bu koy haritada</span> <span className="l2">yok.</span>
          </h1>
          <p className="ah-404-lede">
            Aradığın sayfa demir almış ya da adresi değişmiş olabilir. Seni bildiğin sulara geri götürelim.
          </p>
          <div className="ah-404-actions">
            <Link className="sh-btn sh-btn--navy" href="/">
              Ana sayfaya dön
            </Link>
            <Link className="sh-btn sh-btn--white" href="/tekne-kiralama">
              Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
          <p className="ah-404-links">
            <span>Belki bunlar:</span>
            <Link href="/deneyimler">Deneyimler</Link>
            <Link href="/neden-ahoy">Neden AhoyBoat</Link>
            <Link href="/blog">Deniz Rehberi</Link>
            <Link href="/cashback">Cashback</Link>
          </p>
        </div>

        <div className="ah-404-chart">
          <svg viewBox="0 0 520 520" fill="none" role="img" aria-label="Rotadan çıkmış bir tekneyi gösteren deniz haritası">
            <g stroke="#fff" strokeOpacity=".14" strokeWidth="1">
              <path d="M0 130h520M0 260h520M0 390h520M130 0v520M260 0v520M390 0v520" />
            </g>
            <path
              d="M-10 330C60 300 96 236 150 226c58-10 84 44 138 40 60-4 70-88 132-104 44-11 80 10 110 30v338H-10Z"
              fill="#50B1D4"
              fillOpacity=".16"
            />
            <path
              d="M-10 396c70-30 116-70 176-74 62-4 86 40 144 34 62-6 82-84 142-98 30-7 56-2 78 8v264H-10Z"
              fill="#50B1D4"
              fillOpacity=".14"
            />
            <path
              d="M64 452C96 380 150 372 190 330c38-40 30-96 82-122 40-20 76-4 104-34"
              stroke="#fff"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="2 11"
            />
            <g transform="translate(376 174)">
              <circle r="34" fill="#fff" fillOpacity=".1" />
              <circle r="17" fill="#fff" fillOpacity=".16" />
              <path d="M-9-9 9 9M9-9-9 9" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
            </g>
            <g transform="translate(64 452)">
              <circle r="7" fill="#50B1D4" />
              <circle r="13" stroke="#50B1D4" strokeOpacity=".6" strokeWidth="1.6" />
            </g>
            <g transform="translate(120 116)" stroke="#fff" strokeLinecap="round">
              <circle r="46" strokeOpacity=".5" strokeWidth="1.4" />
              <circle r="34" strokeOpacity=".22" strokeWidth="1" />
              <path d="M0-58V-40M0 40V58M-58 0H-40M40 0H58" strokeOpacity=".6" strokeWidth="1.4" />
              <path d="M0-30 9 0 0 30-9 0Z" fill="#fff" fillOpacity=".92" stroke="none" transform="rotate(38)" />
              <path d="M0 0 9 0 0 30-9 0Z" fill="#50B1D4" stroke="none" transform="rotate(38)" />
              <circle r="3" fill="#153676" stroke="none" />
            </g>
            <text
              x="120"
              y="48"
              textAnchor="middle"
              fill="#fff"
              fillOpacity=".8"
              fontFamily="Inter, system-ui, sans-serif"
              fontSize="13"
              fontWeight="600"
            >
              K
            </text>
          </svg>
          <span className="ah-404-code" aria-hidden="true">
            404
          </span>
          <span className="ah-404-coord">36°37′K · 29°06′D · rota bulunamadı</span>
        </div>
      </div>
    </section>
  )
}

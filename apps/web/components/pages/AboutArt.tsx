import type { ReactNode } from 'react'

/**
 * Ahoy'a özgü hareketli çizimler: /yardim-merkezi'ndeki yuvarlak resimler (kalkan, cüzdan + ₺ jeton) ve
 * /neden-ahoy'daki iletişim çizimi. Hareketler CSS ile (ahoy-pages.css, sh-art-*), "hareketi azalt"
 * ayarında durur. /neden-ahoy'un 3D görselleri: public/pages/neden-3d.
 */

const BLUE = '#36A3DB'
const NAVY = '#183D85'
const INK = '#1B2A44'
const TEAL = '#55A99D'
const CORAL = '#FF7A5C'
const YELLOW = '#F7C548'

function ArtFrame({ id, blob, children }: { id: string; blob: string; children: ReactNode }) {
  return (
    <svg className="sh-pc-art" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id}>
          <circle cx="120" cy="124" r="100" />
        </clipPath>
      </defs>
      <circle cx="120" cy="124" r="100" fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <path d={blob} fill={BLUE} />
      </g>
      <g fill="none" stroke={TEAL} strokeWidth="3" strokeLinecap="round">
        <path className="art-swirl" d="M190 64c20 22 28 52 18 84" strokeDasharray="10 9" />
        <path className="art-swirl" d="M40 100c-9 22-6 46 8 64" strokeDasharray="10 9" />
        <g className="art-spark">
          <path d="M120 10v11M103 15l6 9M137 15l-6 9" />
        </g>
      </g>
      {children}
    </svg>
  )
}

/** %15 cashback: cüzdan, üstünde süzülen ₺ jeton, çevresinde dönen ok. */
export function CashbackArt() {
  return (
    <ArtFrame id="hk-art-3" blob="M36 126c10-42 60-62 100-48 36 12 74 8 88 46 14 42-12 92-62 102-52 10-122-10-126-100Z">
      <path d="M82 112l64-10 4 26-64 10Z" fill="#fff" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M92 118l40-6" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="62" y="120" width="116" height="72" rx="15" fill={NAVY} stroke={INK} strokeWidth="2.5" />
      <path d="M62 140h116" stroke="#fff" strokeWidth="2" opacity="0.18" />
      <rect x="144" y="142" width="40" height="28" rx="10" fill="#2D5FB8" stroke={INK} strokeWidth="2.5" />
      <circle cx="157" cy="156" r="5" fill={YELLOW} />
      <g className="art-spin" style={{ transformOrigin: '120px 76px' }}>
        <path d="M120 36a40 40 0 1 1-37.6 26.3" fill="none" stroke={TEAL} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M74.9 64.8 83.4 59.5 86.5 69.0" fill="none" stroke={TEAL} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className="art-float">
        <circle cx="120" cy="76" r="27" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
        <circle cx="120" cy="76" r="19.5" fill="none" stroke="#DDA327" strokeWidth="2.5" />
        <text x="120" y="86" textAnchor="middle" fontSize="27" fontWeight="800" fill={NAVY} fontFamily="Manrope, system-ui, sans-serif">
          ₺
        </text>
      </g>
      <g className="art-spark">
        <circle cx="62" cy="104" r="15" fill={CORAL} stroke={INK} strokeWidth="2.2" />
        <text x="62" y="110" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff" fontFamily="Manrope, system-ui, sans-serif">
          %
        </text>
      </g>
    </ArtFrame>
  )
}

/* ---- Değerlerimiz (12-21): dört ilke, rakamlardaki resimlerle aynı dilde ---- */

/** Önce güven: kalkan + onay işareti, köşede parlayan yıldız. */
export function TrustArt() {
  return (
    <ArtFrame id="hk-val-1" blob="M40 150c-6-44 34-78 82-74 44 4 80-22 104 12 22 34 4 90-40 112-46 22-136 10-146-50Z">
      <g className="art-float">
        <path d="M120 44l56 20v40c0 36-24 60-56 74-32-14-56-38-56-74V64Z" fill={NAVY} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M120 58l42 15v31c0 28-18 48-42 60-24-12-42-32-42-60V73Z" fill="#fff" />
        <path d="M120 58v106c-24-12-42-32-42-60V73Z" fill="#E2F1FA" />
        <path d="M98 112l16 15 30-34" fill="none" stroke={TEAL} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className="art-spark">
        <path d="M186 52l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill={YELLOW} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="58" cy="66" r="4" fill={CORAL} />
      </g>
    </ArtFrame>
  )
}

/** Bize ulaş: alttan yükselen telefon, sırayla beliren mesaj balonları, kalp, can simidi. */
export function ContactArt() {
  return (
    <svg className="sh-pc-contact-art" viewBox="0 0 360 400" aria-hidden="true" focusable="false">
      <path d="M38 300c-6-70 50-118 118-112 60 6 92-40 146-18 52 22 64 100 40 160-14 36-32 60-52 70H58c-14-28-18-62-20-100Z" fill={BLUE} opacity="0.9" />
      <g fill="none" stroke={TEAL} strokeWidth="3" strokeLinecap="round">
        <path className="art-swirl" d="M304 120c26 26 34 64 22 100" strokeDasharray="10 9" />
        <path className="art-swirl" d="M44 170c-14 26-14 58 0 84" strokeDasharray="10 9" />
      </g>
      <g className="art-swing" style={{ transformOrigin: '70px 236px' }}>
        <circle cx="70" cy="270" r="24" fill="none" stroke="#fff" strokeWidth="14" />
        <circle cx="70" cy="270" r="24" fill="none" stroke={CORAL} strokeWidth="14" strokeDasharray="13 24.7" strokeDashoffset="6.5" />
        <circle cx="70" cy="270" r="31" fill="none" stroke={INK} strokeWidth="2.2" />
        <circle cx="70" cy="270" r="17" fill="none" stroke={INK} strokeWidth="2.2" />
        <path d="M70 239v-6" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <g transform="rotate(-7 196 260)">
        <rect x="116" y="96" width="166" height="330" rx="30" fill={NAVY} stroke={INK} strokeWidth="2.5" />
        <rect x="127" y="108" width="144" height="306" rx="21" fill="#fff" />
        <rect x="174" y="116" width="50" height="12" rx="6" fill={NAVY} />
        <g className="art-msg">
          <rect x="139" y="144" width="96" height="32" rx="13" fill="#EEF2F7" />
          <path d="M151 156h58M151 165h38" stroke="#B7C2D1" strokeWidth="4" strokeLinecap="round" />
        </g>
        <g className="art-msg art-msg--2">
          <rect x="165" y="188" width="94" height="32" rx="13" fill={BLUE} />
          <path d="M177 200h62M177 209h40" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
        </g>
        <g className="art-msg art-msg--3">
          <rect x="139" y="232" width="80" height="32" rx="13" fill="#EEF2F7" />
          <path d="M151 244h48M151 253h30" stroke="#B7C2D1" strokeWidth="4" strokeLinecap="round" />
        </g>
        <rect x="139" y="276" width="58" height="26" rx="13" fill="#EEF2F7" />
        <circle className="art-dot" cx="155" cy="289" r="3.6" fill="#8C99AB" />
        <circle className="art-dot" cx="168" cy="289" r="3.6" fill="#8C99AB" />
        <circle className="art-dot" cx="181" cy="289" r="3.6" fill="#8C99AB" />
      </g>
      <g className="art-heart">
        <path d="M290 92c-14-10-26-19-26-31 0-8 6-14 13-14 6 0 10 3 13 8 3-5 7-8 13-8 7 0 13 6 13 14 0 12-12 21-26 31Z" fill={CORAL} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      </g>
      <g className="art-spark" fill="none" stroke={TEAL} strokeWidth="3" strokeLinecap="round">
        <path d="M318 40l8-8M330 60h11M304 30l-2-11" />
      </g>
    </svg>
  )
}

/** Başlık üstündeki küçük, yavaşça dönen can simidi. */
export function LifebuoyIcon() {
  return (
    <svg className="sh-pc-buoy" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="21" fill="none" stroke="#fff" strokeWidth="13" />
      <circle cx="32" cy="32" r="21" fill="none" stroke={CORAL} strokeWidth="13" strokeDasharray="11 22" strokeDashoffset="5.5" />
      <circle cx="32" cy="32" r="27.5" fill="none" stroke={INK} strokeWidth="2" />
      <circle cx="32" cy="32" r="14.5" fill="none" stroke={INK} strokeWidth="2" />
    </svg>
  )
}

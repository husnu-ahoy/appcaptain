import type { ReactNode } from 'react'
import Image from 'next/image'

/**
 * /neden-ahoy için çizimler (sayfa 2026-12-20'ye kadar /hakkimizda idi): dört yuvarlak, hareketli resim (kıyı haritası, yelkenli,
 * cüzdan + ₺ jeton, can simidi + sohbet balonu), iletişim çizimi ve "Değerlerimiz" yanındaki eğik
 * telefon (içinde canlı sitenin gerçek ekranı), 12-21'den beri dört ilkenin resimleri (kalkan, etiket + büyüteç,
 * kaplumbağa, kaptan şapkası). Hepsi Ahoy'a özgü; hareketler CSS ile (ahoy-pages.css, sh-art-*),
 * "hareketi azalt" ayarında durur.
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

/** 8.333 km kıyı: katlanmış harita, noktalı rota, zıplayan iğne. */
export function CoastArt() {
  return (
    <ArtFrame id="hk-art-1" blob="M44 178C30 138 62 104 112 108c46 4 76-30 108 0 30 30 18 92-24 118-40 24-122 10-152-48Z">
      <defs>
        <clipPath id="hk-art-1-map">
          <path d="M0 8 46 0l46 8 46-8v96l-46 8-46-8-46 8Z" />
        </clipPath>
      </defs>
      <g className="art-float">
        <g transform="translate(50 76) rotate(-9)">
          <path d="M0 8 46 0v96L0 104Z" fill="#fff" />
          <path d="M46 0l46 8v96l-46-8Z" fill="#EEF3F9" />
          <path d="M92 8l46-8v96l-46 8Z" fill="#fff" />
          <g clipPath="url(#hk-art-1-map)">
            <path d="M0 0h62c-8 20 2 36-12 50-12 12-8 30-26 54H0Z" fill="#CBE8F6" />
          </g>
          <path d="M62 1c-8 20 2 36-12 50-12 12-8 30-26 54" fill="none" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M46 0v96M92 8v96" stroke={INK} strokeWidth="2" opacity="0.25" />
          <path d="M0 8 46 0l46 8 46-8v96l-46 8-46-8-46 8Z" fill="none" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path className="art-route" d="M30 84c22-10 34 2 50-20 14-18 28-8 38-34" fill="none" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="0.1 8.9" />
          <circle cx="30" cy="84" r="4.5" fill={NAVY} />
          <g className="art-pin">
            <path d="M118 30c-10-12-13-18-13-24a13 13 0 1 1 26 0c0 6-3 12-13 24Z" fill={CORAL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="118" cy="6" r="4.5" fill="#fff" />
          </g>
        </g>
      </g>
    </ArtFrame>
  )
}

/** 4 deniz: dalgalarda sallanan yelkenli, güneş. */
export function SeasArt() {
  const wave = 'q15 -9 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0'
  return (
    <ArtFrame id="hk-art-2" blob="M24 156c18-28 58-36 98-30 40 6 72-8 104 8 16 42-4 88-50 104-52 18-136 2-152-82Z">
      <circle className="art-sun" cx="74" cy="76" r="15" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
      <g className="art-rock">
        <path d="M122 54v98" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M122 54l20 7-20 7Z" fill={CORAL} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M127 66v76h48Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M117 76v66H82Z" fill="#E2F1FA" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M70 150h104l-15 26H85Z" fill={NAVY} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M82 160h80" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
      </g>
      <g clipPath="url(#hk-art-2)" fill="none" stroke="#fff" strokeLinecap="round">
        <path className="art-wave" d={`M0 178${wave}`} strokeWidth="4" />
        <path className="art-wave art-wave--slow" d={`M-15 200${wave}`} strokeWidth="3.5" opacity="0.6" />
      </g>
    </ArtFrame>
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

/** 7/24 destek: sallanan can simidi, yazıyor gibi üç noktalı sohbet balonu. */
export function SupportArt() {
  return (
    <ArtFrame id="hk-art-4" blob="M28 134c0-50 50-72 92-62 40 10 62-20 92 10 26 28 18 92-22 120-42 30-152 20-162-68Z">
      <g className="art-swing" style={{ transformOrigin: '104px 90px' }}>
        <path d="M104 96v-6" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="104" cy="146" r="41" fill="none" stroke="#fff" strokeWidth="26" />
        <circle cx="104" cy="146" r="41" fill="none" stroke={CORAL} strokeWidth="26" strokeDasharray="22 42.4" strokeDashoffset="11" />
        <circle cx="104" cy="146" r="54" fill="none" stroke={INK} strokeWidth="2.5" />
        <circle cx="104" cy="146" r="28" fill="none" stroke={INK} strokeWidth="2.5" />
        <circle cx="104" cy="146" r="41" fill="none" stroke={INK} strokeWidth="1.6" strokeDasharray="2 6" opacity="0.35" />
      </g>
      <g className="art-float">
        <path d="M152 50h42a22 22 0 0 1 22 22v10a22 22 0 0 1-22 22h-34l-18 14 4-15a22 22 0 0 1-16-21V72a22 22 0 0 1 22-22Z" fill={NAVY} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <circle className="art-dot" cx="157" cy="77" r="5.5" fill="#fff" />
        <circle className="art-dot" cx="175" cy="77" r="5.5" fill="#fff" />
        <circle className="art-dot" cx="193" cy="77" r="5.5" fill="#fff" />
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

/** Şeffaflık: fiyat etiketi (₺), üzerinde sallanan büyüteç. */
export function ClarityArt() {
  return (
    <ArtFrame id="hk-val-2" blob="M30 140c6-46 52-70 96-58 40 10 78-6 92 36 12 40-14 86-60 96-50 10-120-10-128-74Z">
      <g className="art-float">
        <g transform="rotate(-18 110 128)">
          <path d="M62 100l56-10 50 0a10 10 0 0 1 10 10v52a10 10 0 0 1-10 10h-50l-56-10Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="82" cy="126" r="6" fill={CORAL} stroke={INK} strokeWidth="2.2" />
          <text x="142" y="136" textAnchor="middle" fontSize="26" fontWeight="800" fill={NAVY} fontFamily="Manrope, system-ui, sans-serif">
            ₺
          </text>
          <path d="M104 146h60" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
        </g>
      </g>
      <g className="art-swing" style={{ transformOrigin: '150px 70px' }}>
        <circle cx="150" cy="70" r="26" fill="#CBE8F6" fillOpacity="0.75" stroke={INK} strokeWidth="2.5" />
        <circle cx="150" cy="70" r="19" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
        <path d="M168 89l20 20" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M172 93l16 16" stroke={YELLOW} strokeWidth="7" strokeLinecap="round" />
        <path d="M138 62a14 14 0 0 1 10-7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </g>
    </ArtFrame>
  )
}

/** Denize saygı: dalgalarda yüzen deniz kaplumbağası, üstte yaprak. */
export function SeaCareArt() {
  const wave = 'q15 -9 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0'
  return (
    <ArtFrame id="hk-val-3" blob="M26 150c14-34 54-44 96-36 40 8 72-12 102 12 20 40-2 90-48 106-52 18-138 0-150-82Z">
      <g className="art-rock">
        <g transform="translate(0 6)">
          <ellipse cx="118" cy="112" rx="46" ry="34" fill={TEAL} stroke={INK} strokeWidth="2.5" />
          <path d="M96 92l12 12-4 20M140 92l-12 12 4 20M108 104h20M86 118l18-12M150 118l-18-12M104 124h28" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
          <circle cx="170" cy="108" r="13" fill="#8FD1C8" stroke={INK} strokeWidth="2.5" />
          <circle cx="174" cy="105" r="2.3" fill={INK} />
          <path d="M82 92c-12-12-22-14-32-10 6 10 16 14 28 14ZM82 134c-12 10-20 12-30 10 4-10 14-16 28-16ZM152 136c10 10 18 12 28 8-4-10-14-14-26-14Z" fill="#8FD1C8" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      </g>
      <g className="art-float">
        <path d="M158 44c22-4 36 6 38 24-20 6-34-2-38-24Z" fill="#7CC27A" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M162 48l30 18" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      </g>
      <g clipPath="url(#hk-val-3)" fill="none" stroke="#fff" strokeLinecap="round">
        <path className="art-wave" d={`M0 176${wave}`} strokeWidth="4" />
        <path className="art-wave art-wave--slow" d={`M-15 198${wave}`} strokeWidth="3.5" opacity="0.6" />
      </g>
    </ArtFrame>
  )
}

/** Yerel kaptanlar: altın çapalı kaptan şapkası, yanında küçük dümen. */
export function CaptainsArt() {
  return (
    <ArtFrame id="hk-val-4" blob="M34 132c8-44 56-66 98-54 40 10 78 2 90 44 10 42-18 88-66 96-52 8-116-14-122-86Z">
      <g className="art-float">
        <path d="M58 118c6-36 32-54 62-54s56 18 62 54c-18 10-38 14-62 14s-44-4-62-14Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M58 118c18 10 38 14 62 14s44-4 62-14l6 18c-20 10-42 16-68 16s-48-6-68-16Z" fill={NAVY} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M52 136c20 14 42 22 68 22s48-8 68-22l-10 22c-16 10-36 14-58 14s-42-4-58-14Z" fill="#0F2A60" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="120" cy="104" r="17" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
        <path d="M120 94v18M112 104h16M111 110c3 5 15 5 18 0" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="120" cy="92" r="2.2" fill={INK} />
      </g>
      <g className="art-spin" style={{ transformOrigin: '186px 72px' }}>
        <circle cx="186" cy="72" r="16" fill="none" stroke={CORAL} strokeWidth="5" />
        <circle cx="186" cy="72" r="5" fill={CORAL} />
        <path d="M186 50v44M164 72h44M170 56l32 32M202 56l-32 32" stroke={CORAL} strokeWidth="3" strokeLinecap="round" />
      </g>
    </ArtFrame>
  )
}

/**
 * Değerlerimiz yanındaki eğik telefon: ahoyboat.com ana sayfasının gerçek telefon görüntüsü
 * (390 px genişlikte, 2026-12-20 canlı siteden alındı: public/pages/hakkimizda-site-telefon.webp).
 */
export function ValuesPhone() {
  return (
    <div className="sh-pc-phone" role="img" aria-label="ahoyboat.com ana sayfası, telefondan görünüm">
      <div className="sh-pc-phone-screen" aria-hidden="true">
        <span className="sh-pc-phone-bar">
          <span className="sh-pc-phone-island" />
        </span>
        <Image src="/pages/hakkimizda-site-telefon.webp" alt="" width={900} height={1948} sizes="(max-width: 640px) 260px, 320px" />
      </div>
    </div>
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

/** Mavi şeritteki küçük telefon: canlı sitenin gerçek ekran görüntüsü. */
export function SitePhone({ src, className }: { src: string; className?: string }) {
  return (
    <span className={`sh-pc-mini-phone${className ? ` ${className}` : ''}`}>
      <span className="sh-pc-mini-phone-screen">
        <Image src={src} alt="" width={900} height={1948} sizes="240px" />
        <span className="sh-pc-mini-phone-island" />
      </span>
    </span>
  )
}

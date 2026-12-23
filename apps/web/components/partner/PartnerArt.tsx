import type { ReactNode } from 'react'

/**
 * Tekne sahipleri (/tekne-sahipleri) ve tanıtım ortaklığı (/tanitim-ortagi) sayfalarının çizimleri.
 * Yunus maskotun diliyle elle çizildi: lacivert kontur, beyaz gövde, turkuaz ve sarı vurgu.
 * Hepsi süs görselidir (aria-hidden); hareketler ahoy-partners.css'te ve "hareketi azalt" ayarında durur.
 */
const NAVY = '#0C2C45'
const TQ = '#00B4D8'
const PALE = '#CDEFF7'
const GOLD = '#FFC83D'
const CORAL = '#FF7A5C'

function Line({ viewBox, className, width = 3, children }: { viewBox: string; className?: string; width?: number; children: ReactNode }) {
  return (
    <svg
      className={className}
      viewBox={viewBox}
      fill="none"
      stroke={NAVY}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

/** Hero fotoğrafının dalgalı alt kenarı: iki yarı saydam dalga, önde sayfanın beyazı. */
export function WaveEdge() {
  return (
    <svg className="sh-to-edge" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 58C250 20 420 128 760 118S1230 14 1440 40V170H0Z" fill="#fff" opacity="0.22" />
      <path d="M0 96C230 40 470 150 780 116S1220 48 1440 88V170H0Z" fill="#fff" opacity="0.38" />
      <path d="M0 72C260 176 560 176 860 122S1260 74 1440 128V171H0Z" fill="#fff" />
    </svg>
  )
}

/** Şamandıraya takılı, rakamlı sinyal bayrağı (adımlar). */
export function StepFlag({ n, last = false }: { n: number; last?: boolean }) {
  return (
    <Line viewBox="0 0 120 120" className="sh-to-flag">
      <g className="sh-to-bob">
        <path d="M44 86V10" strokeWidth="4" />
        <path d="M46 12c20-7 32 7 56 0v40c-24 7-36-7-56 0z" fill={last ? GOLD : '#fff'} />
        <text x="74" y="41" textAnchor="middle" fill={NAVY} stroke="none" fontSize="25" fontWeight="800">
          {n}
        </text>
        <path d="M30 86h28l8 22H22z" fill={CORAL} />
        <path d="M27 95h34" stroke="#fff" strokeWidth="5" />
      </g>
      <path d="M4 108q10-8 20 0t20 0 20 0 20 0 20 0" stroke={TQ} strokeWidth="4" />
    </Line>
  )
}

/** Kimler için: içerik üreticisi, blog, şirket. */
export function AudienceArt({ kind }: { kind: 'uretici' | 'blog' | 'sirket' }) {
  return (
    <Line viewBox="0 0 220 170" className="sh-af-who-art">
      <path d="M30 160V96a80 80 0 0 1 160 0v64z" fill={PALE} stroke="none" />
      {kind === 'uretici' && (
        <>
          <path d="M108 124l-26 38M112 124l26 38M110 124v38" strokeWidth="4" />
          <rect x="74" y="24" width="72" height="104" rx="13" fill={NAVY} transform="rotate(-5 110 76)" />
          <g transform="rotate(-5 110 76)">
            <rect x="81" y="31" width="58" height="90" rx="7" fill="#fff" strokeWidth="2.4" />
            <circle cx="104" cy="58" r="11" fill={GOLD} strokeWidth="2.4" />
            <path d="M81 88q10-9 20 0t20 0 18 0v26a7 7 0 0 1-7 7H88a7 7 0 0 1-7-7z" fill={TQ} strokeWidth="2.4" />
          </g>
          <path d="M171 60c-5-6-14-2-13 5 1 6 8 9 13 13 5-4 12-7 13-13 1-7-8-11-13-5z" fill={CORAL} />
          <path d="M46 62l22 13-22 13z" fill="#fff" />
        </>
      )}
      {kind === 'blog' && (
        <>
          <rect x="44" y="42" width="132" height="88" rx="9" fill="#fff" />
          <path d="M44 60h132" />
          <circle cx="55" cy="51" r="2.6" fill={NAVY} stroke="none" />
          <circle cx="65" cy="51" r="2.6" fill={NAVY} stroke="none" />
          <rect x="56" y="70" width="46" height="46" rx="5" fill={TQ} strokeWidth="2.4" />
          <path d="M79 76v28M81 80l13 21H81zM77 84l-9 17h9zM64 106h30" stroke="#fff" fill="#fff" strokeWidth="2.2" />
          <path d="M114 76h50M114 88h50M114 100h38M114 112h44" />
          <path d="M28 130h164l-9 16a8 8 0 0 1-7 4H44a8 8 0 0 1-7-4z" fill="#fff" />
          <path d="M176 30l12-14 10 8-12 14-13 5z" fill={GOLD} />
        </>
      )}
      {kind === 'sirket' && (
        <>
          <path d="M60 154V48h62v106M122 154V82h46v72" fill="#fff" />
          <path d="M91 48V18M91 20c12-5 20 5 34 0v18c-14 5-22-5-34 0" fill={CORAL} />
          {[62, 84, 106].map(y => (
            <g key={y}>
              <rect x="72" y={y} width="14" height="13" rx="2" fill={TQ} strokeWidth="2.4" />
              <rect x="96" y={y} width="14" height="13" rx="2" fill={TQ} strokeWidth="2.4" />
            </g>
          ))}
          {[96, 118].map(y => (
            <path key={y} d={`M134 ${y}h22`} />
          ))}
          <path d="M83 154v-24h16v24" fill={GOLD} />
          <path d="M22 154h176" strokeWidth="4" />
        </>
      )}
    </Line>
  )
}

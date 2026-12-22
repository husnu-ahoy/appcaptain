import type { ReactNode } from 'react'
import DolphinMascot from '@/components/sh/DolphinMascot'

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

/** Hero'nun altındaki deniz: üç sıra dalga, farklı hızlarda kayar. */
export function Sea() {
  // 0–2880 arası kesintisiz yinelenen dalga (dönem 240)
  const crest = (y: number, h: number) => `M0 ${y}${Array.from({ length: 12 }, () => `q60 ${-h} 120 0t120 0`).join('')}`
  return (
    <div className="sh-to-sea" aria-hidden="true">
      {[
        { y: 40, h: 26, fill: '#8FDDEE' },
        { y: 62, h: 22, fill: TQ },
        { y: 92, h: 18, fill: '#0A9CC4' },
      ].map(({ y, h, fill }, i) => (
        <svg key={fill} className={`sh-to-wave sh-to-wave--${i + 1}`} viewBox="0 0 2880 170" preserveAspectRatio="none">
          <path d={`${crest(y, h)}V170H0Z`} fill={fill} />
          <path d={crest(y, h)} fill="none" stroke={NAVY} strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
      ))}
    </div>
  )
}

/** Dümendeki kaptan yunus, bayraklarla süslü teknesinde. */
export function HelmScene() {
  return (
    <div className="sh-to-helm" aria-hidden="true">
      <Line viewBox="0 0 640 540" className="sh-to-helm-l">
        <path d="M210 410V196a150 150 0 0 1 300 0v214z" fill={TQ} stroke="none" />
        {/* direk, flama ve bayraklar */}
        <path d="M150 384V44" strokeWidth="7" />
        <path className="sh-to-pennant" d="M153 48c22-8 34 8 58 0v28c-24 8-36-8-58 0z" fill={CORAL} />
        <path d="M150 90C300 150 460 236 590 318M150 90C116 180 88 268 66 352" strokeWidth="2.4" />
        {[
          [222, 121, 21, '#fff'],
          [526, 279, 31, GOLD],
        ].map(([x, y, a, fill]) => (
          <path key={x} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 0h30l-15 26z" fill={fill as string} strokeWidth="2.6" />
        ))}
        {/* martı */}
        <path className="sh-to-gull" d="M520 78c10-14 24-14 30 0 8-14 22-14 32-2" strokeWidth="3.4" />
        <path className="sh-to-gull sh-to-gull--2" d="M584 130c6-9 15-9 19 0 5-9 14-9 21-1" />
      </Line>
      <DolphinMascot mood="loading" arch={false} className="sh-to-helm-dolphin" />
      <Line viewBox="0 0 640 540" className="sh-to-helm-l">
        <path d="M54 350c96 42 344 54 546-40-8 82-46 146-100 190H140C92 470 62 416 54 350Z" fill="#fff" />
        <path d="M58 374c100 42 338 52 536-34-3 14-7 27-12 40-186 72-416 62-514 26-5-10-8-21-10-32Z" fill={GOLD} />
        <path d="M54 350c96 42 344 54 546-40" strokeWidth="6" />
        {[214, 268, 322].map(x => (
          <circle key={x} cx={x} cy="452" r="13" fill={PALE} />
        ))}
        {/* can simidi */}
        <circle cx="430" cy="430" r="27" fill="#fff" />
        <circle cx="430" cy="430" r="19" stroke={CORAL} strokeWidth="13" strokeDasharray="17 12.84" strokeLinecap="butt" />
        <circle cx="430" cy="430" r="12" fill="#fff" />
        <circle cx="430" cy="430" r="26" />
      </Line>
    </div>
  )
}

/* ---- tekne tipleri: aynı su çizgisinde (y=196), direkler karttan taşar ---- */
const Water = () => <path d="M8 204q12-10 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0" stroke={TQ} strokeWidth="4" />

const BOATS: Record<string, ReactNode> = {
  gulet: (
    <>
      <path d="M78 160V26M142 162V50M78 34 14 150M142 56l54 82M78 34l64 22" strokeWidth="2.4" />
      <path d="M84 36c26 30 40 70 40 104H84z" fill="#fff" />
      <path d="M148 60c18 24 26 50 26 76h-26z" fill="#fff" />
      <path d="M78 26l22 6-22 7" fill={CORAL} strokeWidth="2.4" />
      <path d="M44 160v-14h64l8 14" fill="#fff" />
      <path d="M10 150c12 10 40 12 80 12 44 0 78-6 112-26-6 32-20 52-34 62H42c-18-8-28-26-32-48Z" fill="#E9B36B" />
      <path d="M13 164c50 16 124 14 182-10" stroke="#fff" strokeWidth="4" />
    </>
  ),
  yelkenli: (
    <>
      <path d="M100 166V14" strokeWidth="4" />
      <path d="M94 24C80 74 56 120 26 150h68z" fill="#fff" />
      <path d="M106 20c34 40 60 86 76 134-26-6-50-8-76-6z" fill={TQ} />
      <path d="M72 78h22M52 112h42" strokeWidth="2.4" />
      <path d="M66 168c4-10 12-14 24-14h30c10 0 18 6 22 14" fill="#fff" />
      <path d="M18 166h172c-6 16-18 28-32 32H44c-14-6-22-18-26-32Z" fill="#fff" />
      <path d="M24 180h158" stroke={TQ} strokeWidth="5" />
    </>
  ),
  katamaran: (
    <>
      <path d="M96 128V12" strokeWidth="4" />
      <path d="M90 20C78 60 60 92 34 114h56z" fill="#fff" />
      <path d="M102 18c26 30 46 62 58 98h-58z" fill={GOLD} />
      <path d="M40 160c4-20 16-32 34-32h52c18 0 32 14 38 32z" fill="#fff" />
      <path d="M58 158c3-12 9-18 20-18h44c12 0 20 8 24 18z" fill={PALE} />
      <path d="M96 140v18" strokeWidth="2.4" />
      <path d="M10 160h184c-4 10-8 16-14 20h-26l-8 18h-22l-6-18H84l-8 18H36l-8-18c-10-4-16-12-18-20Z" fill="#fff" />
      <path d="M32 188h48M126 188h24" stroke={TQ} strokeWidth="5" />
    </>
  ),
  motoryat: (
    <>
      <path d="M70 92V72M62 72h26" />
      <path d="M50 114c4-14 12-22 26-22h34c10 0 20 8 30 22z" fill="#fff" />
      <path d="M26 148c4-22 12-34 28-34h86c14 8 24 20 32 34z" fill="#fff" />
      <path d="M44 142c2-12 8-18 18-18h72c10 4 18 10 24 18z" fill={NAVY} />
      <path d="M84 124v18M114 124v18" stroke="#fff" strokeWidth="2.6" />
      <path d="M8 148h146c18 0 34-4 46-14-6 32-20 54-38 64H32C18 186 10 168 8 148Z" fill="#fff" />
      <path d="M12 164c60 6 124 4 178-6" stroke={TQ} strokeWidth="5" />
      <path d="M46 180h12M70 180h12M94 180h12" strokeWidth="4" />
    </>
  ),
  bot: (
    <>
      <path d="M44 148v-24M36 124h18" />
      <path d="M92 146l12-28h18l16 28z" fill={PALE} />
      <path d="M70 146v-18c0-5 14-5 14 0v18" fill="#fff" />
      <path d="M22 146h128c22 0 38-8 48-20 4 26-6 48-34 60H30c-14 0-22-8-22-20s6-20 14-20Z" fill={GOLD} />
      <path d="M12 166h140c18 0 32-6 44-18" />
      <path d="M50 146v39M94 146v39M136 146v39" strokeWidth="2.4" />
      <path d="M34 186c4 8 10 12 18 12h84c12 0 22-4 30-13" fill="#fff" />
    </>
  ),
  gezi: (
    <>
      <path d="M150 74V44M150 46l24 7-24 7" fill={CORAL} />
      <path d="M22 78h146l10 10H16z" fill={TQ} />
      <path d="M32 88v24M66 88v24M100 88v24M134 88v24M164 88v24" />
      <path d="M22 112h150v40H22z" fill="#fff" />
      {[32, 60, 88, 116, 144].map(x => (
        <rect key={x} x={x} y="121" width="18" height="16" rx="3" fill={PALE} strokeWidth="2.6" />
      ))}
      <path d="M8 152h146c20 0 34-4 46-12-6 28-18 48-34 58H30C18 188 10 170 8 152Z" fill="#fff" />
      <path d="M13 170h170" stroke={CORAL} strokeWidth="5" />
    </>
  ),
}

export function BoatArt({ name }: { name: keyof typeof BOATS & string }) {
  return (
    <Line viewBox="0 0 208 216" className="sh-to-boat-art">
      <g className="sh-to-bob">{BOATS[name]}</g>
      <Water />
    </Line>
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

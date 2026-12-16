/**
 * Ahoy Boats logosu — marka kitindeki logonun çizimi (eğik "ahoy!" pill'i ve "boat"), sitenin kendi
 * yazı tipi (--sh-sans, Manrope) ve laciverti (--sh-navy) ile; bkz. ahoy.css `.sh-logo-*`.
 *
 * Geometri kit dosyalarından ölçüldü: pill −4.9° eğik, 1244.6 × 442.5 birim, rengi #00B4D8; her harf
 * kit'teki harfin merkezine yerleştirilir. Kutular önceki logo dosyalarıyla aynı oranda (viewBox).
 * Boyut `font-size` ile ölçeklenir; `tone="light"` koyu zeminler içindir.
 * `compact`: telefonda (≤860px) yalnızca "ahoy!" pill'i. `stacked`: alt alta logo (yuvarlak alanlar için).
 */

const PILL = { w: 1244.6, h: 442.5, angle: -4.9, color: '#00B4D8' }
/** "ahoy!" harflerinin başlangıç noktaları (pill merkezine göre) ve taban çizgisi; Manrope 800, 349.4 birim. */
const AHOY = { x: '-472.16 -253.96 -31.49 181.15 369.36', y: 110.7, size: 349.4 }
/** "boat" Manrope 800, 350.7 birim; harf başlangıçları ve taban çizgisi her yerleşim için ayrı. */
const BOAT_SIZE = 350.7

function Pill({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${PILL.angle})`}>
      <rect x={-PILL.w / 2} y={-PILL.h / 2} width={PILL.w} height={PILL.h} rx={PILL.h / 2} fill={PILL.color} />
      <text className="sh-logo-ahoy" x={AHOY.x} y={AHOY.y} fontSize={AHOY.size}>
        ahoy!
      </text>
    </g>
  )
}

function Boat({ x, y }: { x: string; y: number }) {
  return (
    <text className="sh-logo-boat" x={x} y={y} fontSize={BOAT_SIZE}>
      boat
    </text>
  )
}

export function Logo({
  className = '',
  tone = 'brand',
  compact = false,
  stacked = false,
}: {
  className?: string
  tone?: 'brand' | 'light'
  compact?: boolean
  stacked?: boolean
}) {
  if (stacked) {
    return (
      <span className={`sh-logo sh-logo--stacked ${className}`}>
        <svg className="sh-logo-img" viewBox="0 0 1364 941" width={478} height={330} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Ahoy Boats">
          <Pill cx={682.2} cy={316.7} />
          <Boat x="271.5 499.06 733.28 951.16" y={872.7} />
        </svg>
      </span>
    )
  }
  return (
    <span className={`sh-logo sh-logo--${tone}${compact ? ' sh-logo--compact' : ''} ${className}`}>
      <svg className="sh-logo-img sh-logo-full" viewBox="0 0 2126.81 513" width={398} height={96} preserveAspectRatio="xMinYMid meet" role="img" aria-label="Ahoy Boats">
        <Pill cx={621.2} cy={255.8} />
        <Boat x="1310.5 1538.06 1772.28 1990.16" y={386.7} />
      </svg>
      {compact && (
        <svg className="sh-logo-img sh-logo-mark" viewBox="0 0 1361 630" width={259} height={120} preserveAspectRatio="xMinYMid meet" role="img" aria-label="Ahoy Boats">
          <Pill cx={680.2} cy={314.7} />
        </svg>
      )}
    </span>
  )
}

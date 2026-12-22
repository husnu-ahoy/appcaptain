/**
 * AhoyBoat maskotu: kaptan şapkalı yunus (2026-12-22). Çizgi sürümü: lacivert kontur, beyaz gövde,
 * arkada turkuaz yay. Kendi çizimimiz; 3D sürümü ve dosyaları docs/maskot-2026-12-22'de.
 * Haller (`mood`):
 * - wave: el sallar, megafonla "ahoy!" der (hediye kartı, davet)
 * - sad: başı önde, gözyaşı ve soru işareti (bulunamadı, boş sonuç, onaylanmayan talep)
 * - happy: iki yüzgeç havada, konfeti (talep gönderildi, onaylandı)
 * - loading: dümeni çevirir (yükleniyor)
 * - search: dürbünle bakar (aranıyor)
 * - help: mikrofonlu kulaklık takar, el sallar (Yardım Merkezi)
 * - coin: ₺ parası tutar, yanında para destesi (cashback)
 * - share: telefonunu tutar, kalpler ve bağlantı balonu uçuşur (tanıtım ortaklığı)
 * Hareketler hafiftir ve hareket azaltılmışsa durur. Süs görseldir (aria-hidden); boyut `className` ile verilir (kare kutu).
 */
import type { CSSProperties, ReactElement } from 'react'

export type DolphinMood = 'wave' | 'sad' | 'happy' | 'loading' | 'search' | 'help' | 'coin' | 'share'

const NAVY = '#0C2C45'
const TQ = '#00B4D8'
const GOLD = '#FFC83D'

const BODY =
  'M284 124C272 118 252 114 234 114C232 92 214 74 190 70C158 64 130 80 118 108C104 140 100 180 102 220C104 262 116 300 134 330C142 344 156 350 166 342C176 334 184 318 194 300C214 268 236 236 242 200C246 176 244 156 240 144C254 144 270 140 282 134C288 131 288 126 284 124Z'

/** Kuyruk, sırt yüzgeci, gövde ve göğüs çizgisi: her halde aynı. */
function Body() {
  return (
    <>
      <path d="M146 334c-14 12-34 20-60 22 12 16 40 20 62 8 6 18 30 30 56 30-6-20-22-38-42-50" fill="#fff" />
      <path d="M103 190c-22 4-40 16-54 36 22 2 40-4 56-16" fill="#fff" />
      <path d={BODY} fill="#fff" />
      <path d="M238 148C220 180 206 226 196 270C192 290 186 306 178 320" strokeWidth="2.6" />
    </>
  )
}

/** Çapa armalı kaptan şapkası. */
function Cap() {
  return (
    <>
      <path d="M138 92c-7-26 10-48 42-52 31-4 56 11 56 34 0 5-1 9-2 13" fill="#fff" />
      <path d="M130 96c36-12 76-16 106-12 16 2 26 6 26 12-14 4-32 4-48 2-28-2-56 0-84 6z" fill={NAVY} />
      <circle cx="186" cy="52" r="3.4" strokeWidth="2.4" />
      <path d="M186 56v13M179 64c3 5 11 5 14 0" strokeWidth="2.4" />
    </>
  )
}

/** Havaya kalkmış arka yüzgeç (el sallama ve sevinç). */
function RaisedFlipper({ lines = false }: { lines?: boolean }) {
  return (
    <g className="sh-dm-wave">
      <path d="M124 140C104 122 84 98 72 74c-5-10 3-19 13-13 19 12 37 34 53 58" fill="#fff" />
      {lines && <path d="M58 70c-6-6-8-14-4-20M67 57c-2-8 2-14 8-16" strokeWidth="2.6" />}
    </g>
  )
}

const HAPPY_EYE = <path d="M207 121c5-6 13-6 18 0" />
const OPEN_EYE = <circle cx="216" cy="121" r="4.6" fill={NAVY} stroke="none" />

/** Dört köşeli parıltı. */
function Sparkle({ x, y, r, fill = TQ, delay = 0 }: { x: number; y: number; r: number; fill?: string; delay?: number }) {
  const a = Math.round(r * 18) / 100
  const b = Math.round(r * 38) / 100
  const style: CSSProperties | undefined = delay ? { animationDelay: `${delay}s` } : undefined
  return (
    <path
      className="sh-dm-twinkle"
      style={style}
      d={`M${x} ${y - r}c${a} ${r - b} ${b} ${r - a} ${r} ${r}c${-(r - b)} ${a} ${-(r - a)} ${b} ${-r} ${r}c${-a} ${-(r - b)} ${-b} ${-(r - a)} ${-r} ${-r}c${r - b} ${-a} ${r - a} ${-b} ${r} ${-r}z`}
      fill={fill}
      strokeWidth="2.2"
    />
  )
}

/** Dümen: 8 kol, çift çember, turkuaz göbek. */
function Wheel() {
  const cx = 276
  const cy = 262
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    const c = Math.cos(a)
    const s = Math.sin(a)
    const p = (r: number) => `${(cx + c * r).toFixed(1)} ${(cy + s * r).toFixed(1)}`
    return (
      <g key={i}>
        <path d={`M${p(9)}L${p(44)}`} />
        <path d={`M${p(44)}L${p(56)}`} strokeWidth="8" />
      </g>
    )
  })
  return (
    <g className="sh-dm-wheel">
      {spokes}
      <circle cx={cx} cy={cy} r="38" strokeWidth="7" />
      <circle cx={cx} cy={cy} r="38" strokeWidth="2.4" stroke="#fff" />
      <circle cx={cx} cy={cy} r="10" fill={TQ} />
    </g>
  )
}

function Wave() {
  return (
    <>
      <RaisedFlipper lines />
      <Body />
      <path d="M281 135C266 141 249 144 233 141c-4-1-6-3-7-6" />
      {HAPPY_EYE}
      <Cap />
      {/* megafon ve tutan yüzgeç */}
      <path d="M228 226l88 36c14 18 10 42-12 54l-82-72z" fill={NAVY} />
      <path d="M302 288c5 7 6 16 3 23" stroke="#fff" strokeWidth="2.4" />
      <circle cx="224" cy="235" r="9" fill={NAVY} />
      <path d="M236 202c12 10 22 24 26 42-10 8-24 6-32-4" fill="#fff" />
      <path className="sh-dm-sound" d="M332 262c8 3 14 9 17 17M334 290c10 1 18 5 23 11M326 318c8 2 14 7 17 13" strokeWidth="2.6" />
    </>
  )
}

function Sad() {
  return (
    <>
      <g transform="rotate(8 170 300)">
        <Body />
        <path d="M281 137c-14 1-30 3-44 7-5 2-9 5-11 9" />
        <circle cx="217" cy="126" r="4.6" fill={NAVY} stroke="none" />
        <path d="M204 118c7 0 15-3 21-8" strokeWidth="2.8" />
        <Cap />
        {/* sarkık yüzgeç */}
        <path d="M238 192c9 15 12 34 8 52-2 9-13 10-17 2-6-14-6-32-1-48" fill="#fff" />
        <path className="sh-dm-tear" d="M213 137c-3 5-6 9-6 12a6 6 0 0 0 12 0c0-3-3-7-6-12z" fill={TQ} strokeWidth="2.2" />
      </g>
      <path d="M300 66c0-11 9-18 19-18s18 7 18 16c0 12-14 13-14 25" strokeWidth="3" />
      <circle cx="323" cy="104" r="3" fill={NAVY} stroke="none" />
    </>
  )
}

function Happy() {
  return (
    <>
      {/* konfeti */}
      <rect x="300" y="60" width="12" height="7" rx="2" transform="rotate(30 306 63)" fill={TQ} stroke="none" />
      <rect x="58" y="120" width="12" height="7" rx="2" transform="rotate(-25 64 123)" fill={NAVY} stroke="none" />
      <rect x="268" y="28" width="11" height="6" rx="2" transform="rotate(-40 273 31)" fill={NAVY} stroke="none" />
      <circle cx="340" cy="104" r="4.5" fill={TQ} stroke="none" />
      <circle cx="104" cy="40" r="4" fill={TQ} stroke="none" />
      <path d="M330 170c6-4 12-2 16 2s10 6 16 2M38 96c4-6 10-6 14-3s10 3 14-3" strokeWidth="2.6" />
      <Sparkle x={352} y={62} r={12} />
      <Sparkle x={58} y={184} r={9} fill="#fff" delay={0.8} />
      <Sparkle x={250} y={22} r={8} fill="#fff" delay={1.5} />
      <g className="sh-dm-hop">
        <RaisedFlipper />
        <Body />
        <path d="M282 133c-10 13-32 19-52 12-4-2-7-5-7-8" />
        <path d="M272 142c-8 4-18 5-26 3" strokeWidth="2.4" />
        {HAPPY_EYE}
        <Cap />
        <path d="M243 194c22-8 44-26 58-50 5-9 17-6 15 4-6 28-34 52-71 64" fill="#fff" />
      </g>
    </>
  )
}

function Loading() {
  return (
    <>
      <Body />
      <path d="M281 136c-14 5-30 7-46 4" />
      {OPEN_EYE}
      <Cap />
      <Wheel />
      <path d="M238 196c12 8 20 20 24 34-8 8-22 7-30-2" fill="#fff" />
    </>
  )
}

function Search() {
  return (
    <g className="sh-dm-look">
      <Body />
      <path d="M281 137c-14 4-28 6-42 4" />
      <Cap />
      {/* tek gözlü dürbün */}
      <g transform="translate(208 122) rotate(-9)">
        <rect x="0" y="-7" width="20" height="14" rx="3" fill={NAVY} />
        <rect x="18" y="-9" width="40" height="18" rx="3" fill="#fff" />
        <rect x="56" y="-12" width="54" height="24" rx="3" fill="#fff" />
        <path d="M28 -9v18M84 -12v24" strokeWidth="2.4" />
        <rect x="108" y="-15" width="12" height="30" rx="4" fill={TQ} />
        <path className="sh-dm-glint" d="M134 -22l12 -8M137 0h15M134 22l12 8" strokeWidth="2.6" />
      </g>
      <path d="M242 186c6-18 14-40 24-62 9-4 18 2 15 11-6 22-18 42-36 58" fill="#fff" />
    </g>
  )
}

/** Destek ekibi: şapkanın üstünden geçen kulaklık, ağza uzanan mikrofon ve konuşma balonu. */
function Help() {
  return (
    <>
      <RaisedFlipper lines />
      <Body />
      <path d="M281 135C266 141 249 144 233 141c-4-1-6-3-7-6" />
      {HAPPY_EYE}
      <Cap />
      {/* bant */}
      <path d="M162 122C150 84 152 50 176 34" strokeWidth="11" />
      <path d="M162 122C150 84 152 50 176 34" stroke="#fff" strokeWidth="4.6" />
      {/* mikrofon kolu */}
      <path d="M168 142c10 26 42 36 78 27" strokeWidth="4.4" />
      <rect x="240" y="158" width="28" height="16" rx="8" transform="rotate(-14 254 166)" fill={TQ} />
      {/* kulaklık */}
      <rect x="147" y="106" width="34" height="44" rx="15" fill={NAVY} />
      <rect x="155" y="115" width="18" height="26" rx="9" fill={TQ} strokeWidth="2.2" />
      <path d="M238 194c12 14 18 32 16 50-2 9-13 11-18 3-7-13-8-31-4-47" fill="#fff" />
      {/* konuşma balonu */}
      <path d="M312 52h44a20 20 0 0 1 20 20v20a20 20 0 0 1-20 20h-32l-18 16 2-17a20 20 0 0 1-16-19V72a20 20 0 0 1 20-20z" fill="#fff" />
      {[316, 334, 352].map((x, i) => (
        <circle key={x} className="sh-dm-twinkle" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy="82" r="4.6" fill={NAVY} stroke="none" />
      ))}
    </>
  )
}

/** Yüzgeciyle büyük bir ₺ parası tutar; yanında küçük bir para destesi. */
function Coin() {
  return (
    <>
      <RaisedFlipper lines />
      <Body />
      <path d="M281 135C266 141 249 144 233 141c-4-1-6-3-7-6" />
      {HAPPY_EYE}
      <Cap />
      {/* para destesi */}
      {[372, 356, 340].map(y => (
        <path key={y} d={`M250 ${y}v12c0 7 19 13 42 13s42-6 42-13v-12`} fill={GOLD} />
      ))}
      <ellipse cx="292" cy="340" rx="42" ry="12.5" fill={GOLD} />
      <ellipse cx="292" cy="340" rx="27" ry="6.6" strokeWidth="2.2" />
      {/* büyük para */}
      <circle cx="300" cy="246" r="62" fill={GOLD} />
      <circle cx="300" cy="246" r="49" strokeWidth="2.4" />
      <path d="M297 217v58c20 0 34-12 35-30M281 246l34-14M281 261l34-14" strokeWidth="7" />
      {/* tutan yüzgeç */}
      <path d="M232 206c16 10 28 24 34 42 3 11-8 17-17 10-15-12-23-28-26-44" fill="#fff" />
      <Sparkle x={362} y={176} r={12} />
      <Sparkle x={338} y={152} r={7} fill="#fff" delay={0.9} />
    </>
  )
}

/** Telefonda bir tekne paylaşımı; kalpler ve zincir simgeli balon. */
function Share() {
  return (
    <>
      <RaisedFlipper lines />
      <Body />
      <path d="M281 135C266 141 249 144 233 141c-4-1-6-3-7-6" />
      {HAPPY_EYE}
      <Cap />
      {/* telefon */}
      <g transform="rotate(9 300 262)">
        <rect x="256" y="186" width="88" height="152" rx="17" fill={NAVY} />
        <rect x="264" y="194" width="72" height="136" rx="10" fill="#fff" strokeWidth="2.4" />
        <path d="M264 204a10 10 0 0 1 10-10h52a10 10 0 0 1 10 10v66h-72z" fill={TQ} strokeWidth="2.4" />
        <path d="M301 212v36M301 214l20 30h-20zM297 220l-14 24h14z" fill="#fff" strokeWidth="2.2" />
        <path d="M278 251h45c-3 8-8 11-14 11h-19c-6 0-10-4-12-11z" fill="#fff" strokeWidth="2.2" />
        <path d="M283 286c-4-5-12-2-11 4 1 5 7 8 11 11 4-3 10-6 11-11 1-6-7-9-11-4z" fill="#FF7A5C" strokeWidth="2.2" />
        <path d="M303 289h24M303 299h15M273 315h54" strokeWidth="2.6" />
      </g>
      {/* tutan yüzgeç */}
      <path d="M232 206c14 10 25 24 30 42 3 11-8 17-17 10-13-12-19-28-22-44" fill="#fff" />
      {/* bağlantı balonu */}
      <path d="M314 62h46a19 19 0 0 1 19 19v18a19 19 0 0 1-19 19h-26l-17 15 1-16a19 19 0 0 1-23-18V81a19 19 0 0 1 19-19z" fill="#fff" />
      <path d="M334 97l8-8M332 84l5-5c8-8 20 3 12 11l-3 3M344 95l-5 5c-8 8-20-3-12-11l3-3" strokeWidth="3" />
      {/* kalpler */}
      <path className="sh-dm-twinkle" d="M372 164c-5-6-14-2-13 5 1 6 8 9 13 13 5-4 12-7 13-13 1-7-8-11-13-5z" fill="#FF7A5C" strokeWidth="2.4" />
      <path className="sh-dm-twinkle" style={{ animationDelay: '0.9s' }} d="M268 60c-3-4-10-2-9 4 1 4 5 6 9 9 4-3 8-5 9-9 1-6-6-8-9-4z" fill="#FF7A5C" strokeWidth="2.2" />
      <Sparkle x={250} y={20} r={8} fill="#fff" delay={1.5} />
    </>
  )
}

const MOODS: Record<DolphinMood, () => ReactElement> = { wave: Wave, sad: Sad, happy: Happy, loading: Loading, search: Search, help: Help, coin: Coin, share: Share }

export default function DolphinMascot({ className, mood = 'wave', arch = true }: { className?: string; mood?: DolphinMood; arch?: boolean }) {
  const Mood = MOODS[mood]
  return (
    <svg
      className={`sh-dm sh-dm--${mood}${className ? ` ${className}` : ''}`}
      viewBox="0 0 400 400"
      fill="none"
      stroke={NAVY}
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {arch && <path d="M24 250V178a108 108 0 0 1 216 0v72z" fill={TQ} stroke="none" />}
      <Mood />
    </svg>
  )
}

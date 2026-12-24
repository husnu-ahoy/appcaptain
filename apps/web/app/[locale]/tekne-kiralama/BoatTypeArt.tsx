/**
 * Tekne tipi filtresinin çizimleri: ince çizgili, ayrıntılı tekne siluetleri (96×72, renk currentColor).
 * Katalogdaki tipler (onboarding-extra-config.json: gulet, sailboat, catamaran, motoryacht, rib) ve
 * eski kayıtlardaki eş anahtarlar en yakın çizime gider.
 */
import type { ReactNode } from 'react'

function Art({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 96 72" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

function Gulet() {
  return (
    <Art>
      <path d="M8 49 L2 46" />
      <path d="M8 49 H86 L82 56 Q78 60 68 60 H24 Q14 59 8 49 Z" />
      <path d="M10 46 H84" />
      <path d="M14 46 V49 M24 46 V49 M34 46 V49 M58 46 V49 M68 46 V49 M78 46 V49" />
      <path d="M46 46 V42 H70 V46" />
      <circle cx="30" cy="54" r="1.1" />
      <circle cx="40" cy="54" r="1.1" />
      <circle cx="50" cy="54" r="1.1" />
      <circle cx="60" cy="54" r="1.1" />
      <path d="M38 6 V49" />
      <path d="M62 16 V42" />
      <path d="M39 8 L56 42 H39 Z" />
      <path d="M39 17 H43.5 M39 25 H47.5 M39 33 H51.5" />
      <path d="M37 9 L4 45 H37 Z" />
      <path d="M37 21 H26 M37 33 H15" />
      <path d="M63 18 L76 41 H63 Z" />
      <path d="M63 26 H67.5 M63 33 H71.5" />
    </Art>
  )
}

function Sailboat() {
  return (
    <Art>
      <path d="M47 6 V54" />
      <path d="M48 8 Q62 28 66 50 H48 Z" />
      <path d="M46 12 L28 50 H46 Z" />
      <path d="M48 50 H70" />
      <path d="M22 55 H78 Q75 61 67 63 H31 Q25 61 22 55 Z" />
      <path d="M38 55 V52 H56 V55" />
    </Art>
  )
}

function Catamaran() {
  return (
    <Art>
      <path d="M48 6 V40" />
      <path d="M49 8 Q61 24 63 40 H49 Z" />
      <path d="M47 13 L36 39 H47 Z" />
      <path d="M32 44 V40 H64 V44" />
      <path d="M18 44 H78 L76 48 H20 Z" />
      <path d="M21 48 Q21.5 58 28.5 63 Q35.5 58 36 48" />
      <path d="M60 48 Q60.5 58 67.5 63 Q74.5 58 75 48" />
      <path d="M36 50 H60" />
      <path d="M42 48 V50 M54 48 V50" />
    </Art>
  )
}

function Motoryacht() {
  return (
    <Art>
      <path d="M6 49 H88 Q86 55 77 60 H18 Q10 57 6 49 Z" />
      <path d="M12 54 H82" />
      <path d="M20 49 V40 H60 L72 49" />
      <path d="M26 43 H38 V46 H26 Z M42 43 H56 V46 H42 Z" />
      <path d="M28 40 V34 H54 L58 40" />
      <path d="M30 34 V31 H52 V34" />
      <path d="M40 31 V24 M37 24 H43" />
      <path d="M72 49 L84 46" />
    </Art>
  )
}

/** Dıştan takma motor (kıç aynasına bağlı); y: kapağın üst kenarı. */
function Outboard({ y }: { y: number }) {
  return (
    <>
      <path d={`M8 ${y + 4} Q8 ${y} 12 ${y} H16 Q18 ${y} 18 ${y + 3} V${y + 9} Q18 ${y + 11} 16 ${y + 11} H10 Q8 ${y + 11} 8 ${y + 9} Z`} />
      <path d={`M11 ${y + 11} H16 L15 ${y + 17} H12 Z`} />
      <path d={`M16 ${y + 14} H21`} />
      <path d={`M12.5 ${y + 17} V60 M14.5 ${y + 17} V59`} />
      <path d="M11 60 H17 L16 63 H11.5 Z" />
      <path d="M17 60.5 L19.5 59 M17 62 L19.5 63.5" />
    </>
  )
}

function Speedboat() {
  return (
    <Art>
      <path d="M20 48 H80 Q87 47 91 44 L85 54 Q80 59 70 59 H24 Q20 58 20 54 Z" />
      <path d="M24 53 H83" />
      <path d="M48 48 L55 39 H62 Q64 39 64 41 L65 48" />
      <path d="M56 39 L57 48" />
      <path d="M30 48 V44 Q30 43 31 43 H39 Q40 43 40 44 V48" />
      <Outboard y={35} />
    </Art>
  )
}

function Rib() {
  return (
    <Art>
      <path d="M26 43 H80 Q90 43 90 50.5 Q90 58 80 58 H26 Q20 58 20 50.5 Q20 43 26 43 Z" />
      <path d="M28 47 H80 Q84.5 47 85.5 50.5" />
      <path d="M36 43 V47 M50 43 V47 M64 43 V47 M76 43 V47" />
      <path d="M28 58 L32 62 H74 L80 58" />
      <path d="M42 43 V39 H54 V43" />
      <Outboard y={32} />
    </Art>
  )
}

export const BOAT_TYPE_ART: Record<string, () => ReactNode> = {
  gulet: Gulet,
  sailboat: Sailboat,
  sailing_yacht: Sailboat,
  catamaran: Catamaran,
  motoryacht: Motoryacht,
  motor_yacht: Motoryacht,
  luxury_yacht: Motoryacht,
  trawler: Motoryacht,
  fishing_boat: Motoryacht,
  speedboat: Speedboat,
  speed_boat: Speedboat,
  motorboat: Speedboat,
  rib: Rib,
}
export const DEFAULT_BOAT_ART = Motoryacht

/**
 * Tekne tipi filtresindeki renkli görseller: tekne sahipleri sayfasındaki 3B çizimlerin küçük,
 * boşluğu kırpılmış kopyaları (public/pages/ortaklar/tekneler/kucuk, 240×192, tekne alta yaslı).
 */
export const BOAT_TYPE_PHOTO: Record<string, string> = {
  gulet: 'gulet',
  sailboat: 'yelkenli',
  sailing_yacht: 'yelkenli',
  catamaran: 'katamaran',
  motoryacht: 'motoryat',
  motor_yacht: 'motoryat',
  luxury_yacht: 'motoryat',
  trawler: 'motoryat',
  tour_boat: 'gezi',
  fishing_boat: 'gezi',
  speedboat: 'bot',
  speed_boat: 'bot',
  motorboat: 'bot',
  rib: 'bot',
}
export const DEFAULT_BOAT_PHOTO = 'motoryat'

/** Filtrede her zaman görünen tipler (katalog), örnek tasarımdaki sırayla. */
export const CORE_BOAT_TYPES = ['gulet', 'sailboat', 'catamaran', 'motoryacht', 'rib'] as const

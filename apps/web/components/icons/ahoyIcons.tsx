/**
 * Ahoy ikon seti (2026-12-21, sahibin gönderdiği referans tarzında): ince, tek renkli çizgi piktogramlar.
 * 24 px ızgara, 1.25 çizgi, yuvarlak uçlar, renk currentColor. Renk yalnız önemli yerlerde: `tone="blob"`
 * verilirse ikonun sol altında yumuşak açık mavi bir leke belirir ("beğeni", "cashback" gibi vurgular için).
 * Hepsi bu dosyada elle çizildi. Eski çağrılardaki strokeWidth yok sayılır, boyut `size` ile verilir.
 */

import type { ComponentType, ReactNode } from 'react'

export interface AhoyIconProps {
  size?: number
  /** Uyumluluk için kabul edilir, kullanılmaz: set tek çizgi kalınlığıyla çizildi. */
  strokeWidth?: number
  className?: string
  /** "blob": sol altta açık mavi leke (önemli bilgiler için). Varsayılan düz. */
  tone?: 'plain' | 'blob'
}
export type AhoyIcon = ComponentType<AhoyIconProps>

const STROKE = 1.25
const BLOB = '#CDE6F5'
/** Dolu küçük şekiller (nokta, ibre ucu) gövde renginde. */
const F = { fill: 'currentColor', stroke: 'none' } as const

function icon(name: string, body: ReactNode): AhoyIcon {
  const C = ({ size = 24, className, tone = 'plain' }: AhoyIconProps) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `ah-ico ${className}` : 'ah-ico'}
      aria-hidden="true"
      focusable="false"
    >
      {tone === 'blob' && <circle cx="8.5" cy="16.5" r="7.5" fill={BLOB} stroke="none" />}
      {body}
    </svg>
  )
  C.displayName = `AhoyIcon(${name})`
  return C
}

/* ---- ortak parçalar ---- */
const calendar = (
  <>
    <rect x="4" y="5" width="16" height="15" rx="1.5" />
    <path d="M4 9.5h16M8 3.5v3M16 3.5v3" />
  </>
)
const doc = (
  <>
    <path d="M6.5 3.5h7l4 4v13h-11z" />
    <path d="M13.5 3.5v4h4" />
  </>
)
const wave = 'M3 20c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1'
const steam = (xs: number[], y = 7) => xs.map(x => <path key={x} d={`M${x} ${y}c-.7-.9-.7-1.8 0-2.7`} />)
const check = (x: number, y: number) => <path d={`M${x} ${y}l2.1 2.1 4.1-4.2`} />
const flag = (
  <>
    <path d="M5.5 21V3.5" />
    <path d="M5.5 4.5h12.5l-2.8 4 2.8 4H5.5" />
  </>
)

/* =========================================================================
   Kişiler ve mürettebat
   ========================================================================= */
export const Guests = icon(
  'Guests',
  <>
    <circle cx="9.5" cy="8" r="3" />
    <path d="M3.5 20c0-3.6 2.7-6 6-6s6 2.4 6 6" />
    <path d="M15 5.3a3 3 0 0 1 0 5.4M17.5 14.3c1.8.8 3 2.7 3 5.7" />
  </>,
)

/** Kaptan şapkası: "Mürettebatlı" rozeti ve mürettebat satırları. */
/** Kaptan şapkası: "Mürettebatlı" rozeti ve mürettebat satırları. */
/** Kaptan şapkası: "Mürettebatlı" rozeti ve mürettebat satırları. */
/** Kaptan şapkası: "Mürettebatlı" rozeti ve mürettebat satırları. */
/** Kaptan şapkası: "Mürettebatlı" rozeti ve mürettebat satırları. */
/** Kaptan şapkası: "Mürettebatlı" rozeti ve mürettebat satırları. */
export const CaptainHat = icon(
  'CaptainHat',
  <>
    <path d="M2.5 11.5C3 8 6 5.5 12 5.5s9 2.5 9.5 6" />
    <path d="M2.5 11.5c6.3 1.8 12.7 1.8 19 0" />
    <path d="M5 12.8v2c4.7 1.5 9.3 1.5 14 0v-2" />
    <path d="M7 15.8c1.4 1.7 3 2.6 5 2.6s3.6-.9 5-2.6" />
    <circle cx="12" cy="7.4" r=".7" />
    <path d="M12 8.1v2.6M10.9 9.2h2.2M10.7 10.2c.6.8 2 .8 2.6 0" />
  </>,
)
export const Crew = CaptainHat
/** Meslek: kaptanın tanıtım cevapları. */
export const Briefcase = icon(
  'Briefcase',
  <>
    <rect x="3.5" y="7.5" width="17" height="12" rx="1.8" />
    <path d="M9 7.5V5.6c0-.6.5-1.1 1.1-1.1h3.8c.6 0 1.1.5 1.1 1.1v1.9M3.5 12c5.6 2 11.4 2 17 0M12 12.6v1.8" />
  </>,
)
/** Doğum yılları: balon. */
export const Balloon = icon(
  'Balloon',
  <>
    <path d="M12 3c-3.4 0-5.8 2.6-5.8 6 0 3.7 3 7 5.8 7s5.8-3.3 5.8-7c0-3.4-2.4-6-5.8-6z" />
    <path d="M12 16l-1.2 1.8h2.4zM12 17.8c0 1.4-1.4 1.4-1.4 2.9M9 8.6c.1-1.4 1-2.4 2.3-2.7" />
  </>,
)

export const CrewIncluded = icon(
  'CrewIncluded',
  <>
    <circle cx="10" cy="8" r="3" />
    <path d="M4 20c0-3.6 2.7-6 6-6 1.2 0 2.3.3 3.2.9" />
    {check(14.3, 16.3)}
  </>,
)

/* =========================================================================
   Kabinler, yataklar, banyo
   ========================================================================= */
export const CabinDoor = icon(
  'CabinDoor',
  <>
    <path d="M7 20.5v-16a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16" />
    <path d="M4 20.5h16" />
    <circle cx="14.3" cy="12.3" r=".7" {...F} />
  </>,
)

export const BedDouble = icon(
  'BedDouble',
  <>
    <rect x="4" y="3.5" width="16" height="17" rx="1.5" />
    <path d="M4 11h16M4 17h16" />
    <path d="M6.5 8.5v-2h4v2M13.5 8.5v-2h4v2" />
  </>,
)

export const BedSingle = icon(
  'BedSingle',
  <>
    <rect x="7" y="3.5" width="10" height="17" rx="1.5" />
    <path d="M7 11h10M7 17h10" />
    <path d="M9.5 8.5v-2h5v2" />
  </>,
)

/** Yandan yatak. */
/** Yandan yatak. */
export const Bed = icon(
  'Bed',
  <>
    <path d="M3 20V9.5M3 16.5h18V20" />
    <path d="M21 16.5v-3a2 2 0 0 0-2-2h-9v5" />
    <circle cx="6.3" cy="13.5" r="1.7" />
  </>,
)

export const Sleeps = icon(
  'Sleeps',
  <>
    <path d="M3 20v-9.5M3 16.5h18V20" />
    <path d="M21 16.5v-3a2 2 0 0 0-2-2h-9v5" />
    <circle cx="6.3" cy="13.5" r="1.7" />
    <path d="M14 3.5h4.5L14 8.5h4.5" />
  </>,
)

export const BunkBed = icon(
  'BunkBed',
  <>
    <path d="M4.5 3v18M19.5 3v18M4.5 10h15M4.5 17.5h15" />
    <path d="M7 7.5v-2h3.5v2M7 15v-2h3.5v2" />
  </>,
)

export const Sofa = icon(
  'Sofa',
  <>
    <path d="M5.5 11V8.5a2.5 2.5 0 0 1 2.5-2.5h8a2.5 2.5 0 0 1 2.5 2.5V11" />
    <path d="M3.5 12.5a1.5 1.5 0 0 1 3 0V14h11v-1.5a1.5 1.5 0 0 1 3 0V18h-17z" />
    <path d="M5.5 18v1.5M18.5 18v1.5" />
  </>,
)

export const Toilet = icon(
  'Toilet',
  <>
    <path d="M6.5 3.5h4a1 1 0 0 1 1 1V10h-6V4.5a1 1 0 0 1 1-1z" />
    <path d="M5.5 10h13c0 3-2.5 5.5-5.5 5.5h-.5l1 5H9l.5-5.3C7.2 14.6 5.5 12.5 5.5 10z" />
    <path d="M7.8 6.5h1.4" />
  </>,
)

export const ToiletElectric = icon(
  'ToiletElectric',
  <>
    <path d="M6.5 3.5h4a1 1 0 0 1 1 1V10h-6V4.5a1 1 0 0 1 1-1z" />
    <path d="M5.5 10h13c0 3-2.5 5.5-5.5 5.5h-.5l1 5H9l.5-5.3C7.2 14.6 5.5 12.5 5.5 10z" />
    <path d="M17.6 2.5 15.8 5.4h2.4l-1.8 2.9" />
  </>,
)

export const Bath = icon(
  'Bath',
  <>
    <path d="M3 12.5h18V15a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" />
    <path d="M6.5 19l-1 1.5M17.5 19l1 1.5" />
    <path d="M6 12.5V6a2 2 0 0 1 3.7-1" />
  </>,
)

export const Shower = icon(
  'Shower',
  <>
    <path d="M5.5 20.5V6.5a3 3 0 0 1 3-3h1.5a3 3 0 0 1 3 3V7" />
    <path d="M9.5 10.5h7.5a3.75 3.75 0 0 0-7.5 0z" />
    <path d="M11 13.5v.5M13.3 13.5v.5M15.6 13.5v.5M12.1 16.5v.5M14.4 16.5v.5" />
  </>,
)

/* =========================================================================
   Tekne ve teknik özellikler
   ========================================================================= */
export const BoatLength = icon(
  'BoatLength',
  <>
    <path d="M3.5 14.5h17l-2.5 4.5h-12z" />
    <path d="M4 9.5h16M6.5 7.5 4 9.5l2.5 2M17.5 7.5l2.5 2-2.5 2" />
  </>,
)

export const Beam = icon(
  'Beam',
  <>
    <path d="M12 3c3.3 2.3 5 6 5 10.5V21H7v-7.5C7 9 8.7 5.3 12 3z" />
    <path d="M3 14.5h2.5M4.3 13 3 14.5 4.3 16M21 14.5h-2.5M19.7 13l1.3 1.5-1.3 1.5" />
  </>,
)

export const Draft = icon(
  'Draft',
  <>
    <path d="M4.5 7h15l-1.4 7.3a3 3 0 0 1-3 2.4H8.9a3 3 0 0 1-3-2.4z" />
    <path d="M2.5 10h2M19.5 10h2" />
    <path d="M12 9.5v4.5M10.8 10.7 12 9.5l1.2 1.2M10.8 12.8 12 14l1.2-1.2" />
  </>,
)

/** Tekne malzemesi: tarama çizgileri. */
export const Hull = icon('Hull', <path d="M4 14 14 4M4 20 20 4M10 20 20 10M16 20l4-4" />)

export const Engine = icon(
  'Engine',
  <>
    <path d="M6 10h9l2.5 2.5V18H8l-2-2z" />
    <path d="M9 10V7.5h3V10M7.5 7.5h6" />
    <path d="M17.5 13h2.5v3.5h-2.5M3.5 12v5M3.5 14.5H6" />
  </>,
)

export const EnginePower = icon(
  'EnginePower',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M13 6.5 9.2 12.5h3.4l-1 5 3.9-6.3H12z" />
  </>,
)

export const InstantBolt = icon('InstantBolt', <path d="M13 2.5 4.5 13.5h7l-1 8 8.5-11h-7z" />)

export const CalendarCheck = icon(
  'CalendarCheck',
  <>
    {calendar}
    {check(8.8, 14.6)}
  </>,
)

export const CalendarRefit = icon(
  'CalendarRefit',
  <>
    {calendar}
    <path d="M14.8 16.2a3 3 0 1 1-.5-3.4M14.6 11.2v2h-2" />
  </>,
)

export const CalendarDays = icon(
  'CalendarDays',
  <>
    {calendar}
    <circle cx="8.5" cy="13.5" r=".7" {...F} />
    <circle cx="12" cy="13.5" r=".7" {...F} />
    <circle cx="15.5" cy="13.5" r=".7" {...F} />
    <circle cx="8.5" cy="17" r=".7" {...F} />
    <circle cx="12" cy="17" r=".7" {...F} />
  </>,
)

export const CalendarX = icon(
  'CalendarX',
  <>
    {calendar}
    <path d="M9.8 12.8l4.4 4.4M14.2 12.8l-4.4 4.4" />
  </>,
)

export const Snowflake = icon(
  'Snowflake',
  <>
    <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
    <path d="M9.8 4.8 12 7l2.2-2.2M9.8 19.2 12 17l2.2 2.2M4.4 11l3-.8.8-3M19.6 11l-3-.8-.8-3M4.4 13l3 .8.8 3M19.6 13l-3 .8-.8 3" />
  </>,
)

/** Yakıt bidonu. */
export const FuelCan = icon(
  'FuelCan',
  <>
    <path d="M6.5 7.5h8a2 2 0 0 1 2 2V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V9.5a2 2 0 0 1 2-2z" />
    <path d="M8 7.5V5.8a.8.8 0 0 1 .8-.8h2.4a.8.8 0 0 1 .8.8v1.7" />
    <path d="M14.5 7.5c2.4.2 3.9 1.5 4.5 3.9M19 11.4V14" />
    <path d="M7.5 11.5h5.5v6H7.5zM7.5 11.5l5.5 6M13 11.5l-5.5 6" />
  </>,
)

export const FuelPump = icon(
  'FuelPump',
  <>
    <path d="M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 14 5v15.5M3.5 20.5h12" />
    <path d="M14 10h1.5a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 0 3 0V8l-2.5-2.5" />
    <rect x="7.3" y="6.3" width="4.4" height="3.5" rx=".6" />
  </>,
)

/** Yakıt kapasitesi: E–F göstergesi. */
export const FuelTank = icon(
  'FuelTank',
  <>
    <path d="M4 16a8 8 0 0 1 16 0" />
    <path d="M12 16 16.5 9.5" />
    <circle cx="12" cy="16" r="1.1" {...F} />
    <path d="M3.5 19.5h2M18.5 19.5h2" />
    <path d="M4.2 20.6V18.4M4.2 18.4h1.2M4.2 19.5h.9M19 20.6v-2.2M19 18.4h1.3M19 19.5h1" />
  </>,
)

export const Speed = icon(
  'Speed',
  <>
    <path d="M4 17.5a8.5 8.5 0 1 1 16 0" />
    <path d="M12 7v1.2M7.3 9l.8.8M16.7 9l-.8.8M5 13.5h1.2M17.8 13.5H19" />
    <path d="M12 16.5 15.5 11" />
    <circle cx="12" cy="16.5" r="1.1" {...F} />
  </>,
)

export const WaterTank = icon(
  'WaterTank',
  <>
    <path d="M12 3.5c3.5 4.3 5.3 7.5 5.3 10a5.3 5.3 0 0 1-10.6 0c0-2.5 1.8-5.7 5.3-10z" />
    <path d="M9 14.5c.3 1.3 1.1 2.1 2.3 2.4" />
  </>,
)

export const WasteTank = icon(
  'WasteTank',
  <>
    <rect x="6" y="5.5" width="12" height="15" rx="2.5" />
    <path d="M9.5 5.5V3.5h5v2" />
    <path d="M6 13h12v5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 18z" fill="currentColor" stroke="none" opacity=".9" />
  </>,
)

export const Sailboat = icon(
  'Sailboat',
  <>
    <path d="M12 3v13.5" />
    <path d="M12 3.5c-3.5 3-5.5 6.5-6.2 10.5H12z" />
    <path d="M13.5 6.5c2.2 2.3 3.6 5 4.2 7.5h-4.2z" />
    <path d="M3.5 17h17l-2.2 3.5H5.7z" />
  </>,
)

export const Gulet = icon(
  'Gulet',
  <>
    <path d="M2.5 16.5h19l-2.3 3.5H4.8z" />
    <path d="M8 16.5V4M15.5 16.5V6" />
    <path d="M8.8 6.5 13.2 15H8.8zM16.3 8.2 19.5 15h-3.2z" />
    <path d="M2.8 16.5 7.2 11.5" />
  </>,
)

export const Catamaran = icon(
  'Catamaran',
  <>
    <path d="M12 3.5V15M4 15h16" />
    <path d="M12 4.5c3.4 2.4 5 5.7 5 10H12z" />
    <path d="M3 16.5h6V18a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 3 18zM15 16.5h6V18a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 15 18z" />
  </>,
)

export const Yacht = icon(
  'Yacht',
  <>
    <path d="M2.5 15h19l-2.8 5H5.6z" />
    <path d="M5.5 15v-3.5h9.5l3 3.5M8.5 11.5V8.5h5l1.5 3" />
    <path d="M8 13.3h2M11.5 13.3h2" />
  </>,
)

export const Speedboat = icon(
  'Speedboat',
  <>
    <path d="M2.5 15.5c3.5-1 9.5-1.6 19-1.6l-2.6 4.6H5.2z" />
    <path d="M11.5 13.9l1.4-3.4h4.4l1.1 3.3" />
    <path d="M2.5 19.6c1.3 0 1.3-.9 2.6-.9s1.3.9 2.6.9" />
  </>,
)

export const Rib = icon(
  'Rib',
  <>
    <path d="M3 12.5h13c3 0 5.5 1.5 6.5 3.5-1 1.8-3.5 3-6.5 3H3z" />
    <path d="M4.5 16h13" />
    <rect x="5" y="7.5" width="3.5" height="5" rx="1" />
    <path d="M6.75 7.5V6" />
  </>,
)

/** Rozet (marka, "süper tekne sahibi"). */
export const Medal = icon(
  'Medal',
  <>
    <path d="M12 3.2l1.6 1.3 2-.3.8 1.9 1.9.8-.3 2 1.3 1.6-1.3 1.6.3 2-1.9.8-.8 1.9-2-.3-1.6 1.3-1.6-1.3-2 .3-.8-1.9-1.9-.8.3-2L4.7 10.5 6 8.9l-.3-2 1.9-.8.8-1.9 2 .3z" />
    <path d="M12 7.3l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" />
    <path d="M8.5 17.5 7 21l2.3-.8 1.3 1.8 1.6-3.5M15.5 17.5 17 21l-2.3-.8-1.3 1.8-1.6-3.5" />
  </>,
)

/** Etiket (model). */
export const Tag = icon(
  'Tag',
  <>
    <path d="M3.5 12.5v-8a1 1 0 0 1 1-1h8l8 8-9 9z" />
    <circle cx="7.8" cy="7.8" r="1" {...F} />
  </>,
)

export const ShipWheel = icon(
  'ShipWheel',
  <>
    <circle cx="12" cy="12" r="6.5" />
    <circle cx="12" cy="12" r="2.2" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    <path d="M12 9.8V5.5M12 14.2v4.3M9.8 12H5.5M14.2 12h4.3" />
  </>,
)

export const Anchor = icon(
  'Anchor',
  <>
    <circle cx="12" cy="5.5" r="2.3" />
    <path d="M12 7.8v12.7M9 11.5h6" />
    <path d="M5 13.5c0 4 3.2 7 7 7s7-3 7-7M3.5 15 5 13.5 6.5 15M20.5 15 19 13.5 17.5 15" />
  </>,
)

export const Flag = icon('Flag', flag)

/* =========================================================================
   Güven, rezervasyon, ödeme
   ========================================================================= */
export const ShieldCheck = icon(
  'ShieldCheck',
  <>
    <path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6z" />
    {check(8.8, 12)}
  </>,
)

export const FileCheck = icon(
  'FileCheck',
  <>
    {doc}
    {check(8.7, 14.3)}
  </>,
)

export const FileText = icon(
  'FileText',
  <>
    {doc}
    <path d="M9 12.5h6M9 16h4" />
  </>,
)

export const CircleCheck = icon(
  'CircleCheck',
  <>
    <circle cx="12" cy="12" r="8.5" />
    {check(8.5, 12)}
  </>,
)

export const Hourglass = icon(
  'Hourglass',
  <>
    <path d="M6.5 3h11M6.5 21h11" />
    <path d="M8 3v3.5c0 2 4 3.5 4 5.5s-4 3.5-4 5.5V21M16 3v3.5c0 2-4 3.5-4 5.5s4 3.5 4 5.5V21" />
    <path d="M10 19.2c.7-1 1.3-1.5 2-1.5s1.3.5 2 1.5z" {...F} />
  </>,
)

export const SecurePayment = icon(
  'SecurePayment',
  <>
    <path d="M19 10.5V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7.5" />
    <path d="M3 9.5h16M6 14h3" />
    <rect x="15" y="15" width="6" height="5" rx="1" />
    <path d="M16.3 15v-1.5a1.7 1.7 0 0 1 3.4 0V15" />
  </>,
)

/** Konuşma balonu: kaptana mesaj (/hakkimizda, 12-21). */
export const ChatBubble = icon(
  'ChatBubble',
  <>
    <path d="M6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5v-7A2.5 2.5 0 0 1 6.5 4z" />
    <circle cx="8.6" cy="10" r="0.9" {...F} />
    <circle cx="12" cy="10" r="0.9" {...F} />
    <circle cx="15.4" cy="10" r="0.9" {...F} />
  </>,
)

/** Cashback: yüzdenin çevresinde geri dönen ok (/hakkimizda, 12-21). */
export const Cashback = icon(
  'Cashback',
  <>
    <path d="M20 12a8 8 0 1 1-2.34-5.66" />
    <path d="M17.18 3.58l.48 2.76-2.76.48" />
    <path d="M9.6 14.4l4.8-4.8" />
    <circle cx="9.9" cy="9.9" r="1.1" {...F} />
    <circle cx="14.1" cy="14.1" r="1.1" {...F} />
  </>,
)

export const Gift = icon(
  'Gift',
  <>
    <path d="M4.5 11h15v9.5h-15zM3.5 7.5h17V11h-17zM12 7.5v13" />
    <path d="M12 7.5C10.5 4 7.5 3.8 7.5 5.6S10 7.5 12 7.5zM12 7.5c1.5-3.5 4.5-3.7 4.5-1.9S14 7.5 12 7.5z" />
  </>,
)

export const Party = icon(
  'Party',
  <>
    <path d="M4 20l3.5-11 7.5 7.5z" />
    <path d="M6.5 13l4.5 4.5M5.3 16.5l2.2 2.2" />
    <path d="M14 3.5V5.5M20.5 10h-2M18.2 5.8l-1.4 1.4M11 7.5c.6-1.2.6-2.3 0-3.5M15 9c1.2-.6 2.3-.6 3.5 0" />
  </>,
)

export const Sparkle = icon(
  'Sparkle',
  <>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    <path d="M18.5 15.5v4M16.5 17.5h4" />
  </>,
)

export const ThumbsUp = icon(
  'ThumbsUp',
  <>
    <path d="M7.5 10.5v10M3.5 10.5h4l3.3-7.2a1.8 1.8 0 0 1 3.4 1L13.2 9h5.6a1.8 1.8 0 0 1 1.8 2.1l-1.3 7.5a2.2 2.2 0 0 1-2.2 1.9H7.5" />
    <path d="M3.5 10.5v10h4" />
    <path d="M12 3.5V2M15.5 4.2l1-1.3M9 4.2 8 2.9" />
  </>,
)

export const Smile = icon(
  'Smile',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 14.3c1 1.3 2.1 1.9 3.5 1.9s2.5-.6 3.5-1.9" />
    <circle cx="9.3" cy="9.8" r=".7" {...F} />
    <circle cx="14.7" cy="9.8" r=".7" {...F} />
  </>,
)

/* =========================================================================
   Saat, gün, yer, not
   ========================================================================= */
export const Sun = icon(
  'Sun',
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" />
  </>,
)

export const Moon = icon('Moon', <path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.3 6.3 0 0 0 9.7 9.7z" />)

export const MeetingPin = icon(
  'MeetingPin',
  <>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.4" />
  </>,
)

export const CaptainNote = icon(
  'CaptainNote',
  <>
    <path d="M17 9V5a1.5 1.5 0 0 0-1.5-1.5h-10A1.5 1.5 0 0 0 4 5v14.5A1.5 1.5 0 0 0 5.5 21h10a1.5 1.5 0 0 0 1.5-1.5V17" />
    <path d="M7.5 8h6M7.5 11.5h4" />
    <path d="M19.4 8.6a1.5 1.5 0 0 1 2.1 2.1l-6 6-2.8.7.7-2.8z" />
  </>,
)

/* =========================================================================
   Kurallar
   ========================================================================= */
export const Paw = icon(
  'Paw',
  <>
    <path d="M12 12.5c2.8 0 5 2.6 5 4.8 0 1.6-1.1 2.7-2.6 2.7-1 0-1.6-.6-2.4-.6s-1.4.6-2.4.6C8.1 20 7 18.9 7 17.3c0-2.2 2.2-4.8 5-4.8z" />
    <circle cx="5.8" cy="10.6" r="1.6" />
    <circle cx="9.4" cy="6.4" r="1.8" />
    <circle cx="14.6" cy="6.4" r="1.8" />
    <circle cx="18.2" cy="10.6" r="1.6" />
  </>,
)

export const Smoking = icon(
  'Smoking',
  <>
    <path d="M3 14.5h14v3.5H3zM14 14.5V18M19.5 14.5V18" />
    <path d="M17.6 12c0-1.2-1.4-1.6-1.4-2.8s1.4-1.5 1.4-2.7M20.6 12c0-1.2-1.4-1.6-1.4-2.8s1.4-1.5 1.4-2.7" />
  </>,
)

export const Wine = icon('Wine', <path d="M8 3h8l-.4 5a3.6 3.6 0 0 1-7.2 0zM12 11.6v8.9M8.5 20.5h7M8.3 7h7.4" />)

/** Servis kapağı (yemek, hizmetler). */
export const FoodService = icon(
  'FoodService',
  <>
    <path d="M3.5 17.5h17M5 17.5a7 7 0 0 1 14 0" />
    <path d="M12 8.5V6.5M11 6.5h2" />
  </>,
)

export const Chef = icon(
  'Chef',
  <>
    <path d="M8.5 9.5a3.5 3.5 0 0 1 .5-6.9 3.5 3.5 0 0 1 6 0 3.5 3.5 0 0 1 .5 6.9V12h-7z" />
    <path d="M8.5 12h7" />
    <path d="M5.5 20.5c0-3 2.9-5 6.5-5s6.5 2 6.5 5z" />
    <path d="M9.5 15.5v5M14.5 15.5v5" />
  </>,
)

export const Basket = icon(
  'Basket',
  <>
    <path d="M3.5 10.5h17l-1.5 8.5a1.5 1.5 0 0 1-1.5 1.3H6.5A1.5 1.5 0 0 1 5 19z" />
    <path d="M8 10.5l3-6M16 10.5l-3-6M9 14v3M12 14v3M15 14v3" />
  </>,
)

export const ShoppingBag = icon(
  'ShoppingBag',
  <>
    <path d="M5.5 8h13l-1 12.5h-11z" />
    <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    <path d="M10 12v5M12 12v5M14 12v5" />
  </>,
)

/* =========================================================================
   Olanaklar: iç mekân
   ========================================================================= */
export const AirCon = icon(
  'AirCon',
  <>
    <rect x="3.5" y="5" width="17" height="6.5" rx="1" />
    <path d="M6.5 9h11" />
    <path d="M7.5 14.5c-.7 1-.7 2 0 3M12 14.5v3.5M16.5 14.5c.7 1 .7 2 0 3" />
  </>,
)

export const Heater = icon(
  'Heater',
  <>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
    <circle cx="12" cy="12" r="1.4" />
    <rect x="11.1" y="5.6" width="1.8" height="4.8" rx=".9" />
    <rect x="11.1" y="5.6" width="1.8" height="4.8" rx=".9" transform="rotate(120 12 12)" />
    <rect x="11.1" y="5.6" width="1.8" height="4.8" rx=".9" transform="rotate(240 12 12)" />
  </>,
)

export const Towels = icon(
  'Towels',
  <>
    <path d="M8 4.5h10a3 3 0 0 1 0 6H8" />
    <circle cx="8" cy="7.5" r="3" />
    <path d="M6 13.5h12a3 3 0 0 1 0 6H6a3 3 0 0 1 0-6z" />
    <path d="M9.5 16.5h7" />
  </>,
)

export const Usb = icon(
  'Usb',
  <>
    <path d="M12 4.5v12M10.5 6 12 3.5 13.5 6" />
    <circle cx="12" cy="18.5" r="2" />
    <path d="M12 14l-4.5-2.5V9M12 12l4.5-2V8" />
    <circle cx="7.5" cy="7.8" r="1.2" />
    <rect x="15.4" y="5.6" width="2.2" height="2.2" />
  </>,
)

/** Fiş (elektrik prizi). */
export const PowerOutlet = icon(
  'PowerOutlet',
  <>
    <path d="M9 3.5v4M15 3.5v4" />
    <path d="M6.5 7.5h11v2.5a5.5 5.5 0 0 1-11 0z" />
    <path d="M12 15.5v3a2 2 0 0 1-2 2H9" />
  </>,
)

export const Fan = icon(
  'Fan',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="1.5" />
    <rect x="11.1" y="4.8" width="1.8" height="5.4" rx=".9" />
    <rect x="11.1" y="4.8" width="1.8" height="5.4" rx=".9" transform="rotate(120 12 12)" />
    <rect x="11.1" y="4.8" width="1.8" height="5.4" rx=".9" transform="rotate(240 12 12)" />
  </>,
)

export const Tv = icon(
  'Tv',
  <>
    <rect x="3" y="5" width="18" height="12" rx="1.5" />
    <path d="M8 20h8M12 17v3" />
  </>,
)

export const HotWater = icon(
  'HotWater',
  <>
    <path d="M12 3.5c3.5 4.3 5.3 7.5 5.3 10a5.3 5.3 0 0 1-10.6 0c0-2.5 1.8-5.7 5.3-10z" />
    <path d="M10.3 17c-.6-.8-.6-1.6 0-2.4s.6-1.6 0-2.4M13.7 17c-.6-.8-.6-1.6 0-2.4s.6-1.6 0-2.4" />
  </>,
)

export const HairDryer = icon(
  'HairDryer',
  <>
    <circle cx="9.5" cy="9" r="5.5" />
    <circle cx="9.5" cy="9" r="2" />
    <path d="M14.4 6.5H20a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-.5.5h-5.6M8.3 14.3 9 20.5h2.6l.4-6.4" />
  </>,
)

export const Wifi = icon(
  'Wifi',
  <>
    <path d="M3.5 9a12 12 0 0 1 17 0M6.5 12.3a7.5 7.5 0 0 1 11 0M9.3 15.5a3.6 3.6 0 0 1 5.4 0" />
    <circle cx="12" cy="19" r="1" {...F} />
  </>,
)

/* =========================================================================
   Olanaklar: mutfak
   ========================================================================= */
export const Grill = icon(
  'Grill',
  <>
    <path d="M4.5 10.5h15c0 3.3-3.4 6-7.5 6s-7.5-2.7-7.5-6z" />
    <path d="M8.5 16l-2 5M15.5 16l2 5M7.5 19h9" />
    {steam([9.5, 12, 14.5], 7.5)}
  </>,
)

export const Coffee = icon(
  'Coffee',
  <>
    <path d="M5 9.5h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M4 21h13" />
    {steam([8.5, 12.5], 7)}
  </>,
)

/** Set üstü ocak: yandan tencere + ızgara. */
/** Set üstü ocak: yandan tencere + ocak. */
export const Cooktop = icon(
  'Cooktop',
  <>
    <path d="M6 9.5h12v4a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" />
    <path d="M7.5 9.5V8h9v1.5M12 8V6.5" />
    <path d="M3.5 11.5H6M18 11.5h2.5" />
    <path d="M4.5 20h15M8 16.5V20M16 16.5V20" />
  </>,
)

export const Dishwasher = icon(
  'Dishwasher',
  <>
    <rect x="4" y="3.5" width="16" height="17" rx="1.5" />
    <path d="M4 7.5h16M7 5.5h2M14.5 5.5h2.5" />
    <path d="M7.5 13c1-.8 2-.8 3 0s2 .8 3 0 2-.8 3 0M7.5 16.5c1-.8 2-.8 3 0s2 .8 3 0 2-.8 3 0" />
  </>,
)

const fridgeBody = (
  <>
    <rect x="6" y="3" width="12" height="18" rx="1.5" />
    <path d="M6 10h12" />
    <path d="M9 6v1.5M9 13v3" />
  </>
)
export const Fridge = icon('Fridge', fridgeBody)

export const Freezer = icon(
  'Freezer',
  <>
    <rect x="4" y="4.5" width="16" height="15" rx="1.5" />
    <path d="M12 9v6M9.4 10.5l5.2 3M14.6 10.5l-5.2 3M4 7.5h16" />
  </>,
)

export const IceMaker = icon(
  'IceMaker',
  <>
    <path d="M9.5 3.5 13 5.5v4L9.5 11.5 6 9.5v-4zM9.5 7.5 13 5.5M9.5 7.5 6 5.5M9.5 7.5v4" />
    <path d="M15 11.5l3.5 2v4L15 19.5l-3.5-2v-4zM15 15.5l3.5-2M15 15.5l-3.5-2M15 15.5v4" />
    <path d="M6.5 14.5 10 16.5v4L6.5 22.5" opacity="0" />
  </>,
)

export const Utensils = icon(
  'Utensils',
  <>
    <path d="M7 3v5.5a2 2 0 0 0 4 0V3M9 3v18" />
    <path d="M16.5 21V3c-2 1.4-3 4-3 7v3.5h3" />
  </>,
)

export const Microwave = icon(
  'Microwave',
  <>
    <rect x="3" y="5.5" width="18" height="13" rx="1.5" />
    <rect x="5.5" y="8" width="9.5" height="8" rx=".8" />
    <path d="M18 8.5v1M18 11.5v1M17.2 15h1.6" />
    <path d="M8 12c.8-.7 1.6-.7 2.4 0s1.6.7 2.4 0" />
  </>,
)

export const Oven = icon(
  'Oven',
  <>
    <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
    <path d="M3.5 8.5h17" />
    <rect x="6.5" y="11" width="11" height="6" rx=".8" />
    <path d="M6.5 6.25h1M9.5 6.25h1M14 6.25h3.5" />
  </>,
)

export const WaterMaker = icon(
  'WaterMaker',
  <>
    <path d="M10 3.5c3.3 3.9 5 6.8 5 9.1a5 5 0 0 1-10 0c0-2.3 1.7-5.2 5-9.1z" />
    <circle cx="17.5" cy="17.5" r="2" />
    <path d="M17.5 14v1.3M17.5 19.7V21M14 17.5h1.3M19.7 17.5H21" />
  </>,
)

export const Cocktail = icon('Cocktail', <path d="M4.5 4h11l-5.5 7zM10 11v8.5M7 19.5h6M13 8.2 18.5 2.5M7.3 7.5h5.4" />)

/* =========================================================================
   Olanaklar: eğlence ve güverte
   ========================================================================= */
export const Speaker = icon(
  'Speaker',
  <>
    <rect x="6.5" y="3" width="11" height="18" rx="1.5" />
    <circle cx="12" cy="14.5" r="3" />
    <circle cx="12" cy="7.5" r="1.2" />
  </>,
)

export const Music = icon(
  'Music',
  <>
    <path d="M9 17.5V5.5l10-2v12" />
    <circle cx="7" cy="17.5" r="2.2" />
    <circle cx="17" cy="15.5" r="2.2" />
  </>,
)

export const AuxCable = icon(
  'AuxCable',
  <>
    <path d="M9.5 8h5v4a2.5 2.5 0 0 1-5 0zM12 14.5v3a3 3 0 0 0 3 3h3.5" />
    <path d="M10.5 8V4.5M13.5 8V4.5" />
  </>,
)

export const Sprayhood = icon(
  'Sprayhood',
  <>
    <path d="M2.5 18h19M4.5 18c.8-6.4 3.8-10 7.5-10s6.7 3.6 7.5 10" />
    <path d="M8 13.5c1.2-1.7 2.5-2.5 4-2.5s2.8.8 4 2.5" />
  </>,
)

export const LazyBag = icon(
  'LazyBag',
  <>
    <path d="M3 16h18" />
    <path d="M5 16c0-4.4 3-7.5 7-7.5s7 3.1 7 7.5" />
    <path d="M12 8.5V16M10.5 11h3M10.5 13.5h3" />
  </>,
)

/** Tik: dikey tahtalar. */
export const Teak = icon(
  'Teak',
  <>
    <rect x="4" y="4" width="16" height="16" rx="1.5" />
    <path d="M8 4v16M12 4v16M16 4v16" />
  </>,
)

export const CockpitTable = icon(
  'CockpitTable',
  <>
    <path d="M3.5 9h17" />
    <path d="M6 9l1-2.5h10l1 2.5M6.5 9v11M17.5 9v11M6.5 14.5h11" />
  </>,
)

/** Güneşlenme güvertesi: şemsiye + şezlong. */
export const SunDeck = icon(
  'SunDeck',
  <>
    <path d="M2.5 8.6C4 5.6 6.4 4 9.4 4s5.4 1.6 6.9 4.6z" />
    <path d="M9.4 8.6v11.9" />
    <path d="M11.5 20.5h10M12.3 20.5v-3h2.6l3.9-2.6h2.7M20.2 15v5.5" />
  </>,
)

/** Yüzme merdiveni: basamaklar. */
export const SwimLadder = icon(
  'SwimLadder',
  <>
    <path d="M3.5 16.5h4v-4h4v-4h4v-4h4" />
    <path d="M3.5 20.5h17" />
  </>,
)

/** Yüzme platformu: yüzücü + dalga. */
export const Swimmer = icon(
  'Swimmer',
  <>
    <circle cx="16.5" cy="7" r="1.8" />
    <path d="M4.5 14l4.5-4.5 4 3 2.5-2.5" />
    <path d={wave} />
  </>,
)

/* =========================================================================
   Olanaklar: seyir ve donanım
   ========================================================================= */
export const Compass = icon(
  'Compass',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7l2 5-2 5-2-5z" />
    <path d="M12 7l2 5-2 1.2L10 12z" {...F} />
  </>,
)

export const Plane = icon(
  'Plane',
  <path d="M12 3c.9 0 1.5 1.1 1.5 2.6v3.6l7 4.3v1.8l-7-2.2v3.9l2 1.6v1.4L12 19.2 8.5 20v-1.4l2-1.6v-3.9l-7 2.2v-1.8l7-4.3V5.6C10.5 4.1 11.1 3 12 3z" />,
)

export const Autopilot = icon(
  'Autopilot',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7l3.6 7.5L12 12.8l-3.6 1.7z" />
  </>,
)

export const Gps = icon(
  'Gps',
  <>
    <path d="M20.5 3.5 3.5 10.6l7.6 2.3 2.3 7.6z" />
    <path d="M11.1 12.9 20.5 3.5" />
  </>,
)

export const Bimini = icon(
  'Bimini',
  <>
    <path d="M3 10.5C5 7 8.3 5 12 5s7 2 9 5.5z" />
    <path d="M12 10.5v9.5M6.5 10.5V20M17.5 10.5V20M3.5 20h17" />
  </>,
)

/** Pervane (motor tipi, baş pervane). */
/** Pervane (motor tipi, baş pervane). */
export const Propeller = icon(
  'Propeller',
  <>
    <circle cx="12" cy="12" r="1.6" />
    <ellipse cx="12" cy="6.6" rx="2.1" ry="3.6" />
    <ellipse cx="12" cy="6.6" rx="2.1" ry="3.6" transform="rotate(120 12 12)" />
    <ellipse cx="12" cy="6.6" rx="2.1" ry="3.6" transform="rotate(240 12 12)" />
  </>,
)

export const Tender = icon(
  'Tender',
  <>
    <path d="M3 11.5h18l-1.5 4.4a2 2 0 0 1-1.9 1.4H6.4a2 2 0 0 1-1.9-1.4zM7.5 11.5v-2h4v2" />
    <path d={wave} />
  </>,
)

export const Outboard = icon(
  'Outboard',
  <>
    <rect x="8" y="3" width="8" height="7" rx="2" />
    <path d="M10 6.5h4M12 10v7" />
    <path d="M9.5 17h5l-1 3.5h-3z" />
  </>,
)

/** Elektrikli ırgat / vinç. */
export const Winch = icon(
  'Winch',
  <>
    <circle cx="11" cy="13.5" r="7" />
    <circle cx="11" cy="13.5" r="3.2" />
    <path d="M13.3 11.2 18.6 5.9" />
    <circle cx="19.6" cy="4.9" r="1.4" />
  </>,
)

export const Windlass = icon(
  'Windlass',
  <>
    <circle cx="7" cy="9" r="3" />
    <circle cx="17" cy="9" r="3" />
    <path d="M10 9h4M4 13.5h16" />
    <path d="M12 13.5v4M9.5 17.5h5M12 17.5v3M10 20.5h4" />
  </>,
)

export const Flybridge = icon(
  'Flybridge',
  <>
    <path d="M2 15.5h20l-2.6 4H5.2zM5 15.5V12h11l3 3.5M8 12V9h6l1.5 3M7 7.5h8" />
    <path d="M7.5 13.75h2M11.5 13.75h2" />
  </>,
)

export const Generator = icon(
  'Generator',
  <>
    <rect x="3.5" y="7" width="17" height="12" rx="1.5" />
    <path d="M8 7V4.5h8V7M17 10.5v5" />
    <path d="M11.8 9.5 9.5 13.5h3l-2.3 4" />
  </>,
)

/** İnvertör: iki fiş arasında dönüşüm. */
/** İnvertör: iki fiş arasında dönüşüm. */
export const Battery = icon(
  'Battery',
  <>
    <path d="M3.5 8h5v8h-5zM8.5 12h3M2 10h1.5M2 14h1.5" />
    <path d="M15.5 8h5v8h-5zM12.5 12h3M20.5 10H22M20.5 14H22" />
  </>,
)

/** Seyir haritası (plotter). */
export const Plotter = icon(
  'Plotter',
  <>
    <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />
  </>,
)

export const Radar = icon(
  'Radar',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r="1" {...F} />
    <path d="M12 12l6-6" />
  </>,
)

export const SolarPanel = icon(
  'SolarPanel',
  <>
    <path d="M5 10.5h14l1.5 7h-17z" />
    <path d="M12 10.5v7M4.3 14h15.4M8.5 19.5v1.5M15.5 19.5v1.5" />
    <path d="M12 3.5v2M6.5 5.8l1.4 1.4M17.5 5.8l-1.4 1.4" />
  </>,
)

export const Vhf = icon(
  'Vhf',
  <>
    <path d="M4.5 10a9 9 0 0 1 15 0M7.5 12.5a5.5 5.5 0 0 1 9 0" />
    <circle cx="12" cy="15" r="1.3" />
    <path d="M12 16.3v4.5" />
  </>,
)

export const DepthSounder = icon(
  'DepthSounder',
  <>
    <path d="M3.5 5.5c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    <path d="M12 8.5v9M9.5 15 12 17.5 14.5 15M5 20.5h14" />
  </>,
)

export const WindIndicator = icon(
  'WindIndicator',
  <>
    <path d="M6 21V3M6 3.5h11l-2.5 3.5 2.5 3.5H6" />
    <path d="M13 20.5l5.5-6.5v6.5z" />
  </>,
)

export const NavLights = icon(
  'NavLights',
  <>
    <rect x="7" y="9" width="10" height="6" rx="1" />
    <path d="M12 3.5v2.5M12 18v2.5M3.5 12h2.5M18 12h2.5M6 6l1.8 1.8M18 6l-1.8 1.8M6 18l1.8-1.8M18 18l-1.8-1.8" />
  </>,
)

export const Guidebook = icon(
  'Guidebook',
  <>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" />
    <path d="M15.5 4v5l1.5-1 1.5 1V4" />
  </>,
)

/* =========================================================================
   Olanaklar: güvenlik
   ========================================================================= */
export const LifeJacket = icon(
  'LifeJacket',
  <>
    <path d="M8.5 3 5 5v15a1 1 0 0 0 1 1h5V8.5M15.5 3 19 5v15a1 1 0 0 1-1 1h-5V8.5M8.5 3c.4 2.5 1.8 5.5 3.5 5.5s3.1-3 3.5-5.5" />
    <path d="M5 13.5h6M13 13.5h6M5 17h6M13 17h6" />
  </>,
)

export const Lifebuoy = icon(
  'Lifebuoy',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M6 6l3.2 3.2M18 6l-3.2 3.2M6 18l3.2-3.2M18 18l-3.2-3.2" />
  </>,
)

export const SafetyLine = icon(
  'SafetyLine',
  <>
    <path d="M10 14l-2.5 2.5a3.2 3.2 0 0 1-4.5-4.5l3-3a3.2 3.2 0 0 1 4.5 0M14 10l2.5-2.5a3.2 3.2 0 0 1 4.5 4.5l-3 3a3.2 3.2 0 0 1-4.5 0" />
    <path d="M9.5 14.5l5-5" />
  </>,
)

export const LifeRaft = icon(
  'LifeRaft',
  <>
    <rect x="6" y="3" width="12" height="18" rx="6" />
    <rect x="8.5" y="6" width="7" height="12" rx="3.5" />
    <path d="M12 10v4M10 12h4" />
  </>,
)

export const SignalFlag = icon('SignalFlag', flag)

export const Epirb = icon(
  'Epirb',
  <>
    <rect x="9" y="10" width="6" height="11" rx="1.5" />
    <path d="M12 10V5.5" />
    <path d="M9 4.5a4.3 4.3 0 0 1 6 0M10.3 6.3a2.5 2.5 0 0 1 3.4 0" />
    <path d="M10.5 14h3" />
  </>,
)

export const FirstAid = icon(
  'FirstAid',
  <>
    <rect x="3.5" y="7" width="17" height="13" rx="1.5" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M12 10.5v6M9 13.5h6" />
  </>,
)

export const Flashlight = icon(
  'Flashlight',
  <>
    <path d="M9 9h6l1.5-3h-9z" />
    <path d="M9.5 9 10 20.5h4l.5-11.5" />
    <path d="M12 2.5v1.3M8 3.6l.8 1M16 3.6l-.8 1" />
    <circle cx="12" cy="12.5" r=".8" {...F} />
  </>,
)

export const FireExtinguisher = icon(
  'FireExtinguisher',
  <>
    <rect x="8.5" y="8.5" width="7" height="12.5" rx="2.5" />
    <path d="M10.5 8.5V6.5h3v2M12 6.5V4.5l-4 1" />
    <path d="M15.5 9.5c1.5-.5 2.5-1.8 2.5-3.5" />
    <path d="M10.5 12.5h3" />
  </>,
)

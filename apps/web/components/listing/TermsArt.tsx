import { useId, type ComponentType, type ReactNode } from 'react'

/**
 * İlan sayfasının "Ücret ve koşullar" ve "Tekne kuralları" satırları için renkli, üç boyutlu görünümlü
 * çizimler (2026-12-21). Gradyan + parlama + yumuşak gölgeyle kil/render havası verilmiş SVG'ler;
 * hepsi Ahoy'a özgü, 64 px ızgara. Her örnek kendi gradyan kimliklerini üretir (useId), aynı sayfada
 * birden çok kez güvenle kullanılır.
 */

export interface TermsArtProps {
  size?: number
  className?: string
}
export type TermsArt = ComponentType<TermsArtProps>

const INK = '#1B2A44'

function Frame({ size = 48, className, children }: TermsArtProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className ? `sh-ld-art ${className}` : 'sh-ld-art'}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

/** Kimlik ön eki: useId'nin özel karakterlerini temizler. */
function usePrefix() {
  return useId().replace(/[^a-zA-Z0-9_-]/g, '')
}

function Grad({ id, from, to, vertical = false }: { id: string; from: string; to: string; vertical?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '1'} y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  )
}

function Shadow({ id, rx = 17, cy = 58 }: { id: string; rx?: number; cy?: number }) {
  return (
    <>
      <defs>
        <filter id={id} x="-30%" y="-200%" width="160%" height="500%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      <ellipse cx="32" cy={cy} rx={rx} ry="3" fill={INK} opacity=".16" filter={`url(#${id})`} />
    </>
  )
}

/* ---------- Kum saati: minimum kiralama ---------- */
export const HourglassArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}c`} from="#2F58B5" to="#142C66" />
        <Grad id={`${p}g`} from="#E6F5FD" to="#9FD6F3" />
        <Grad id={`${p}s`} from="#FFC66B" to="#E8891A" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={15} />
      <path d="M17 13h30c0 9-7 14-11 19 4 5 11 10 11 19H17c0-9 7-14 11-19-4-5-11-10-11-19z" fill={`url(#${p}g)`} opacity=".95" />
      <path d="M22.5 15h19c-1.5 6-5 10-9.5 13-4.5-3-8-7-9.5-13z" fill={`url(#${p}s)`} />
      <path d="M20 51h24c-1-6.5-6-10.5-12-13.5-6 3-11 7-12 13.5z" fill={`url(#${p}s)`} />
      <path d="M32 29v19" stroke="#E8891A" strokeWidth="2" strokeLinecap="round" />
      <path d="M20.5 15.5c1 6 5 10 7.5 12.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
      <rect x="12" y="6" width="40" height="7.5" rx="3.75" fill={`url(#${p}c)`} />
      <rect x="12" y="50.5" width="40" height="7.5" rx="3.75" fill={`url(#${p}c)`} />
      <rect x="15" y="7.5" width="20" height="1.8" rx=".9" fill="#fff" opacity=".35" />
      <rect x="15" y="52" width="20" height="1.8" rx=".9" fill="#fff" opacity=".3" />
    </Frame>
  )
}

/* ---------- Fiyat etiketi: süreye özel fiyatlar ---------- */
export const PriceTagArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}t`} from="#4FA3E8" to="#1F4FA8" />
        <Grad id={`${p}k`} from="#FFC66B" to="#E8891A" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={16} />
      <path d="M31 9h19a5 5 0 0 1 5 5v19a5 5 0 0 1-1.5 3.5L35 55a5 5 0 0 1-7 0L9.5 36.500a5 5 0 0 1 0-7L27.500 10.500A5 5 0 0 1 31 9z" fill={`url(#${p}t)`} />
      <path d="M31 12h18" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".45" />
      <circle cx="46" cy="18" r="4.200" fill="#fff" />
      <circle cx="46" cy="18" r="2.200" fill={INK} opacity=".55" />
      <circle cx="29" cy="35" r="10" fill={`url(#${p}k)`} />
      <path d="M29 29.500V35l3.800 2.400" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
    </Frame>
  )
}

/* ---------- Takvim gövdesi (teslim günü, iptal) ---------- */
function CalendarBody({ p, badge }: { p: string; badge: ReactNode }) {
  return (
    <>
      <defs>
        <Grad id={`${p}b`} from="#FFFFFF" to="#E3EAF4" vertical />
        <Grad id={`${p}h`} from="#4FB0E6" to="#1E3F8F" />
        <Grad id={`${p}r`} from="#F2F5F9" to="#A9B6C8" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={18} />
      <rect x="12.5" y="14" width="42" height="40" rx="7" fill="#15306E" />
      <rect x="10" y="11" width="42" height="40" rx="7" fill={`url(#${p}b)`} />
      <path d="M10 18a7 7 0 0 1 7-7h28a7 7 0 0 1 7 7v7H10z" fill={`url(#${p}h)`} />
      <rect x="13" y="13" width="18" height="2" rx="1" fill="#fff" opacity=".35" />
      <rect x="18" y="6" width="5" height="11" rx="2.5" fill={`url(#${p}r)`} />
      <rect x="39" y="6" width="5" height="11" rx="2.5" fill={`url(#${p}r)`} />
      <g fill="#C9D4E3">
        <rect x="16" y="30" width="6" height="5" rx="1.5" />
        <rect x="25" y="30" width="6" height="5" rx="1.5" />
        <rect x="34" y="30" width="6" height="5" rx="1.5" />
        <rect x="16" y="38.5" width="6" height="5" rx="1.5" />
        <rect x="25" y="38.5" width="6" height="5" rx="1.5" />
      </g>
      {badge}
    </>
  )
}

export const CalendarDayArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <CalendarBody
        p={p}
        badge={
          <>
            <defs>
              <Grad id={`${p}d`} from="#FF9A7E" to="#E0583B" />
            </defs>
            <rect x="34" y="38.5" width="6" height="5" rx="1.5" fill="#C9D4E3" />
            <circle cx="43" cy="30.5" r="8.5" fill={`url(#${p}d)`} />
            <circle cx="40.5" cy="27.5" r="2.4" fill="#fff" opacity=".45" />
            <circle cx="43" cy="30.5" r="2.4" fill="#fff" />
          </>
        }
      />
    </Frame>
  )
}

export const CancelArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <CalendarBody
        p={p}
        badge={
          <>
            <defs>
              <Grad id={`${p}t`} from="#6FD0C3" to="#2E8F86" />
            </defs>
            <rect x="34" y="38.5" width="6" height="5" rx="1.5" fill="#C9D4E3" />
            <circle cx="46" cy="45" r="11" fill={`url(#${p}t)`} />
            <circle cx="42.5" cy="41" r="3" fill="#fff" opacity=".4" />
            <path d="M40.5 45a5.5 5.5 0 1 1 1.6 3.9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M39.5 43.2v3.3h3.3" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        }
      />
    </Frame>
  )
}

/* ---------- Yakıt bidonu ---------- */
export const FuelArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}b`} from="#FF8F72" to="#D9472E" />
        <Grad id={`${p}n`} from="#2F58B5" to="#142C66" />
      </defs>
      <Shadow id={`${p}sh`} rx={16} />
      <path d="M22 10h12a4 4 0 0 1 4 4v4H18v-4a4 4 0 0 1 4-4z" fill="#B9391F" />
      <path d="M24 13.5h8a1.5 1.5 0 0 1 0 3h-8a1.5 1.5 0 0 1 0-3z" fill="#FFD9D0" opacity=".9" />
      <rect x="41" y="11" width="8" height="9" rx="2.5" fill={`url(#${p}n)`} />
      <rect x="47" y="13" width="5" height="5" rx="1.5" fill="#142C66" />
      <rect x="13" y="18" width="38" height="36" rx="6" fill={`url(#${p}b)`} />
      <path d="M45 18h0a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6h-3V18z" fill="#B9391F" opacity=".8" />
      <rect x="19" y="26" width="22" height="20" rx="4" stroke="#FFE1D9" strokeWidth="2" opacity=".85" />
      <path d="M21 28l18 16M39 28 21 44" stroke="#FFE1D9" strokeWidth="2" strokeLinecap="round" opacity=".85" />
      <rect x="16" y="21" width="3" height="20" rx="1.5" fill="#fff" opacity=".35" />
    </Frame>
  )
}

/* ---------- Klima ---------- */
export const AcArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}u`} from="#FFFFFF" to="#DCE4EE" vertical />
        <Grad id={`${p}t`} from="#6FD0C3" to="#2E8F86" />
        <Grad id={`${p}a`} from="#8ED3F5" to="#36A3DB" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={20} cy={57} />
      <rect x="7" y="15" width="50" height="22" rx="6" fill="#B7C3D3" />
      <rect x="6" y="12" width="50" height="22" rx="6" fill={`url(#${p}u)`} />
      <rect x="12" y="25" width="38" height="4.5" rx="2.25" fill="#1E3F8F" />
      <rect x="9" y="15" width="24" height="2.2" rx="1.1" fill="#fff" opacity=".9" />
      <circle cx="49" cy="18.5" r="1.8" fill="#3FBF7F" />
      <g stroke={`url(#${p}a)`} strokeWidth="2.6" strokeLinecap="round">
        <path d="M14 40c-2 2.5-2 5 0 7.5" />
        <path d="M23 41c-2 2.5-2 5 0 7.5" />
        <path d="M32 40c-2 2.5-2 5 0 7.5" />
      </g>
      <circle cx="49" cy="46" r="11" fill={`url(#${p}t)`} />
      <circle cx="45.5" cy="42" r="3" fill="#fff" opacity=".4" />
      <g stroke="#fff" strokeWidth="1.8" strokeLinecap="round">
        <path d="M49 39.5v13M43.4 42.8l11.2 6.4M54.6 42.8l-11.2 6.4" />
        <path d="M47.3 41.2 49 42.9l1.7-1.7M47.3 50.8 49 49.1l1.7 1.7" />
      </g>
    </Frame>
  )
}

/* ---------- Ödeme: kart + jeton ---------- */
export const PaymentArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}c`} from="#3764C4" to="#142C66" />
        <Grad id={`${p}g`} from="#FFE08A" to="#E0A020" />
        <Grad id={`${p}o`} from="#FFD66B" to="#D9961A" />
      </defs>
      <Shadow id={`${p}sh`} rx={20} cy={58} />
      <rect x="9" y="16" width="46" height="31" rx="6" fill="#0F2150" />
      <rect x="7" y="13" width="46" height="31" rx="6" fill={`url(#${p}c)`} />
      <rect x="7" y="20" width="46" height="6" fill="#0F2150" opacity=".8" />
      <rect x="13" y="31" width="10" height="8" rx="2" fill={`url(#${p}g)`} />
      <path d="M13 35h10M18 31v8" stroke="#B57A10" strokeWidth=".9" opacity=".7" />
      <rect x="28" y="33" width="12" height="2.4" rx="1.2" fill="#fff" opacity=".55" />
      <rect x="10" y="15" width="18" height="2" rx="1" fill="#fff" opacity=".3" />
      <circle cx="48" cy="47" r="10.5" fill="#B5730C" />
      <circle cx="47" cy="45.5" r="10.5" fill={`url(#${p}o)`} />
      <circle cx="47" cy="45.5" r="7.2" stroke="#B57A10" strokeWidth="1.2" opacity=".6" />
      <path d="M46 40.5v10M44 44.5l4-1.6M44 47.5l4-1.6M46 50.5c2.6 0 4-1.4 4.2-4" stroke="#7A4E05" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="43.5" cy="41.5" r="2.4" fill="#fff" opacity=".45" />
    </Frame>
  )
}

/* ---------- Kurallar ---------- */
export const PawArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}d`} from="#FFC27A" to="#E07B12" />
        <Grad id={`${p}k`} from="#FFE0B8" to="#F0A54A" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={16} />
      <path d="M32 29c8 0 14.5 7.5 14.5 14 0 4.8-3.3 8-7.5 8-2.8 0-4.6-1.6-7-1.6s-4.2 1.6-7 1.6c-4.2 0-7.5-3.2-7.5-8 0-6.5 6.5-14 14.5-14z" fill={`url(#${p}d)`} />
      <ellipse cx="13.5" cy="25" rx="4.5" ry="5.5" fill={`url(#${p}k)`} transform="rotate(-20 13.5 25)" />
      <ellipse cx="24" cy="15.5" rx="4.8" ry="6" fill={`url(#${p}k)`} transform="rotate(-8 24 15.5)" />
      <ellipse cx="40" cy="15.5" rx="4.8" ry="6" fill={`url(#${p}k)`} transform="rotate(8 40 15.5)" />
      <ellipse cx="50.5" cy="25" rx="4.5" ry="5.5" fill={`url(#${p}k)`} transform="rotate(20 50.5 25)" />
      <path d="M22 36c2-2.8 4.6-4.4 8-4.8" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".55" />
    </Frame>
  )
}

export const SmokeArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}w`} from="#FFFFFF" to="#D9E1EA" vertical />
        <Grad id={`${p}f`} from="#F2C98A" to="#C98B3A" vertical />
        <Grad id={`${p}e`} from="#FFB36B" to="#E8531F" />
      </defs>
      <Shadow id={`${p}sh`} rx={20} cy={56} />
      <rect x="8" y="35" width="44" height="11" rx="5.5" fill={`url(#${p}w)`} />
      <path d="M13.5 35H22v11h-8.5a5.5 5.5 0 0 1 0-11z" fill={`url(#${p}f)`} />
      <rect x="22" y="35" width="1.6" height="11" fill="#B9915B" opacity=".6" />
      <rect x="11" y="37" width="36" height="2" rx="1" fill="#fff" opacity=".8" />
      <ellipse cx="51" cy="40.5" rx="4" ry="5.5" fill={`url(#${p}e)`} />
      <ellipse cx="51" cy="40.5" rx="2" ry="3" fill="#FFE3B5" opacity=".9" />
      <g stroke="#B7C3D3" strokeWidth="2.4" strokeLinecap="round" opacity=".9">
        <path d="M50 29c-2.5-3 2.5-6 0-9.5" />
        <path d="M56 26c-2-2.5 2-5 0-8" />
      </g>
    </Frame>
  )
}

export const WineArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}g`} from="#F3FAFE" to="#BFE3F6" vertical />
        <Grad id={`${p}w`} from="#D8466C" to="#7A1C3A" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={13} />
      <path d="M17 8h30c0 15-5.5 24-15 25-9.5-1-15-10-15-25z" fill={`url(#${p}g)`} opacity=".95" />
      <path d="M19.4 17h25.2c-1.3 9-5.5 14.5-12.6 15.4C24.9 31.5 20.7 26 19.4 17z" fill={`url(#${p}w)`} />
      <ellipse cx="32" cy="17.3" rx="12.6" ry="2.4" fill="#E9708E" opacity=".9" />
      <rect x="30.3" y="33" width="3.4" height="15" fill={`url(#${p}g)`} />
      <ellipse cx="32" cy="50" rx="11" ry="3.4" fill="#BFE3F6" />
      <ellipse cx="32" cy="49.2" rx="11" ry="3" fill={`url(#${p}g)`} />
      <path d="M21 11c.6 7 2.6 12.5 6 16" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".7" />
    </Frame>
  )
}

export const FoodArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}d`} from="#F7FAFD" to="#AEBBCB" />
        <Grad id={`${p}p`} from="#FFFFFF" to="#CDD7E3" vertical />
        <Grad id={`${p}n`} from="#2F58B5" to="#142C66" />
      </defs>
      <Shadow id={`${p}sh`} rx={22} cy={58} />
      <ellipse cx="32" cy="49" rx="25" ry="6.5" fill="#9FAFC2" />
      <ellipse cx="32" cy="47.5" rx="25" ry="6.5" fill={`url(#${p}p)`} />
      <path d="M11.5 44.5a20.5 20.5 0 0 1 41 0z" fill={`url(#${p}d)`} />
      <ellipse cx="32" cy="44.5" rx="20.5" ry="2.6" fill="#DCE4EE" />
      <path d="M17 38c1.5-7 6-12 12-14" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".8" />
      <circle cx="32" cy="22" r="3.6" fill={`url(#${p}n)`} />
      <circle cx="31" cy="21" r="1.1" fill="#fff" opacity=".5" />
    </Frame>
  )
}

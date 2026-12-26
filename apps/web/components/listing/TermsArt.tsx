import { useId, type ComponentType, type ReactNode } from 'react'

/**
 * İlan ve deneyim sayfalarının koşul ve kural satırları için renkli, üç boyutlu görünümlü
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

export function Frame({ size = 48, className, children }: TermsArtProps & { children: ReactNode }) {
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
export function usePrefix() {
  return useId().replace(/[^a-zA-Z0-9_-]/g, '')
}

export function Grad({ id, from, to, vertical = false }: { id: string; from: string; to: string; vertical?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '1'} y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  )
}

export function Shadow({ id, rx = 17, cy = 58 }: { id: string; rx?: number; cy?: number }) {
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

/* ==========================================================================
   Deneyim sayfasının "Bilinmesi gerekenler" satırları (2026-12-25)
   ========================================================================== */

/* ---------- İki kişi: kimler katılabilir ---------- */
export const PeopleArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}n`} from="#3F74D6" to="#142C66" />
        <Grad id={`${p}c`} from="#FF9A7E" to="#D9472E" />
        <Grad id={`${p}s`} from="#FFE0BF" to="#EDA868" />
      </defs>
      <Shadow id={`${p}sh`} rx={21} />
      <circle cx="43.5" cy="21" r="8" fill={`url(#${p}s)`} />
      <path d="M29 53c0-12 5.5-19.5 14.5-19.5S58 41 58 49.5c0 2.3-1.7 3.5-4 3.5z" fill={`url(#${p}c)`} />
      <circle cx="24" cy="18" r="10" fill={`url(#${p}s)`} />
      <path d="M6 51.5C6 39 13 32 24 32s18 7 18 19.5c0 2.6-1.9 4-4.5 4h-27C7.9 55.5 6 54.1 6 51.5z" fill={`url(#${p}n)`} />
      <ellipse cx="20.5" cy="14" rx="3.2" ry="2.4" fill="#fff" opacity=".55" />
      <path d="M11.5 46c1-5.5 4-8.8 8.5-10" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".4" />
      <path d="M52.5 42c-1.2-2.6-3-4.2-5.5-5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".45" />
    </Frame>
  )
}

/* ---------- Plaj çantası: yanına al ---------- */
export const BagArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}b`} from="#FFC66B" to="#E8891A" />
        <Grad id={`${p}t`} from="#6FD0C3" to="#2E8F86" />
        <Grad id={`${p}w`} from="#FFFFFF" to="#D5E3F2" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={19} />
      <path d="M21 27c0-13 4-20 11-20s11 7 11 20" stroke="#142C66" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="16" y="17" width="15" height="18" rx="5" fill={`url(#${p}t)`} />
      <path d="M20 21v10" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".5" />
      <rect x="36" y="15" width="10" height="20" rx="3" fill={`url(#${p}w)`} />
      <rect x="37.5" y="11" width="7" height="6" rx="2" fill="#E0583B" />
      <path d="M10.5 26h43a3 3 0 0 1 3 3.5l-3.3 21A5.5 5.5 0 0 1 47.8 55H16.2a5.5 5.5 0 0 1-5.4-4.5l-3.3-21a3 3 0 0 1 3-3.5z" fill={`url(#${p}b)`} />
      <path d="M9 36.5h46M10.4 45h43.2" stroke="#fff" strokeWidth="3" opacity=".5" />
      <path d="M21 26v5M43 26v5" stroke="#142C66" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M12 29.5l2.4 16" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".55" />
    </Frame>
  )
}

/* ---------- Yasak işareti: izin verilmeyenler ---------- */
export const ForbiddenArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}r`} from="#FF8F72" to="#C93A22" />
        <Grad id={`${p}w`} from="#FFFFFF" to="#E3EAF4" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={16} />
      <circle cx="33" cy="32.5" r="23" fill="#9E2A15" />
      <circle cx="32" cy="30.5" r="23" fill={`url(#${p}r)`} />
      <circle cx="32" cy="30.5" r="15.5" fill={`url(#${p}w)`} />
      <rect x="15.5" y="27" width="33" height="7" fill={`url(#${p}r)`} transform="rotate(45 32 30.5)" />
      <path d="M14 24c2.2-5.8 6.4-9.8 12-11.6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".6" />
    </Frame>
  )
}

/* ---------- Ampul: gitmeden önce ---------- */
export const BulbArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}g`} from="#FFE9A6" to="#F2A51F" />
        <Grad id={`${p}b`} from="#3764C4" to="#142C66" />
      </defs>
      <Shadow id={`${p}sh`} rx={12} cy={59} />
      <path d="M32 6c10.5 0 18 7.6 18 17.3 0 6.2-3 10.3-6.3 14-2 2.2-2.9 4-3.1 6.7H23.4c-.2-2.7-1.1-4.5-3.1-6.7-3.3-3.7-6.3-7.8-6.3-14C14 13.6 21.5 6 32 6z" fill={`url(#${p}g)`} />
      <path d="M28.5 43V32l-4-5 4 2 3.5-3 3.5 3 4-2-4 5v11" stroke="#B5730C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity=".65" />
      <path d="M19.5 22c.5-5 3.4-8.7 8-10.3" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".8" />
      <rect x="23" y="44" width="18" height="5" rx="2.5" fill={`url(#${p}b)`} />
      <rect x="24.5" y="49.5" width="15" height="4.5" rx="2.25" fill={`url(#${p}b)`} />
      <path d="M28 54.5h8a4 4 0 0 1-8 0z" fill="#0F2150" />
      <rect x="25.5" y="45.2" width="7" height="1.4" rx=".7" fill="#fff" opacity=".4" />
    </Frame>
  )
}

/* ---------- Form: rezervasyon bilgileri ---------- */
export const FormArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}b`} from="#3F74D6" to="#142C66" />
        <Grad id={`${p}w`} from="#FFFFFF" to="#E3EAF4" vertical />
        <Grad id={`${p}k`} from="#F2F5F9" to="#A9B6C8" vertical />
        <Grad id={`${p}t`} from="#6FD0C3" to="#2E8F86" />
      </defs>
      <Shadow id={`${p}sh`} rx={18} />
      <rect x="12" y="9" width="40" height="46" rx="7" fill={`url(#${p}b)`} />
      <rect x="16.5" y="14.5" width="31" height="36" rx="4" fill={`url(#${p}w)`} />
      <rect x="23" y="5.5" width="18" height="10" rx="4" fill={`url(#${p}k)`} />
      <rect x="26" y="7.5" width="8" height="1.6" rx=".8" fill="#fff" opacity=".9" />
      <circle cx="23.5" cy="25" r="3.2" fill={`url(#${p}t)`} />
      <circle cx="23.5" cy="34" r="3.2" fill={`url(#${p}t)`} />
      <circle cx="23.5" cy="43" r="3.2" fill="#C9D4E3" />
      <g fill="#B4C2D6">
        <rect x="29.5" y="23.4" width="14" height="3.2" rx="1.6" />
        <rect x="29.5" y="32.4" width="11" height="3.2" rx="1.6" />
        <rect x="29.5" y="41.4" width="13" height="3.2" rx="1.6" />
      </g>
      <path d="M22 25l1.1 1.2 2-2.3M22 34l1.1 1.2 2-2.3" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </Frame>
  )
}

/* ---------- Konuşma balonları: rehberlik dili ---------- */
export const SpeechArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}b`} from="#4FA3E8" to="#1F4FA8" />
        <Grad id={`${p}c`} from="#FFC66B" to="#E8891A" />
      </defs>
      <Shadow id={`${p}sh`} rx={18} />
      <path d="M32 9h19a7 7 0 0 1 7 7v12a7 7 0 0 1-7 7h-1v7.5L42.5 35H32a7 7 0 0 1-7-7V16a7 7 0 0 1 7-7z" fill={`url(#${p}c)`} />
      <path d="M33 12.5h14" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".55" />
      <path d="M14 20h23a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8H24l-9 8v-8h-1a8 8 0 0 1-8-8V28a8 8 0 0 1 8-8z" fill={`url(#${p}b)`} />
      <path d="M11 29c.6-2.7 2-4.4 5-4.8" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".55" />
      <g fill="#fff">
        <circle cx="17" cy="34.5" r="2.7" />
        <circle cx="25.5" cy="34.5" r="2.7" />
        <circle cx="34" cy="34.5" r="2.7" />
      </g>
    </Frame>
  )
}

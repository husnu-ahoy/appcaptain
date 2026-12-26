import { Frame, Grad, Shadow, usePrefix, type TermsArt } from '@/components/listing/TermsArt'

/**
 * Forum kategorilerinin renkli, üç boyutlu görünümlü çizimleri (2026-12-26). TermsArt ailesinden:
 * aynı ızgara, aynı ışık, aynı lacivert, mavi, turuncu ve mercan tonları. "Genel Sohbet" oradaki SpeechArt'ı kullanır.
 */

/* ---------- Can simidi: tüm konular ---------- */
export const LifeRingArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}w`} from="#EDF3FA" to="#B9C9DE" vertical />
        <Grad id={`${p}r`} from="#FF8F72" to="#D2452B" />
      </defs>
      <Shadow id={`${p}sh`} rx={17} />
      <circle cx="33" cy="33" r="16.5" stroke="#9DB0C9" strokeWidth="13" />
      <circle cx="32" cy="31" r="16.5" stroke={`url(#${p}w)`} strokeWidth="13" />
      <circle cx="32" cy="31" r="16.5" stroke={`url(#${p}r)`} strokeWidth="13" strokeDasharray="12.96 12.96" strokeDashoffset="6.48" />
      <path d="M14.5 24.5c2-5.2 5.8-9 11-10.8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".75" />
      <circle cx="32" cy="31" r="10" stroke="#1B2A44" strokeWidth="1.2" opacity=".12" />
    </Frame>
  )
}

/* ---------- Motoryat: tekne kiralama ---------- */
export const YachtArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}h`} from="#3F74D6" to="#142C66" />
        <Grad id={`${p}w`} from="#FFFFFF" to="#D9E2EE" vertical />
        <Grad id={`${p}g`} from="#9FD6F3" to="#3E8FD0" />
        <Grad id={`${p}s`} from="#8FDCF2" to="#2FA6D6" vertical />
        <Grad id={`${p}k`} from="#FFC66B" to="#E8891A" />
      </defs>
      <Shadow id={`${p}sh`} rx={22} cy={59} />
      <path d="M27 22V9" stroke="#142C66" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M28 9.5l10 3.3-10 3.700z" fill={`url(#${p}k)`} />
      <path d="M20 21h16a4 4 0 0 1 3.2 1.6L44 29H17v-5a3 3 0 0 1 3-3z" fill={`url(#${p}w)`} />
      <path d="M21 23.5h13.5l3.6 5H21z" fill={`url(#${p}g)`} />
      <path d="M11 28h34a5 5 0 0 1 3.8 1.700L54 36H9v-6a2 2 0 0 1 2-2z" fill={`url(#${p}w)`} />
      <g fill={`url(#${p}g)`}>
        <rect x="14" y="30.5" width="8" height="4" rx="2" />
        <rect x="25" y="30.5" width="8" height="4" rx="2" />
        <rect x="36" y="30.5" width="8" height="4" rx="2" />
      </g>
      <path d="M5.5 36H60c-1.8 8-6.5 15-14 17H16C10 51.5 6.5 44 5.5 36z" fill={`url(#${p}h)`} />
      <path d="M7 40h51" stroke="#fff" strokeWidth="2" opacity=".85" />
      <path d="M4 50.5c4 0 4-2.5 8-2.5s4 2.5 8 2.5 4-2.5 8-2.5 4 2.5 8 2.5 4-2.5 8-2.5 4 2.5 8 2.5 4-2.5 8-2.5v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill={`url(#${p}s)`} />
      <path d="M12 51.3c3 .3 4.5 2 8 2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
    </Frame>
  )
}

/* ---------- Pusula: rotalar ve koylar ---------- */
export const CompassArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}k`} from="#FFD283" to="#DE7F14" />
        <Grad id={`${p}w`} from="#FFFFFF" to="#DCE6F2" vertical />
        <Grad id={`${p}r`} from="#FF8F72" to="#C93A22" />
        <Grad id={`${p}b`} from="#4FA3E8" to="#1F4FA8" />
      </defs>
      <Shadow id={`${p}sh`} rx={17} />
      <circle cx="32" cy="9" r="4.2" stroke="#DE7F14" strokeWidth="2.8" />
      <circle cx="33" cy="35.5" r="22" fill="#A9590A" />
      <circle cx="32" cy="34" r="22" fill={`url(#${p}k)`} />
      <circle cx="32" cy="34" r="16.5" fill={`url(#${p}w)`} />
      <path d="M32 20.5v3M32 44.5v3M18.5 34h3M42.5 34h3" stroke="#8FA3BF" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M42 24L35.3 37.3 28.7 30.700z" fill={`url(#${p}r)`} />
      <path d="M22 44l6.7-13.3 6.6 6.6z" fill={`url(#${p}b)`} />
      <circle cx="32" cy="34" r="2.3" fill="#fff" />
      <path d="M13.5 28.5c1.8-6 6-10.3 11.7-12.2" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" opacity=".7" />
    </Frame>
  )
}

/* ---------- Deniz gözlüğü ve şnorkel: deneyimler ---------- */
export const SnorkelArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}f`} from="#FF9A7C" to="#D2452B" />
        <Grad id={`${p}g`} from="#D6F1FC" to="#5DB4E4" />
        <Grad id={`${p}t`} from="#3F74D6" to="#142C66" />
      </defs>
      <Shadow id={`${p}sh`} rx={18} />
      <path d="M53 9v31c0 8-5 12.5-12 12.5h-6" stroke={`url(#${p}t)`} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M53 9v7" stroke="#F59A2C" strokeWidth="6.4" strokeLinecap="round" />
      <rect x="28" y="48" width="11" height="8.5" rx="4" fill="#142C66" />
      <path d="M13 17h28a8 8 0 0 1 8 8v8a9 9 0 0 1-9 9h-3.5c-2.5 0-4-1.3-5.2-3.3l-1.8-3c-1.2-2-3.8-2-5 0l-1.8 3C21.5 40.7 20 42 17.5 42H14a9 9 0 0 1-9-9v-8a8 8 0 0 1 8-8z" fill={`url(#${p}f)`} />
      <path d="M14 21.5h26a4.5 4.5 0 0 1 4.5 4.5v6.5a5 5 0 0 1-5 5h-2.3c-1.2 0-2-.6-2.6-1.6L32 31.8c-2.3-3.8-7.7-3.8-10 0l-2.6 4.100c-.6 1-1.4 1.6-2.6 1.6h-2.3a5 5 0 0 1-5-5V26a4.5 4.5 0 0 1 4.5-4.5z" fill={`url(#${p}g)`} />
      <path d="M13.5 31.5l6-7M18 32.5l5.5-6.5" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" opacity=".85" />
      <path d="M12 19.3h15" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".6" />
    </Frame>
  )
}

/* ---------- Kaptan şapkası: kaptan ve mürettebat ---------- */
export const CaptainHatArt: TermsArt = props => {
  const p = usePrefix()
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}w`} from="#FFFFFF" to="#CFDAE8" vertical />
        <Grad id={`${p}b`} from="#3764C4" to="#142C66" />
        <Grad id={`${p}k`} from="#FFD283" to="#DE7F14" />
        <Grad id={`${p}v`} from="#2B4580" to="#0C1836" vertical />
      </defs>
      <Shadow id={`${p}sh`} rx={19} />
      <path d="M32 9c13 0 26 5.5 26 14 0 5-5 8-9 11.5H15C11 31 6 28 6 23 6 14.5 19 9 32 9z" fill={`url(#${p}w)`} />
      <path d="M12.5 20.5C16 16 23 13.3 30 13" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M15 31.5c10-3 24-3 34 0V42c-10-3-24-3-34 0z" fill={`url(#${p}b)`} />
      <path d="M15 41c10-3 24-3 34 0 2.5 2 4 4.5 4 7.5-5 4-13 6-21 6s-16-2-21-6c0-3 1.5-5.5 4-7.5z" fill={`url(#${p}v)`} />
      <path d="M17.5 45.5c8-2.5 19-2.7 26-1" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".35" />
      <path d="M15.5 40.3c10-2.8 23-2.8 33 0" stroke={`url(#${p}k)`} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="32" cy="29" r="8" fill={`url(#${p}k)`} />
      <path d="M32 25.5v7.3M29.7 27.3h4.6M28.3 30.3c.4 2 1.8 2.9 3.7 2.900s3.3-.9 3.7-2.9" stroke="#142C66" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </Frame>
  )
}

/* ---------- Pervane: bakım ve teknik ---------- */
export const PropellerArt: TermsArt = props => {
  const p = usePrefix()
  const blade = 'M32 31C24 27 21.5 19 25 11.5c2-4.3 8.5-5.3 12-1.5 5 5.5 2.5 15-5 21z'
  return (
    <Frame {...props}>
      <defs>
        <Grad id={`${p}k`} from="#FFD283" to="#D97812" />
        <Grad id={`${p}b`} from="#4F82DE" to="#142C66" />
      </defs>
      <Shadow id={`${p}sh`} rx={18} />
      <g transform="translate(1.2 2)" fill="#9A5108">
        {[0, 120, 240].map(a => (
          <path key={a} d={blade} transform={`rotate(${a} 32 32)`} />
        ))}
      </g>
      {[0, 120, 240].map(a => (
        <g key={a} transform={`rotate(${a} 32 32)`}>
          <path d={blade} fill={`url(#${p}k)`} />
          <path d="M27.3 14.5c-1.5 4-.8 8 1.5 11" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" />
        </g>
      ))}
      <circle cx="32" cy="32" r="8" fill={`url(#${p}b)`} />
      <circle cx="32" cy="32" r="3.2" fill="#fff" opacity=".9" />
      <path d="M26.7 30c.6-1.8 1.8-3 3.5-3.6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".6" />
    </Frame>
  )
}

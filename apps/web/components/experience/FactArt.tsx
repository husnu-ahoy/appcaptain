import type { ComponentType } from 'react'

/**
 * Deneyim sayfasında başlığın altındaki bilgi satırlarının küçük renkli çizimleri: harita karesi
 * (buluşma noktası), saat (süre) ve grup. Düz ve yumuşak tonlu; gradyan, parlama yok. Hepsi Ahoy'a
 * özgü, 48 px ızgara.
 */

export interface FactArtProps {
  size?: number
}
export type FactArt = ComponentType<FactArtProps>

const NAVY = '#234A96'
const svg = (size: number) =>
  ({ width: size, height: size, viewBox: '0 0 48 48', fill: 'none', className: 'sh-xd-art', 'aria-hidden': true, focusable: false }) as const

/** Harita karesi ve iğne: buluşma noktası. */
export const MapTileArt: FactArt = ({ size = 44 }) => (
  <svg {...svg(size)}>
    <clipPath id="xd-map">
      <rect x="3" y="3" width="42" height="42" rx="12" />
    </clipPath>
    <g clipPath="url(#xd-map)">
      <rect x="3" y="3" width="42" height="42" fill="#E4EFDD" />
      <path d="M3 31c8-3 12 4 20 2s10-9 22-8v20H3z" fill="#C9E3F0" />
      <path d="M12 3v15l-9 5M12 18l15 4.5 6-19.5M27 22.5l18-3" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="16.5" y="6" width="9" height="7" rx="2" fill="#D5E6CB" />
    </g>
    <rect x="3.5" y="3.5" width="41" height="41" rx="11.5" stroke="#1B2A44" strokeOpacity=".07" />
    <ellipse cx="25" cy="30.5" rx="4.5" ry="1.4" fill="#1B2A44" opacity=".16" />
    <path d="M25 30c-4.4-4.9-6.8-8.3-6.8-11.4a6.8 6.8 0 0 1 13.6 0c0 3.1-2.4 6.5-6.8 11.4z" fill="#E0564B" />
    <circle cx="25" cy="18.5" r="2.5" fill="#fff" />
  </svg>
)

/** Saat: süre ve başlangıç saati. */
export const ClockArt: FactArt = ({ size = 44 }) => (
  <svg {...svg(size)}>
    <ellipse cx="24" cy="43" rx="11" ry="1.6" fill="#1B2A44" opacity=".1" />
    <path d="M14.5 37.5l-3 4M33.5 37.5l3 4" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />
    <path d="M9 9.5a6 6 0 0 1 8-3.5L10 13.5a6 6 0 0 1-1-4zM39 9.5a6 6 0 0 0-8-3.5l7 7.5a6 6 0 0 0 1-4z" fill="#E0564B" />
    <circle cx="24" cy="24" r="17" fill={NAVY} />
    <circle cx="24" cy="24" r="13.2" fill="#FBF8F3" />
    <path d="M24 13.5v1.8M24 32.7v1.8M13.5 24h1.8M32.7 24h1.8" stroke="#B9C3D3" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M24 17v7l4.8 3.2" stroke={NAVY} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="24" cy="24" r="1.7" fill="#E0564B" />
  </svg>
)

/** Üç kişi: grup büyüklüğü. */
export const GroupArt: FactArt = ({ size = 44 }) => (
  <svg {...svg(size)}>
    <ellipse cx="24" cy="42.5" rx="17" ry="1.6" fill="#1B2A44" opacity=".1" />
    <circle cx="10.5" cy="19" r="5" fill="#7FC3DD" />
    <path d="M2 40c0-7 3.6-11.5 8.5-11.5S19 33 19 40z" fill="#7FC3DD" />
    <circle cx="37.5" cy="19" r="5" fill="#8CC7B6" />
    <path d="M29 40c0-7 3.6-11.5 8.5-11.5S46 33 46 40z" fill="#8CC7B6" />
    <path d="M10.5 40c0-10.5 5.7-16.5 13.5-16.5S37.5 29.5 37.5 40z" fill="#fff" />
    <circle cx="24" cy="14.5" r="8" fill="#fff" />
    <circle cx="24" cy="14.5" r="6.5" fill={NAVY} />
    <path d="M12.5 40c0-9.2 4.8-14.5 11.5-14.5S35.5 30.8 35.5 40z" fill={NAVY} />
  </svg>
)

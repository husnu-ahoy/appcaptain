/**
 * "Yeni tekne" ekranındaki iki bölge kartının resimleri. Kendi çizimimiz, dosya
 * yüklemeden SVG olarak gelir; süs amaçlıdır (aria-hidden).
 */

const common = { viewBox: "0 0 160 160", "aria-hidden": true, focusable: false } as const;

/** Gün batımında Boğaz: kubbe, minareler, Kız Kulesi ve bir vapur. */
export function IstanbulArt({ className }: { className?: string }) {
  return (
    <svg {...common} className={className}>
      <defs>
        <linearGradient id="ist-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFC56E" />
          <stop offset="0.55" stopColor="#FF9A76" />
          <stop offset="1" stopColor="#F4688A" />
        </linearGradient>
        <linearGradient id="ist-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3B6FD4" />
          <stop offset="1" stopColor="#1F3F94" />
        </linearGradient>
        <clipPath id="ist-clip">
          <rect width="160" height="160" rx="36" />
        </clipPath>
      </defs>
      <g clipPath="url(#ist-clip)">
        <rect width="160" height="160" fill="url(#ist-sky)" />
        <circle cx="112" cy="70" r="24" fill="#FFF1C9" />
        <circle cx="112" cy="70" r="34" fill="#FFF1C9" opacity="0.28" />

        {/* Kıyı ve cami silueti */}
        <g fill="#4A2C7A">
          <path d="M0 108c14-10 30-14 46-13 12 1 20 5 30 6v15H0z" />
          <path d="M22 96a17 17 0 0 1 34 0z" />
          <rect x="20" y="94" width="38" height="10" rx="2" />
          <path d="M37 74h4l-1 8h-2z" />
          <rect x="11" y="62" width="4.5" height="42" rx="1.5" />
          <path d="M13.2 50 16 63h-5.5z" />
          <rect x="62" y="68" width="4.5" height="36" rx="1.5" />
          <path d="M64.2 56 67 69h-5.5z" />
          <rect x="9.5" y="76" width="7.5" height="2.6" rx="1.3" />
          <rect x="60.5" y="80" width="7.5" height="2.6" rx="1.3" />
        </g>

        <rect y="110" width="160" height="50" fill="url(#ist-sea)" />
        <rect x="96" y="111" width="32" height="3" rx="1.5" fill="#FFE2A6" opacity="0.75" />
        <rect x="102" y="118" width="20" height="2.6" rx="1.3" fill="#FFE2A6" opacity="0.5" />

        {/* Kız Kulesi */}
        <g>
          <path d="M118 112h30l-4 6h-22z" fill="#2A1C55" />
          <rect x="126" y="92" width="14" height="20" fill="#FFF6E5" />
          <rect x="130" y="98" width="2.6" height="5" rx="1.3" fill="#4A2C7A" />
          <rect x="134.4" y="98" width="2.6" height="5" rx="1.3" fill="#4A2C7A" />
          <path d="M124 92h18l-3-7h-12z" fill="#E94F64" />
          <rect x="131" y="74" width="4" height="11" fill="#FFF6E5" />
          <path d="M129.500 75 133 67l3.500 8z" fill="#E94F64" />
          <path d="M133 67V60" stroke="#2A1C55" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M133 60h7l-2 2.300 2 2.300h-7z" fill="#E94F64" />
        </g>

        {/* Vapur */}
        <g>
          <path d="M26 131h52l-7 11H33z" fill="#FFFFFF" />
          <rect x="36" y="122" width="30" height="9" rx="2" fill="#FFF6E5" />
          <rect x="40" y="125" width="4" height="3.4" rx="1" fill="#3B6FD4" />
          <rect x="47" y="125" width="4" height="3.4" rx="1" fill="#3B6FD4" />
          <rect x="54" y="125" width="4" height="3.4" rx="1" fill="#3B6FD4" />
          <rect x="48" y="113" width="6" height="9" rx="1.500" fill="#E94F64" />
          <path d="M26 131h52l-1.500 2.400H27.500z" fill="#E94F64" />
        </g>

        <g stroke="#FFFFFF" strokeWidth="2.200" strokeLinecap="round" fill="none" opacity="0.6">
          <path d="M8 148c5-3 9-3 14 0s9 3 14 0" />
          <path d="M92 146c5-3 9-3 14 0s9 3 14 0 9-3 14 0" />
        </g>
        <g stroke="#4A2C7A" strokeWidth="1.800" strokeLinecap="round" fill="none">
          <path d="M80 38c3-3 5-3 7 0 2-3 4-3 7 0" />
          <path d="M60 28c2-2 3.500-2 5 0 1.500-2 3-2 5 0" />
        </g>
      </g>
    </svg>
  );
}

/** Turkuaz bir koy: çamlı burun, kumsal, güneş ve yelkenli. */
export function CoastArt({ className }: { className?: string }) {
  return (
    <svg {...common} className={className}>
      <defs>
        <linearGradient id="cst-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7FD3F7" />
          <stop offset="1" stopColor="#D9F4FF" />
        </linearGradient>
        <linearGradient id="cst-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2FD0C8" />
          <stop offset="1" stopColor="#0E86B8" />
        </linearGradient>
        <clipPath id="cst-clip">
          <rect width="160" height="160" rx="36" />
        </clipPath>
      </defs>
      <g clipPath="url(#cst-clip)">
        <rect width="160" height="160" fill="url(#cst-sky)" />
        <circle cx="122" cy="38" r="17" fill="#FFD23F" />
        <circle cx="122" cy="38" r="26" fill="#FFD23F" opacity="0.25" />
        <g fill="#FFFFFF" opacity="0.9">
          <rect x="18" y="30" width="34" height="9" rx="4.500" />
          <rect x="28" y="24" width="18" height="9" rx="4.500" />
        </g>

        {/* Uzak dağlar */}
        <path d="M0 92c18-16 34-22 50-14 12-12 30-14 44-2 16-10 40-8 66 12v12H0z" fill="#8FD6C1" />

        <rect y="96" width="160" height="64" fill="url(#cst-sea)" />

        {/* Çamlı burun ve kumsal */}
        <path d="M0 84c16-6 34-4 46 6 8 6 12 12 22 16-8 6-24 8-40 6-12-1-22-4-28-8z" fill="#2F9E6B" />
        <path d="M0 104c10 5 26 9 44 9 12 0 20-2 26-6 4 5-2 12-18 15-20 4-40 1-52-6z" fill="#F7DFA8" />
        <g>
          <rect x="20" y="70" width="3.600" height="16" rx="1.500" fill="#7A4B2A" />
          <path d="M21.800 46 33 72H10.600z" fill="#1F7A52" />
          <path d="M21.800 56 31 76H12.600z" fill="#249060" />
          <rect x="41" y="80" width="3" height="12" rx="1.400" fill="#7A4B2A" />
          <path d="M42.500 62 51 82H34z" fill="#1F7A52" />
        </g>

        {/* Yelkenli */}
        <g>
          <path d="M92 124h50l-8 12H99z" fill="#FFFFFF" />
          <path d="M92 124h50l-1.600 2.600H93.400z" fill="#FF7A59" />
          <path d="M116 78v46" stroke="#5B4636" strokeWidth="2.400" strokeLinecap="round" />
          <path d="M119 82c14 10 20 22 22 38h-22z" fill="#FFFFFF" />
          <path d="M113 88c-9 8-14 18-15 32h15z" fill="#FFE9D6" />
          <path d="M116 78h8l-2.400 2.600 2.400 2.600h-8z" fill="#FF7A59" />
        </g>

        <g stroke="#FFFFFF" strokeWidth="2.200" strokeLinecap="round" fill="none" opacity="0.65">
          <path d="M60 146c5-3 9-3 14 0s9 3 14 0" />
          <path d="M112 150c5-3 9-3 14 0s9 3 14 0" />
          <path d="M70 118c4-2.400 7-2.400 11 0" />
        </g>
      </g>
    </svg>
  );
}

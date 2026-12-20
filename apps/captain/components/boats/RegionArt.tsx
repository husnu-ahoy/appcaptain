/**
 * "Yeni tekne" ekranındaki iki bölge kartının resimleri: beyaz zemin üzerinde duran,
 * ışık ve gölgeyle hacim verilmiş tek birer nesne. Kendi çizimimiz, dosya yüklemeden
 * SVG olarak gelir; süs amaçlıdır (aria-hidden).
 */

const common = { viewBox: "0 0 200 200", "aria-hidden": true, focusable: false } as const;

/** İstanbul: kayalığın üstünde Kız Kulesi. */
export function IstanbulArt({ className }: { className?: string }) {
  return (
    <svg {...common} className={className}>
      <defs>
        <radialGradient id="ist-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#0B1F4B" stopOpacity="0.32" />
          <stop offset="1" stopColor="#0B1F4B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ist-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5FB6E8" />
          <stop offset="1" stopColor="#2F6FC7" />
        </linearGradient>
        <linearGradient id="ist-rock" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B9B3A8" />
          <stop offset="0.55" stopColor="#8D877C" />
          <stop offset="1" stopColor="#5F5A52" />
        </linearGradient>
        {/* Soldan ışık alan duvar: açık krem → gölgeli taş. */}
        <linearGradient id="ist-wall" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFDF6" />
          <stop offset="0.5" stopColor="#F4EBDA" />
          <stop offset="1" stopColor="#C9B99E" />
        </linearGradient>
        <linearGradient id="ist-tower" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E9DFCB" />
          <stop offset="0.3" stopColor="#FFFEF9" />
          <stop offset="0.68" stopColor="#EADDC6" />
          <stop offset="1" stopColor="#B9A688" />
        </linearGradient>
        <linearGradient id="ist-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F08A5B" />
          <stop offset="0.5" stopColor="#D9623A" />
          <stop offset="1" stopColor="#A8401F" />
        </linearGradient>
        <linearGradient id="ist-dome" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#56657F" />
          <stop offset="0.32" stopColor="#8E9DB6" />
          <stop offset="0.62" stopColor="#4B5A75" />
          <stop offset="1" stopColor="#2B3650" />
        </linearGradient>
        <linearGradient id="ist-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#34496F" />
          <stop offset="1" stopColor="#16223D" />
        </linearGradient>
      </defs>

      {/* Zemin gölgesi ve deniz */}
      <ellipse cx="100" cy="178" rx="78" ry="13" fill="url(#ist-shadow)" />
      <ellipse cx="100" cy="168" rx="74" ry="15" fill="url(#ist-sea)" />
      <path d="M40 168c7-3 13-3 20 0m78 3c7-3 13-3 20 0M72 178c7-2.5 12-2.5 18 0" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />

      {/* Kayalık */}
      <path d="M38 164c2-10 9-17 20-19 6-6 16-9 27-8h34c12 0 21 4 27 10 9 2 15 8 17 17-18 8-108 8-125 0z" fill="url(#ist-rock)" />
      <path d="M48 160c5-7 12-10 20-11M132 148c8 1 14 4 19 10" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.35" />

      {/* Alt yapı ve kiremit çatısı */}
      <path d="M54 118h92v32H54z" fill="url(#ist-wall)" />
      <path d="M54 146h92v4H54z" fill="#8F7F66" opacity="0.5" />
      <path d="M46 119 66 99h68l20 20z" fill="url(#ist-tile)" />
      <path d="M46 119h108v4H46z" fill="#8E3316" opacity="0.6" />
      <path d="M66 99h68" stroke="#FFC6A3" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      {[64, 78, 122, 136].map((x) => (
        <path key={x} d={`M${x - 4} 146v-11a4 4 0 0 1 8 0v11z`} fill="url(#ist-glass)" />
      ))}
      <path d="M93 150v-14a7 7 0 0 1 14 0v14z" fill="#6B4A2E" />
      <path d="M95.5 150v-13.500a4.5 4.5 0 0 1 4.5-4.500v18z" fill="#8A6240" />

      {/* Kule gövdesi */}
      <path d="M82 104V70h36v34z" fill="url(#ist-tower)" />
      <ellipse cx="100" cy="104" rx="18" ry="3" fill="#B9A688" opacity="0.55" />
      {/* Balkon */}
      <path d="M76 70h48v5H76z" fill="#FFFEF9" />
      <path d="M76 75h48v2.500H76z" fill="#A9987C" opacity="0.7" />
      <path d="M77 70V61h46v9M77 61h46" fill="none" stroke="#3A4763" strokeWidth="1.6" strokeLinecap="round" />
      {[84, 92, 100, 108, 116].map((x) => (
        <path key={x} d={`M${x} 61v9`} stroke="#3A4763" strokeWidth="1.3" />
      ))}
      {[91, 109].map((x) => (
        <path key={x} d={`M${x - 3.5} 96V85a3.5 3.5 0 0 1 7 0v11z`} fill="url(#ist-glass)" />
      ))}

      {/* Üst kat ve kubbe */}
      <path d="M86 61V46h28v15z" fill="url(#ist-tower)" />
      <path d="M96.5 59V52a3.5 3.5 0 0 1 7 0v7z" fill="url(#ist-glass)" />
      <path d="M80 47c2-13 9-21 20-25 11 4 18 12 20 25z" fill="url(#ist-dome)" />
      <path d="M80 47h40v3H80z" fill="#1F2940" opacity="0.55" />
      <path d="M89 42c2-8 5-13 10-16" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
      {/* Alem ve bayrak */}
      <path d="M100 22V6" stroke="#2B3650" strokeWidth="2" strokeLinecap="round" />
      <circle cx="100" cy="21" r="2.6" fill="#E9C46A" />
      <path d="M101 7c6-2 9 2 15 0v9c-6 2-9-2-15 0z" fill="#E63946" />
    </svg>
  );
}

/** Ege ve Akdeniz: turkuaz suda ahşap bir yelkenli. */
export function CoastArt({ className }: { className?: string }) {
  return (
    <svg {...common} className={className}>
      <defs>
        <radialGradient id="cst-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#0B1F4B" stopOpacity="0.3" />
          <stop offset="1" stopColor="#0B1F4B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cst-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5EE0D6" />
          <stop offset="1" stopColor="#12A4B8" />
        </linearGradient>
        <linearGradient id="cst-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C98A4B" />
          <stop offset="0.55" stopColor="#9C5F2C" />
          <stop offset="1" stopColor="#6B3D1A" />
        </linearGradient>
        <linearGradient id="cst-main" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#F4F1EA" />
          <stop offset="1" stopColor="#D8D2C4" />
        </linearGradient>
        <linearGradient id="cst-jib" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#FFF4DC" />
          <stop offset="0.6" stopColor="#FBE3B4" />
          <stop offset="1" stopColor="#E7C083" />
        </linearGradient>
        <linearGradient id="cst-mast" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B77A42" />
          <stop offset="1" stopColor="#6B3D1A" />
        </linearGradient>
        <linearGradient id="cst-cabin" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D5DDE8" />
        </linearGradient>
      </defs>

      {/* Zemin gölgesi ve deniz */}
      <ellipse cx="100" cy="182" rx="80" ry="11" fill="url(#cst-shadow)" />
      <ellipse cx="100" cy="166" rx="78" ry="17" fill="url(#cst-sea)" />

      {/* Direk */}
      <path d="M98 20h4.500v118H98z" fill="url(#cst-mast)" />

      {/* Ana yelken (sağ) ve flok (sol) */}
      <path d="M106 28c30 24 46 54 50 92-18 3-34 3-50 1z" fill="url(#cst-main)" />
      <path d="M106 58c15 3 27 9 37 18M106 90c19 2 35 7 47 15" fill="none" stroke="#C9C2B2" strokeWidth="1.4" opacity="0.9" />
      <path d="M109 36c22 22 35 46 40 76" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <path d="M94 34C70 58 54 86 48 120c16 2.5 31 2.5 46 0z" fill="url(#cst-jib)" />
      <path d="M94 70c-14 4-25 11-33 20" fill="none" stroke="#D9B271" strokeWidth="1.4" opacity="0.9" />

      {/* Flama */}
      <path d="M102.5 20c7-3 11 1 18-2v9c-7 3-11-1-18 2z" fill="#FF6B4A" />

      {/* Kamara */}
      <path d="M84 128h42a5 5 0 0 1 5 5v8H80v-9a4 4 0 0 1 4-4z" fill="url(#cst-cabin)" />
      {[88, 101, 114].map((x) => (
        <rect key={x} x={x} y="131.5" width="9" height="6" rx="2" fill="#27456F" />
      ))}

      {/* Tekne gövdesi */}
      <path d="M30 138h140c-3 16-13 27-30 30H64c-18-3-30-13-34-30z" fill="url(#cst-hull)" />
      <path d="M30 138h140l-1.2 5H31.200z" fill="#FFFDF6" />
      <path d="M36 150h128M44 159h112" fill="none" stroke="#5A3214" strokeWidth="1.3" opacity="0.5" />
      <path d="M40 146c16 3 40 4 60 4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.25" />

      {/* Köpük ve dalga */}
      <path d="M24 170c10-6 20-6 30 0s20 6 30 0 20-6 30 0 20 6 30 0 20-6 30 0c-8 9-30 14-74 14s-68-5-76-14z" fill="url(#cst-sea)" />
      <path d="M28 170c9-5 17-5 26 0s20 6 30 0 20-6 30 0 20 6 30 0 18-5 26-1" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
      <path d="M60 180c7-2.5 12-2.5 19 0m30 1c7-2.5 12-2.5 19 0" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/**
 * AhoyBoat maskotu, kaptan şapkalı yunus: el sallar, megafonla seslenir.
 * Sitedeki çizimin (apps/web/components/sh/DolphinMascot.tsx, "wave" hali) panel kopyası;
 * çizgiler ve renkler oradakiyle aynı kalmalı. Renkler logodaki gibi çizime ait (token değil).
 * Süs görseldir (aria-hidden); boyut `className` ile verilir (kare kutu). Hareket: packages/ui/src/panel/ds.css (.cp-dm-*).
 */
const NAVY = "#0C2C45";
const TQ = "#00B4D8";

const BODY =
  "M284 124C272 118 252 114 234 114C232 92 214 74 190 70C158 64 130 80 118 108C104 140 100 180 102 220C104 262 116 300 134 330C142 344 156 350 166 342C176 334 184 318 194 300C214 268 236 236 242 200C246 176 244 156 240 144C254 144 270 140 282 134C288 131 288 126 284 124Z";

export function DolphinMascot({ className }: { className?: string }) {
  return (
    <svg
      className={`cp-dm${className ? ` ${className}` : ""}`}
      viewBox="0 0 400 400"
      fill="none"
      stroke={NAVY}
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {/* arkadaki turkuaz yay */}
      <path d="M24 250V178a108 108 0 0 1 216 0v72z" fill={TQ} stroke="none" />
      {/* havaya kalkmış yüzgeç (sallanır) */}
      <g className="cp-dm-wave">
        <path d="M124 140C104 122 84 98 72 74c-5-10 3-19 13-13 19 12 37 34 53 58" fill="#fff" />
        <path d="M58 70c-6-6-8-14-4-20M67 57c-2-8 2-14 8-16" strokeWidth="2.6" />
      </g>
      {/* kuyruk, sırt yüzgeci, gövde, göğüs çizgisi */}
      <path d="M146 334c-14 12-34 20-60 22 12 16 40 20 62 8 6 18 30 30 56 30-6-20-22-38-42-50" fill="#fff" />
      <path d="M103 190c-22 4-40 16-54 36 22 2 40-4 56-16" fill="#fff" />
      <path d={BODY} fill="#fff" />
      <path d="M238 148C220 180 206 226 196 270C192 290 186 306 178 320" strokeWidth="2.6" />
      {/* gülümseme ve göz */}
      <path d="M281 135C266 141 249 144 233 141c-4-1-6-3-7-6" />
      <path d="M207 121c5-6 13-6 18 0" />
      {/* çapa armalı kaptan şapkası */}
      <path d="M138 92c-7-26 10-48 42-52 31-4 56 11 56 34 0 5-1 9-2 13" fill="#fff" />
      <path d="M130 96c36-12 76-16 106-12 16 2 26 6 26 12-14 4-32 4-48 2-28-2-56 0-84 6z" fill={NAVY} />
      <circle cx="186" cy="52" r="3.4" strokeWidth="2.4" />
      <path d="M186 56v13M179 64c3 5 11 5 14 0" strokeWidth="2.4" />
      {/* megafon ve tutan yüzgeç */}
      <path d="M228 226l88 36c14 18 10 42-12 54l-82-72z" fill={NAVY} />
      <path d="M302 288c5 7 6 16 3 23" stroke="#fff" strokeWidth="2.4" />
      <circle cx="224" cy="235" r="9" fill={NAVY} />
      <path d="M236 202c12 10 22 24 26 42-10 8-24 6-32-4" fill="#fff" />
      <path d="M332 262c8 3 14 9 17 17M334 290c10 1 18 5 23 11M326 318c8 2 14 7 17 13" strokeWidth="2.6" />
    </svg>
  );
}

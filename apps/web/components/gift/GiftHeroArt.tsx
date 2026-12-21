/**
 * /hediye-karti üst bandındaki çizgi illüstrasyonlar (kendi çizimimiz: yelkenli, martı,
 * güneş, çapa, deniz feneri, pusula, can simidi, adacık, hediye). Beyaz kontur, lacivert zemin.
 */
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function GiftHeroArtLeft() {
  return (
    <svg className="sh-gc-art sh-gc-art--left" viewBox="0 0 560 320" aria-hidden="true" {...stroke}>
      {/* güneş */}
      <circle cx="92" cy="78" r="26" />
      <path d="M92 24v14M92 118v14M38 78h14M132 78h14M54 40l10 10M120 106l10 10M130 40l-10 10M64 106l-10 10" />
      {/* martılar */}
      <path d="M220 48c10-10 22-10 30 0 8-10 20-10 30 0M300 86c8-8 18-8 24 0 6-8 16-8 24 0" />
      {/* yelkenli */}
      <path d="M190 236h130l-16 28H206z" />
      <path d="M254 108v128M254 118c44 24 60 62 60 118M254 128c-40 20-56 56-60 108h60" />
      {/* bayrak */}
      <path d="M254 108l22 8-22 8" />
      {/* dalgalar */}
      <path d="M20 296c20-14 40-14 60 0s40 14 60 0 40-14 60 0 40 14 60 0 40-14 60 0 40 14 60 0 40-14 60 0 40 14 60 0" />
      {/* çapa */}
      <circle cx="430" cy="92" r="10" />
      <path d="M430 102v96M400 134h60M386 176c6 26 22 40 44 44 22-4 38-18 44-44M386 176l-14 10M474 176l14 10" />
      {/* bilet / hediye kartı */}
      <path d="M470 226l64 22-18 54-64-22a10 10 0 0 0 4-20l6-18a10 10 0 0 0 8-16z" />
      <path d="M500 250l26 10M494 266l26 10" />
      {/* yıldızlar */}
      <path d="M170 120l4 10 10 4-10 4-4 10-4-10-10-4 10-4zM356 40l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
    </svg>
  )
}

export function GiftHeroArtRight() {
  return (
    <svg className="sh-gc-art sh-gc-art--right" viewBox="0 0 560 320" aria-hidden="true" {...stroke}>
      {/* deniz feneri */}
      <path d="M118 262l16-150h40l16 150zM124 160h56M120 198h64M130 112h48v-26l-24-18-24 18z" />
      <path d="M160 126v22M96 70l-16-8M224 70l16-8M100 100l-16 4M220 100l16 4" />
      {/* pusula */}
      <circle cx="316" cy="92" r="40" />
      <circle cx="316" cy="92" r="6" />
      <path d="M316 60l12 26-12 38-12-38zM284 92h8M340 92h8M316 44v6M316 134v6" />
      {/* can simidi */}
      <circle cx="446" cy="138" r="40" />
      <circle cx="446" cy="138" r="18" />
      <path d="M446 98v22M446 156v22M406 138h22M464 138h22" />
      {/* adacık + palmiye */}
      <path d="M250 262c18-16 48-16 70-2M284 246v-56M284 190c-16-16-36-16-48-6 14-2 32 4 48 16M284 190c16-16 36-16 48-6-14-2-32 4-48 16M284 190c-4-20 2-36 14-44-2 14 0 28-10 44" />
      {/* hediye */}
      <path d="M420 226h96v56h-96zM412 206h112v20H412zM468 206v76M468 206c-14-18-30-18-30-6 0 10 14 10 30 6zM468 206c14-18 30-18 30-6 0 10-14 10-30 6z" />
      {/* dalgalar */}
      <path d="M20 296c20-14 40-14 60 0s40 14 60 0 40-14 60 0 40 14 60 0 40-14 60 0 40 14 60 0 40-14 60 0 40 14 60 0" />
      {/* martı + yıldız */}
      <path d="M40 60c10-10 22-10 30 0 8-10 20-10 30 0M60 180l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" />
    </svg>
  )
}

import Image from 'next/image'

/**
 * Ahoy Boat logosu: marka kitinin kendi dosyaları (public/brand; 2026-12-18 "B revizyonu" — eğik pill).
 * Açık tonlu yatay dosya kitte yok: yatay logonun "boat" harfleri beyaza çevrilmiş türevidir (kitin reversed sürümüyle aynı mantık).
 * Boyut `font-size` ile ölçeklenir (ahoy.css `.sh-logo-*`); yatay logonun kutu yüksekliği önceki
 * logoyla aynıdır (1.317em), bu yüzden header, footer ve kartlarda yerleşim kaymaz.
 * `tone="light"`: koyu zeminler için ("boat" beyaz). `stacked`: alt alta logo (yuvarlak alanlar için).
 */
const FILES = {
  brand: { src: '/brand/ahoy-boat-horizontal.png', width: 1894, height: 469 },
  light: { src: '/brand/ahoy-boat-horizontal-light.png', width: 1894, height: 469 },
  stacked: { src: '/brand/ahoy-boat-primary.png', width: 1244, height: 897 },
} as const

export function Logo({
  className = '',
  tone = 'brand',
  stacked = false,
  priority = false,
}: {
  className?: string
  tone?: 'brand' | 'light'
  stacked?: boolean
  /** Sayfanın üstündeki logo için: ilk boyamada hazır olsun. */
  priority?: boolean
}) {
  const file = stacked ? FILES.stacked : FILES[tone]
  return (
    <span className={`sh-logo sh-logo--${tone}${stacked ? ' sh-logo--stacked' : ''} ${className}`}>
      <Image
        className="sh-logo-img"
        src={file.src}
        alt="Ahoy Boat"
        width={file.width}
        height={file.height}
        sizes={stacked ? '320px' : '240px'}
        priority={priority}
      />
    </span>
  )
}

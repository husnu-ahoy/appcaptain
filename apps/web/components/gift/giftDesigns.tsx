import Image from 'next/image'
import type { ReactNode } from 'react'

/**
 * Hediye kartı görünümleri (2026-12-22): kendi fotoğraflarımız + köşede beyaz "ahoy!" hapı;
 * dördüncüsü fotoğrafın sağında turkuaz kıvrımlı panel. Kimlikler API ile aynı
 * (apps/api gift-card.controller.ts GIFT_CARD_DESIGNS); seçilen tasarım talebe yazılır.
 */
export const GIFT_DESIGNS = [
  { id: 'koylar', label: 'Koylar', src: '/home/promo-gocek-koylar.webp', pos: '50% 55%' },
  { id: 'gun-batimi', label: 'Gün batımı', src: '/pages/hakkimizda/gun-batimi.webp', pos: '50% 62%' },
  { id: 'bogaz', label: 'Boğaz', src: '/home/hero-istanbul-bogaz.webp', pos: '58% 60%' },
  { id: 'turkuaz', label: 'AhoyBoat turkuaz', src: '/pages/sailboat.webp', pos: '30% 55%', panel: true },
] as const

export type GiftDesignId = (typeof GIFT_DESIGNS)[number]['id']

export const giftDesign = (id: GiftDesignId) => GIFT_DESIGNS.find(d => d.id === id) ?? GIFT_DESIGNS[0]

/** Kartın kendisi: seçim ızgarasında ve ön izlemede aynı görünüm. `children` kartın üstüne yazılanlar (ön izlemede tutar). */
export function GiftDesignCard({ id, sizes, children }: { id: GiftDesignId; sizes: string; children?: ReactNode }) {
  const d = giftDesign(id)
  return (
    <span className={`sh-gc-card${'panel' in d ? ' sh-gc-card--panel' : ''}`}>
      <Image src={d.src} alt="" fill sizes={sizes} style={{ objectPosition: d.pos }} />
      {'panel' in d && (
        <svg className="sh-gc-card-panel" viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M246 300C304 252 318 160 356 92C378 52 398 22 420 0H500V300Z" fill="#fff" />
          <path d="M268 300C326 252 340 160 378 92C400 52 420 22 442 0H500V300Z" fill="#00B4D8" />
        </svg>
      )}
      {children}
      <Image className="sh-gc-card-mark" src="/gift/ahoy-mark-white.png" alt="" width={640} height={281} sizes="160px" />
    </span>
  )
}

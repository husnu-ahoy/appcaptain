import Image from 'next/image'
import { useTranslations } from 'next-intl'
import type { LabelSide, SeaRoute } from '@/lib/routes'

/**
 * Rotanın haritası: ana sayfadaki haritayla aynı çizim ve aynı "ahoy!" yer işaretleri (sh-hmap-place), üstünde
 * noktalı deniz yolu. `size` etiketlerin yönünü seçer: küçük haritada sığmayan adlar yalnız nokta olur, seçilince açılır.
 */
export default function RouteMap({
  route,
  size,
  active = null,
  onSelect,
  className = '',
}: {
  route: SeaRoute
  size: 'wide' | 'small'
  active?: number | null
  onSelect?: (i: number) => void
  className?: string
}) {
  const t = useTranslations('routes')
  const Tag = onSelect ? 'button' : 'span'
  return (
    <div className={`sh-rt-map sh-rt-map--${size} ${className}`} {...(onSelect ? {} : { 'aria-hidden': true })}>
      <Image src={`/rotalar/${route.slug}-harita.webp`} alt="" fill sizes={size === 'wide' ? '800px' : '400px'} />
      <svg viewBox="0 0 800 600" aria-hidden="true">
        <path d={route.path} />
      </svg>
      {route.stops.map((s, i) => {
        const [x, y] = route.points[i]!
        const on = active === i
        const side: LabelSide | null = route[size][i] ?? (on ? (x! > 480 ? 'left' : 'right') : null)
        return (
          <Tag
            key={s.name}
            className={`${side ? `sh-hmap-place sh-hmap-place--${side}` : 'sh-rt-dot'}${on ? ' is-active' : ''}`}
            style={{ left: `${x! / 8}%`, top: `${y! / 6}%` }}
            {...(onSelect ? { type: 'button' as const, 'aria-pressed': on, 'aria-label': t('stop', { i: i + 1, name: s.name }), onClick: () => onSelect(i) } : {})}
          >
            {side && (
              <>
                <Image src="/brand/ahoy-mark.png" alt="" width={1244} height={547} sizes="40px" />
                <span>{s.name}</span>
              </>
            )}
          </Tag>
        )
      })}
      <small className="sh-hmap-credit">{size === 'wide' ? t('openstreetmapContributors') : '© OpenStreetMap'}</small>
    </div>
  )
}

/**
 * Tekne arama filtrelerinde kiralama türü ikonları (lucide). Tekne tipleri çizimli kartlardır
 * (BoatTypeArt.tsx); imkanlar ilan sayfasının ikonlarını (components/listing/featureIcons) kullanır.
 */
import type { ComponentType } from 'react'
import { CalendarDays, Clock, Moon, Sun, type LucideIcon } from 'lucide-react'

export type FilterIcon = ComponentType<{ size?: number; className?: string }>

function lucide(Icon: LucideIcon, name: string): FilterIcon {
  const C = ({ size = 18, className }: { size?: number; className?: string }) => (
    <Icon size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
  )
  C.displayName = name
  return C
}

export const MODEL_ICONS: Record<string, FilterIcon> = {
  hourly: lucide(Clock, 'Hourly'),
  daily: lucide(Sun, 'Daily'),
  overnight: lucide(Moon, 'Overnight'),
  weekly_charter: lucide(CalendarDays, 'Weekly'),
}

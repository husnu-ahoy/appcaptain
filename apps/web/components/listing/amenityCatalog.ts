import { boatText, type BoatText } from '@/lib/boatFormat'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { AMENITY_ICONS, DEFAULT_AMENITY_ICON, type FeatureIcon } from './featureIcons'

/** Olanağın adı (dil dosyası: boat.amenities, katalog: packages/database/seeds); ikonlar featureIcons.tsx içinde. */
export const amenityLabel = (key: string, t: BoatText, fallback: string): string => boatText(t, `amenities.${key}`) ?? fallback

const CATEGORY_ORDER = ['interior_equipment', 'kitchen_equipment', 'deck', 'entertainment', 'navigation', 'security', 'safety', 'other_amenities']

export interface AmenityItem {
  key: string
  label: string
  icon: FeatureIcon
  isExtra: boolean
  price: string | null
}

export interface AmenityGroup {
  key: string
  title: string
  items: AmenityItem[]
}

interface RawAmenity {
  key: string
  label: string
  category: string
  isIncluded: boolean
  isExtra: boolean
  extraPrice: number | null
  currency: string | null
}

export function groupAmenities(raw: RawAmenity[], t: BoatText, locale: Locale): AmenityGroup[] {
  const groups = new globalThis.Map<string, AmenityItem[]>()
  for (const a of raw) {
    if (!a.isIncluded && !a.isExtra) continue
    const item: AmenityItem = {
      key: a.key,
      label: amenityLabel(a.key, t, a.label),
      icon: AMENITY_ICONS[a.key] ?? DEFAULT_AMENITY_ICON,
      isExtra: a.isExtra,
      price:
        a.isExtra && a.extraPrice != null
          ? `+${a.extraPrice.toLocaleString(INTL_LOCALE[locale])} ${a.currency === 'TRY' ? '₺' : a.currency === 'EUR' ? '€' : (a.currency ?? '')}`.trim()
          : null,
    }
    const list = groups.get(a.category) ?? []
    list.push(item)
    groups.set(a.category, list)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (CATEGORY_ORDER.indexOf(a) + 99) % 99 - (CATEGORY_ORDER.indexOf(b) + 99) % 99)
    .map(([key, items]) => ({
      key,
      title: boatText(t, `amenityGroups.${key}`) ?? key.replace(/_/g, ' '),
      items: items.sort((x, y) => Number(x.isExtra) - Number(y.isExtra)),
    }))
}

/**
 * Teknede yoksa "Mevcut olmayan imkanlar" altında üstü çizili gösterilecek
 * önemli imkanlar — önem sırasıyla (güvenlik ekipmanları başta).
 */
const KEY_AMENITIES = [
  'life_jackets',
  'first_aid_kit',
  'wi_fi',
  'air_conditioning',
  'hot_water',
  'shower',
  'fridge',
  'towels',
  'kitchen_utensils',
  'bimini',
  'swim_platform',
  'bathing_ladder',
  'audio_system_hoparlor',
  'dinghy',
]

/** Güvenlik ekipmanları: yoksa "kaptana sor" notu da gösterilir. */
const SAFETY_AMENITIES = new Set(['life_jackets', 'first_aid_kit', 'life_raft', 'life_belts'])

export interface MissingAmenity {
  key: string
  label: string
  icon: FeatureIcon
  safety: boolean
}

export function missingAmenities(raw: RawAmenity[], t: BoatText): MissingAmenity[] {
  const have = new Set(raw.filter(a => a.isIncluded || a.isExtra).map(a => a.key))
  return KEY_AMENITIES.filter(k => !have.has(k)).map(k => ({
    key: k,
    label: amenityLabel(k, t, k),
    icon: AMENITY_ICONS[k] ?? DEFAULT_AMENITY_ICON,
    safety: SAFETY_AMENITIES.has(k),
  }))
}


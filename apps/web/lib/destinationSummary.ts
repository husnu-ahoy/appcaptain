import { ablativeSuffixForNumber } from '@ahoy/shared'
import type { PublicBoatSummary } from './api'
import { boatTypeLabel, formatMoney } from './boatFormat'

/**
 * Live lines for a destination page's header, from the boats in its area.
 * Both are empty when the area has no boats, so the page shows nothing then.
 */

/** "₺950'den başlayan fiyatlarla": the lowest starting price, in the currency most of the prices use. */
export function startingPriceLine(boats: PublicBoatSummary[]): string | null {
  const byCurrency = new Map<string, number[]>()
  for (const p of boats.flatMap(b => b.pricing)) {
    if (!(p.price > 0)) continue
    byCurrency.set(p.currency, [...(byCurrency.get(p.currency) ?? []), p.price])
  }
  const [currency, prices] =
    [...byCurrency.entries()].sort((a, b) => b[1].length - a[1].length || (a[0] === 'TRY' ? -1 : b[0] === 'TRY' ? 1 : 0))[0] ?? []
  if (!currency || !prices?.length) return null
  const lowest = Math.round(Math.min(...prices))
  return `${formatMoney(lowest, currency)}'${ablativeSuffixForNumber(lowest)} başlayan fiyatlarla`
}

export interface BoatTypeCount {
  key: string
  label: string
  count: number
}

/** The area's boats by type, most first: Motoryat (3), Yelkenli (1). */
export function boatTypeCounts(boats: PublicBoatSummary[]): BoatTypeCount[] {
  const counts = new Map<string, BoatTypeCount>()
  for (const b of boats) {
    if (!b.boatType) continue
    const cur = counts.get(b.boatType.key)
    counts.set(b.boatType.key, {
      key: b.boatType.key,
      label: boatTypeLabel(b.boatType) ?? b.boatType.label,
      count: (cur?.count ?? 0) + 1,
    })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'))
}

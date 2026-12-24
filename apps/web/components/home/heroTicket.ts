import { ExperienceCategory, ExperiencePricingType } from '@ahoy/shared'
import type { Locale } from '@/i18n/config'
import { money, type ExperienceCard } from '@/lib/experienceFormat'

/** Hero fotoğraf kartındaki bilet fiyatı. */
export interface HeroTicket {
  /** En ucuz kişi başı gün batımı turunun başlangıç fiyatı ("₺1.450"); tur yoksa null. */
  price: string | null
  /** Fiyat örnek deneyimlerden geliyor (yayında gerçek deneyim yok). */
  sample: boolean
}

/** /deneyimler ile aynı kaynak: yayındaki deneyimler, yoksa örnek deneyimler. */
export function heroTicket(cards: ExperienceCard[], locale: Locale): HeroTicket {
  const cheapest = cards
    .filter(
      c =>
        c.categories.includes(ExperienceCategory.SUNSET_CRUISE) &&
        c.pricingType !== ExperiencePricingType.PER_GROUP &&
        c.basePrice > 0,
    )
    .sort((a, b) => a.basePrice - b.basePrice)[0]
  return cheapest ? { price: money(cheapest.basePrice, cheapest.currency, locale), sample: cheapest.sample } : { price: null, sample: false }
}

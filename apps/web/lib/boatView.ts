import { ApprovalType, FUEL_INCLUDED_NOTE, cancellationTerms, toBoatDetailViewModel, type SerializedBoatDTO } from '@ahoy/shared'
import { boatText, ruleValue, type BoatText } from '@/lib/boatFormat'

/**
 * @ahoy/shared'ın ilan görünümü, etiketleri aktif dilde: tekne özellikleri, ön ödeme, iptal ve onay.
 * Dil dosyasında karşılığı olmayan anahtar paketteki Türkçe etiketiyle kalır; kaptanın yazdıklarını API çevirir.
 */

/** İlanın özet satırındaki özellikler, paketteki sırayla. */
const STATS = ['capacity', 'number_of_cabins_for_customer_without_crew', 'total_toilets_just_for_customers', 'length_ft_m']

export function boatView(boat: SerializedBoatDTO, t: BoatText) {
  const model = toBoatDetailViewModel(boat)
  const rules = (boat.structuredRules ?? {}) as Record<string, unknown>
  const cancellation = cancellationTerms(rules)
  const stats = STATS.flatMap(key => {
    const value = boat.features.find(f => f.key === key)?.value?.trim()
    return value ? [(Number.isFinite(Number(value)) ? boatText(t, `stats.${key}`, { count: value }) : null) ?? value] : []
  })
  return {
    ...model,
    title: boat.title ?? t('untitled'),
    gallery: model.gallery.map(photo => (boat.title === null && photo.alt === 'Tekne' ? { ...photo, alt: t('boat') } : photo)),
    stats,
    specs: model.specs.map(s => ({ ...s, label: (s.key && boatText(t, `specs.${s.key}`)) || s.label })),
    depositLabel: boatText(t, `deposit.${String(rules.deposit_type_payment_before)}`) ?? model.depositLabel,
    /** "3 gün öncesine kadar ücretsiz iptal". Kaptanın gördüğü adlar (esnek, orta, katı) misafire yazılmaz. */
    cancellationLabel: cancellation && t('cancellation.title', { days: cancellation.freeDays }),
    cancellationText: cancellation && t(cancellation.lateRefund ? 'cancellation.partial' : 'cancellation.none', { days: cancellation.freeDays, refund: cancellation.lateRefund }),
    approvalLabel: t(boat.approvalType === ApprovalType.INSTANT ? 'approval.instant' : 'approval.request'),
    fuelIncluded: model.fuelCostNote === FUEL_INCLUDED_NOTE,
    fuelCostNote: model.fuelCostNote === null ? null : ruleValue(model.fuelCostNote, t),
  }
}

export type BoatView = ReturnType<typeof boatView>

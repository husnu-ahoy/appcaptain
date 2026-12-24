import { ApprovalType, FUEL_INCLUDED_NOTE, ISTANBUL_FREE_CANCELLATION_DAYS, isIstanbulBoat, toBoatDetailViewModel, type SerializedBoatDTO } from '@ahoy/shared'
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
  const cancellation = String(rules.cancellation_policy ?? '')
  const freeDays = isIstanbulBoat(rules) ? ISTANBUL_FREE_CANCELLATION_DAYS[cancellation as keyof typeof ISTANBUL_FREE_CANCELLATION_DAYS] : undefined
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
    cancellationLabel: boatText(t, `cancellation.${cancellation}`) ?? model.cancellationLabel,
    /** "Esnek": başlıkta "İptal politikası: Esnek" yazılırken. */
    cancellationShort: boatText(t, `cancellationShort.${cancellation}`) ?? model.cancellationLabel,
    cancellationText: freeDays ? t('cancellationText', { days: freeDays }) : null,
    approvalLabel: t(boat.approvalType === ApprovalType.INSTANT ? 'approval.instant' : 'approval.request'),
    fuelIncluded: model.fuelCostNote === FUEL_INCLUDED_NOTE,
    fuelCostNote: model.fuelCostNote === null ? null : ruleValue(model.fuelCostNote, t),
  }
}

export type BoatView = ReturnType<typeof boatView>

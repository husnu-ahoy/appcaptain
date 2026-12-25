import type { useTranslations } from 'next-intl'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { foldText, placeName } from '@/i18n/text'
import {
  ageGroupPriceOn,
  ageRangeText,
  remainingAges,
  slugifyDestination,
  type CancellationPolicyType,
  type ExperienceCategory,
  type ExperienceAgeGroup,
  type ExperienceDTO,
  type ExperienceDifficultyLevel,
  type ExperiencePricingType,
  type ExperienceProductType,
  type PublicExperienceListItemDTO,
} from '@ahoy/shared'
import { dayOf } from '@/lib/bookingDisplay'
import { formatMoney } from '@/lib/boatFormat'

/* Deneyim sayfaları için biçim yardımcıları. Etiketler kaptan panelindeki sihirbazla aynıdır. */

export type ExperienceText = ReturnType<typeof useTranslations<'experience'>>

export const categoryLabel = (c: ExperienceCategory | null | undefined, t: ExperienceText) => (c ? t(`categories.${c}`) : null)
export const productTypeLabel = (p: ExperienceProductType | null | undefined, t: ExperienceText) => (p ? t(`productTypes.${p}`) : null)
export const difficultyLabel = (d: ExperienceDifficultyLevel | null | undefined, t: ExperienceText) => (d ? t(`difficulty.${d}`) : null)

const TICKETS = ['mobile', 'printed', 'both'] as const
export const ticketLabel = (type: string | null | undefined, t: ExperienceText) => {
  const key = TICKETS.find(k => k === type)
  return key ? t(`tickets.${key}`) : null
}

/** Kaptan panelinin önerdiği hazır değer ("İngilizce", "Yakıt") aktif dilde; kaptanın kendi yazdığı metin değişmez. */
export function panelValue(text: string, t: ExperienceText, locale: Locale): string {
  const key = `values.${slugifyDestination(text)}` as Parameters<ExperienceText>[0]
  return locale !== 'tr' && /^values\.[a-z0-9-]+$/.test(key) && t.has(key) ? t(key) : text
}

/** 240 → "4 saat", 90 → "1 saat 30 dk", 2880 → "2 gün" */
export function durationLabel(minutes: number, t: ExperienceText): string {
  if (!minutes || minutes <= 0) return t('duration.none')
  if (minutes >= 1440 && minutes % 1440 === 0) return t('duration.days', { count: minutes / 1440 })
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const rest = t('duration.minutes', { count: m })
  if (!h) return rest
  const hours = t('duration.hours', { count: h })
  return m ? `${hours} ${rest}` : hours
}

export const priceUnitLabel = (type: ExperiencePricingType | null | undefined, t: ExperienceText) => t(type === 'PER_GROUP' ? 'unit.group' : 'unit.person')

export const money = (amount: number, currency: string, locale: Locale) => formatMoney(amount, currency, locale)

/** "24 saat önce ücretsiz iptal" — özel politikada kaptanın metni kullanılır. */
export function cancellationTitle(policy: CancellationPolicyType, text: string | null | undefined, t: ExperienceText): string {
  return policy === 'CUSTOM' && text?.trim() ? t('cancellation.captain') : t(`cancellation.title.${policy}`)
}

export function cancellationText(policy: CancellationPolicyType, text: string | null | undefined, t: ExperienceText): string {
  return (policy === 'CUSTOM' && text?.trim()) || t(`cancellation.text.${policy}`)
}

/** { daysBefore: 7, refundPercent: 100 } → "7 gün öncesine kadar" */
export function tierWhen(daysBefore: number, t: ExperienceText): string {
  if (daysBefore <= 0) return t('cancellation.last24')
  if (daysBefore === 1) return t('cancellation.oneDay')
  return t('cancellation.days', { count: daysBefore })
}

export const isFreeCancellation = (p: CancellationPolicyType | null | undefined) => p === 'FREE_24H' || p === 'FREE_48H'

export function joinList(list: string[], t: ExperienceText): string {
  if (list.length <= 1) return list.join('')
  return `${list.slice(0, -1).join(', ')} ${t('and')} ${list[list.length - 1]}`
}

/** Buluşma noktasından kısa yer adı: "…, Bodrum" → "Bodrum" */
export function placeOf(meetingPoint: string | null | undefined, locale: Locale): string | null {
  const parts = (meetingPoint ?? '').split(',').map(s => s.trim()).filter(Boolean)
  return parts.length ? placeName(parts[parts.length - 1]!, locale) : null
}

/**
 * Kaptanın yazdığı buluşma saati serbest metindir ("10:00", "10:00, 14:30").
 * Saatler ayrı ayrı döner; saat biçimi yoksa metnin kendisi tek seçenek olur.
 */
export function meetingTimes(meetingTime: string | null | undefined): string[] {
  const raw = (meetingTime ?? '').trim()
  if (!raw) return []
  const found = [...raw.matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g)].map(m => `${m[1]!.padStart(2, '0')}:${m[2]}`)
  return found.length ? [...new Set(found)] : [raw]
}

export const isClock = (t: string | null | undefined): t is string => !!t && /^\d{2}:\d{2}$/.test(t)

/** "17:00" + 180 dk → "20:00"; saat serbest metinse ya da süre bir günü buluyorsa null. */
export function endTime(start: string | null | undefined, minutes: number): string | null {
  if (!isClock(start) || minutes <= 0 || minutes >= 1440) return null
  const [h, m] = start.split(':').map(Number)
  const end = ((h ?? 0) * 60 + (m ?? 0) + minutes) % 1440
  return `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`
}

/** Seçilen gün + saat → başlangıç anı (saat yoksa günün başı). */
export function startAt(date: Date, time: string | null | undefined): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  if (isClock(time)) {
    const [h, m] = time.split(':').map(Number)
    d.setHours(h!, m!, 0, 0)
  }
  return d
}

/**
 * Ücretsiz iptalin son anı: 24/48 saatlik politikalarda başlangıçtan o kadar önce;
 * özel politikada %100 iadeli en erken kademe. İade yoksa null.
 */
export function freeCancelUntil(exp: Pick<ExperienceDTO, 'cancellationPolicy' | 'cancellationTiers'>, start: Date): Date | null {
  const hours =
    exp.cancellationPolicy === 'FREE_24H'
      ? 24
      : exp.cancellationPolicy === 'FREE_48H'
        ? 48
        : exp.cancellationPolicy === 'CUSTOM'
          ? (() => {
              const full = exp.cancellationTiers.filter(t => t.refundPercent >= 100 && t.daysBefore > 0)
              return full.length ? Math.min(...full.map(t => t.daysBefore)) * 24 : null
            })()
          : null
  if (hours == null) return null
  const until = new Date(start.getTime() - hours * 3600 * 1000)
  return until.getTime() > Date.now() ? until : null
}

/** "13 Aralık Cumartesi 16:30" (saat bilinmiyorsa yalnızca gün) */
export function formatDayTime(d: Date, withTime: boolean, locale: Locale): string {
  const day = d.toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', weekday: 'long' })
  return withTime ? `${day} ${d.toLocaleTimeString(INTL_LOCALE[locale], { hour: '2-digit', minute: '2-digit' })}` : day
}

const toIso = (d: string | Date) => (typeof d === 'string' ? d : d.toISOString())

/** Seçilen güne göre fiyat: sezon kuralı varsa o, yoksa temel fiyat. */
export function priceOn(exp: Pick<ExperienceDTO, 'basePrice' | 'seasonalPricingRules'>, date: Date | null): { price: number; season: string | null } {
  if (date) {
    for (const r of exp.seasonalPricingRules) {
      if (date >= dayOf(toIso(r.startDate)) && date <= dayOf(toIso(r.endDate))) return { price: r.price, season: r.label }
    }
  }
  return { price: exp.basePrice, season: null }
}

/** Ana sayfa aramasından gelen katılım günü (?tarih=2026-12-05); geçmiş ya da geçersizse null. */
export function readDay(v: string | null | undefined): string | null {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (d.getMonth() !== Number(m[2]) - 1) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return d >= today ? v ?? null : null
}

/** "2026-12-05" → yerel gün (readDay'den geçmiş değer). */
export const dayFromISO = (v: string) => {
  const [y, mo, d] = v.split('-').map(Number)
  return new Date(y ?? 0, (mo ?? 1) - 1, d ?? 1)
}

/** Kartın "Başlangıç fiyatı": temel fiyat ve sezon fiyatlarının en düşüğü. */
export function fromPrice(exp: Pick<ExperienceDTO, 'basePrice' | 'seasonalPricingRules'>): number {
  const prices = [exp.basePrice, ...exp.seasonalPricingRules.map(r => r.price)].filter(p => p > 0)
  return prices.length ? Math.min(...prices) : exp.basePrice
}

export interface Party {
  adults: number
  children: number
  /** Yaş gruplarındaki kişi sayıları, ageGroupsOf sırasıyla. */
  groups?: number[]
}

type AgePriced = Pick<ExperienceDTO, 'pricingType' | 'ageGroups' | 'minAge'>

/** Misafire gösterilecek yaş grupları: yalnız kişi başı fiyatta ve en küçük yaşa uyanlar. */
export function ageGroupsOf(exp: AgePriced): ExperienceAgeGroup[] {
  if (exp.pricingType === 'PER_GROUP') return []
  const from = exp.minAge ?? 0
  return exp.ageGroups.filter(g => g.maxAge === null || g.maxAge >= from).map(g => ({ ...g, minAge: Math.max(g.minAge, from) }))
}

/** Temel fiyatı ödeyen yaşlar: "13+" ya da "13–64". */
export const otherAgesText = (exp: AgePriced) => remainingAges(ageGroupsOf(exp), exp.minAge ?? 0).map(ageRangeText).join(', ')

export const partySize = (p: Party) => p.adults + p.children + (p.groups ?? []).reduce((s, n) => s + n, 0)

/** Otelden alış yerleri: "Buluşma noktasının 10 km çevresi · Gümbet, Bitez"; bilgi yoksa null. */
export function pickupText(exp: Pick<ExperienceDTO, 'pickupZone' | 'pickupAreas'>, t: ExperienceText): string | null {
  const z = exp.pickupZone
  const zone = !z ? null : z.label === null ? t('pickup.nearMeeting', { km: z.radiusKm }) : z.label ? t('pickup.nearPlace', { place: z.label, km: z.radiusKm }) : t('pickup.nearPoint', { km: z.radiusKm })
  return [zone, exp.pickupAreas].filter(Boolean).join(' · ') || null
}

export interface Estimate {
  price: number
  season: string | null
  total: number
  lines: { label: string; amount: number }[]
}

/** Tahmini tutar: kişi başı fiyatta çocuk indirimi uygulanır, grup fiyatı sabittir. */
export function estimate(exp: Pick<ExperienceDTO, 'basePrice' | 'seasonalPricingRules' | 'pricingType' | 'childDiscountPercent' | 'ageGroups' | 'minAge' | 'currency'>, party: Party, date: Date | null, t: ExperienceText, locale: Locale): Estimate {
  const { price, season } = priceOn(exp, date)
  if (exp.pricingType === 'PER_GROUP') return { price, season, total: price, lines: [{ label: t('estimate.group'), amount: price }] }
  const childPrice = exp.childDiscountPercent ? price * (1 - exp.childDiscountPercent / 100) : price
  const groups = ageGroupsOf(exp)
  const lines = [
    // Yaş grubu olan deneyimde yetişkin sayısı 0 olabilir (örn. yalnız 65+).
    ...(party.adults > 0 || groups.length === 0 ? [{ label: t('estimate.adults', { count: party.adults, price: money(price, exp.currency, locale) }), amount: price * party.adults }] : []),
    ...groups.flatMap((g, i) => {
      const count = party.groups?.[i] ?? 0
      const each = ageGroupPriceOn(g.price, exp.basePrice, price)
      return count > 0 ? [{ label: t('estimate.ages', { count, ages: ageRangeText(g), price: each ? money(each, exp.currency, locale) : t('pickup.free') }), amount: each * count }] : []
    }),
    ...(party.children > 0 ? [{ label: t('estimate.children', { count: party.children, price: money(childPrice, exp.currency, locale) }), amount: childPrice * party.children }] : []),
  ]
  return { price, season, total: lines.reduce((s, l) => s + l.amount, 0), lines }
}

/** Liste kartı ve filtreler için ortak model: örnek deneyimden ya da liste öğesinden. */
export interface ExperienceCard {
  id: string
  title: string
  shortDescription: string
  category: ExperienceCategory | null
  /** Ana + ikincil kategoriler; tür çipleri bunlara göre süzer. */
  categories: ExperienceCategory[]
  /** Tur / aktivite…: ana kategorisi "Diğer" olan deneyimin ana başlığını belirler. */
  productType: ExperienceProductType | null
  photo: string | null
  durationMinutes: number
  maxParticipants: number
  basePrice: number
  currency: string
  pricingType: ExperiencePricingType | null
  place: string | null
  languages: string[]
  freeCancellation: boolean
  pickup: boolean
  minAge: number | null
  sample: boolean
}

/**
 * /deneyimler arama kutusunun (ve ana sayfadan gelen ?city=) eşleşme kuralı: başlık, kısa açıklama,
 * yer ya da kategori adı aranan metni içeriyorsa. Ana sayfadaki lokasyon sayıları da bunu kullanır,
 * böylece kartta yazan sayı tıklayınca listelenen deneyim sayısıyla aynı olur.
 */
export function experienceMatchesText(e: ExperienceCard, query: string, t: ExperienceText, locale: Locale): boolean {
  const nq = foldText(query, locale)
  if (!nq) return true
  return [e.title, e.shortDescription, e.place ?? '', categoryLabel(e.category, t) ?? ''].some(text => foldText(text, locale).includes(nq))
}

const uniq = <T,>(list: (T | null | undefined)[]) => [...new Set(list.filter((v): v is T => v != null))]

/** Örnek deneyimin kartı. */
export function cardFromDetail(e: ExperienceDTO, locale: Locale): ExperienceCard {
  return {
    id: e.id,
    title: e.title,
    shortDescription: e.shortDescription,
    category: e.category,
    categories: uniq([e.category, ...e.secondaryCategories]),
    productType: e.productType ?? null,
    photo: e.coverPhotoUrl || e.photoUrls[0] || null,
    durationMinutes: e.durationMinutes,
    maxParticipants: e.maxParticipants,
    basePrice: fromPrice(e),
    currency: e.currency,
    pricingType: e.pricingType,
    place: placeOf(e.meetingPoint, locale),
    languages: e.languages,
    freeCancellation: isFreeCancellation(e.cancellationPolicy),
    pickup: e.pickupOffered,
    minAge: e.minAge,
    sample: true,
  }
}

/** Herkese açık liste öğesi; API'nin eski sürümlerinde olmayan alanlar boş kalır. */
export function cardFromListItem(e: PublicExperienceListItemDTO, locale: Locale): ExperienceCard {
  return {
    id: e.id,
    title: e.title,
    shortDescription: e.shortDescription,
    category: e.category,
    categories: uniq([e.category, ...(e.secondaryCategories ?? [])]),
    productType: e.productType ?? null,
    photo: e.coverPhotoUrl || null,
    durationMinutes: e.durationMinutes,
    maxParticipants: e.maxParticipants,
    basePrice: e.basePrice,
    currency: e.currency,
    pricingType: e.pricingType ?? null,
    place: placeOf(e.meetingPoint, locale),
    languages: e.languages ?? [],
    freeCancellation: isFreeCancellation(e.cancellationPolicy),
    pickup: e.pickupOffered ?? false,
    minAge: e.minAge ?? null,
    sample: false,
  }
}

/** API'nin eski sürümleri bazı alanları döndürmeyebilir: listeler boş dizi, metinler boş olur. */
export function normalizeExperience(e: ExperienceDTO): ExperienceDTO {
  const list = <T,>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])
  return {
    ...e,
    secondaryCategories: list(e.secondaryCategories),
    highlights: list(e.highlights),
    planSteps: list(e.planSteps),
    keywords: list(e.keywords),
    included: list(e.included),
    notIncluded: list(e.notIncluded),
    notAllowed: list(e.notAllowed),
    toBring: list(e.toBring),
    knowBeforeYouGo: list(e.knowBeforeYouGo),
    languages: list(e.languages),
    requiredEquipment: list(e.requiredEquipment),
    accessibilityOptions: list(e.accessibilityOptions),
    cancellationTiers: list(e.cancellationTiers),
    photoUrls: list(e.photoUrls),
    customerInfoFields: list(e.customerInfoFields),
    seasonalPricingRules: list(e.seasonalPricingRules),
    ageGroups: list(e.ageGroups),
    pickupZone: e.pickupZone ?? null,
    meetingPoint: e.meetingPoint ?? '',
    meetingTime: e.meetingTime ?? '',
    endPoint: e.endPoint ?? '',
    shortDescription: e.shortDescription ?? '',
    fullDescription: e.fullDescription ?? '',
  }
}

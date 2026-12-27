import type { useTranslations } from 'next-intl'
import {
  ApprovalType,
  ISTANBUL_CONDITIONS,
  getIstanbulHarbour,
  isIstanbulBoat,
  istanbulServiceFee,
  readIstanbulProfile,
  slugifyDestination,
  type SerializedBoatDTO,
} from '@ahoy/shared'
import type { Locale } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import { cleanText, formatMoney, listingModelLabel, prettyValue, ruleValue, type BoatText } from '@/lib/boatFormat'
import { boatView } from '@/lib/boatView'

/**
 * "Sıkça sorulan sorular" at the bottom of a listing. İstanbul boats get hourly,
 * Bosphorus questions; Aegean and Mediterranean boats get day trips, overnight stays
 * and the transit log. Answers use the listing's own facts (minimum time, hours, guests,
 * fuel, payment, cancellation) where the captain gave them, and otherwise point to the
 * section of the page that has them. Texts: messages listingFaq. Never prices, counts or promises the site cannot keep.
 */

export interface FaqItem {
  q: string
  a: string
}

export type FaqRegion = 'istanbul' | 'coastal'

type Rules = Record<string, unknown>

/** İstanbul: the boat was listed in the İstanbul flow, or it lies in or is registered in İstanbul. */
export function faqRegion(boat: SerializedBoatDTO, destinationSlugs: string[] = []): FaqRegion {
  const rules = boat.structuredRules as Rules | null
  if (isIstanbulBoat(rules)) return 'istanbul'
  if (destinationSlugs.includes('istanbul')) return 'istanbul'
  const city = boat.features.find(f => f.key === 'city')?.value
  return city && slugifyDestination(city) === 'istanbul' ? 'istanbul' : 'coastal'
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const withoutStop = (s: string) => s.replace(/[.!?]*$/, '')
const join = (...parts: Array<string | number | false | null | undefined>) => parts.filter(Boolean).join(' ')

/** Metinler: dil dosyasının "listingFaq" ve "boat" bölümleri. */
export interface FaqTexts {
  t: ReturnType<typeof useTranslations<'listingFaq'>>
  boatT: BoatText
  locale: Locale
}

function facts(boat: SerializedBoatDTO, { t, boatT, locale }: FaqTexts) {
  const rules = (boat.structuredRules ?? {}) as Rules
  const model = boatView(boat, boatT)
  const feature = (key: string) => boat.features.find(f => f.key === key)?.value?.trim() || null
  const count = (key: string) => {
    const n = Number(feature(key))
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null
  }
  const fuelKnown = model.contactForFuelCost || !!model.fuelCostNote
  const fuel = model.contactForFuelCost
    ? t('fuel.ask')
    : model.fuelIncluded
      ? t('fuel.included')
      : model.fuelCostNote
        ? t('fuel.note', { note: cleanText(model.fuelCostNote) })
        : t('fuel.unknown')
  return {
    rules,
    capacity: count('capacity'),
    berths: count('maximum_sleeps_berths'),
    cabins: count('number_of_cabins_for_customer_without_crew'),
    crew: count('number_of_crew_members'),
    minDuration: cleanText(ruleValue(str(rules.min_rental_duration), boatT)),
    weeklyDay: ruleValue(str(rules.weekly_check_in_out_day), boatT),
    fuel,
    fuelKnown,
    deposit: str(rules.deposit_type_payment_before),
    instant: boat.approvalType === ApprovalType.INSTANT,
    cancellation: model.cancellationLabel,
    cancellationText: model.cancellationText,
    models: boat.listingModels.map(m => listingModelLabel(m.key, boatT, m.label)),
    bareboat: boat.listingModels.some(m => m.key === 'bareboat'),
    place: placeName(cleanText(model.location?.marina || model.location?.city || ''), locale),
    city: placeName(cleanText(model.location?.city || ''), locale),
  }
}

type Facts = ReturnType<typeof facts>

const approvalLine = (f: Facts, { t }: FaqTexts) => t(f.instant ? 'approval.instant' : 'approval.request')

function cancellationLine(f: Facts, { t }: FaqTexts) {
  if (!f.cancellation) return t('cancellation.unknown')
  return f.cancellationText
    ? t('cancellation.text', { policy: f.cancellation, text: f.cancellationText })
    : t('cancellation.label', { policy: f.cancellation })
}

/* ------------------------------------------------------------------ */
/* İstanbul: saatlik, Boğaz                                            */
/* ------------------------------------------------------------------ */

const FOOD_CONDITIONS = ['outside_food', 'alcohol', 'outside_alcohol', 'barbecue'] as const

function istanbulFaq(f: Facts, texts: FaqTexts): FaqItem[] {
  const { t, locale } = texts
  const profile = readIstanbulProfile(f.rules)
  const fee = istanbulServiceFee(f.rules)
  const harbour = profile.ports?.[0] ? getIstanbulHarbour(profile.ports[0]) : undefined
  const schedule = profile.schedule
  const minHours = schedule?.minHours ?? null
  const conditions = profile.conditions ?? {}
  const conditionLine = (key: (typeof FOOD_CONDITIONS)[number]) => {
    const answer = conditions[key]
    // Kaptana sorulmayan cevap (ör. alkol için "ücretli") yazılmaz.
    if (!answer || !ISTANBUL_CONDITIONS.find(c => c.key === key)?.lines[answer]) return ''
    const path = `conditions.${key}.${answer}` as Parameters<typeof t>[0]
    return t.has(path) ? (t as (k: string) => string)(path) : ''
  }
  const menus = profile.menus?.length ?? 0
  const packages = profile.packages?.length ?? 0
  const methods = (profile.payment?.remainingMethods ?? []).map(m => t(`methods.${m}`))
  const dining = profile.capacity?.dining ?? null
  const special = schedule?.specialDayMinHours ?? null

  return [
    {
      q: t('istanbul.minHours.q'),
      a: join(
        minHours
          ? special
            ? t('istanbul.minHours.special', { hours: minHours, special })
            : t('istanbul.minHours.known', { hours: minHours })
          : f.minDuration
            ? t('istanbul.minHours.text', { duration: f.minDuration })
            : t('istanbul.minHours.unknown'),
        t('istanbul.minHours.typical'),
      ),
    },
    {
      q: t('istanbul.boarding.q'),
      a: join(
        harbour
          ? t('istanbul.boarding.harbour', { name: placeName(harbour.name, locale), shore: t(`shores.${harbour.shore}`) })
          : f.place
            ? t('istanbul.boarding.place', { place: f.place })
            : t('istanbul.boarding.unknown'),
        t('istanbul.boarding.exact'),
      ),
    },
    { q: t('istanbul.route.q'), a: t('istanbul.route.a') },
    {
      q: t('istanbul.hours.q'),
      a: join(
        schedule ? t('istanbul.hours.known', { start: schedule.startTime, end: schedule.endTime }) : t('istanbul.hours.unknown'),
        t('istanbul.hours.best'),
      ),
    },
    {
      q: t('istanbul.people.q'),
      a: join(
        f.capacity
          ? dining
            ? t('istanbul.people.dining', { count: f.capacity, dining })
            : t('istanbul.people.known', { count: f.capacity })
          : t('istanbul.people.unknown'),
        t('istanbul.people.children'),
      ),
    },
    {
      q: t('istanbul.events.q'),
      a: join(packages > 0 && t('istanbul.events.packages', { count: packages }), t('istanbul.events.text')),
    },
    {
      q: t('istanbul.food.q'),
      a: join(join(...FOOD_CONDITIONS.map(conditionLine)) || t('istanbul.food.unknown'), menus > 0 && t('istanbul.food.menus', { count: menus })),
    },
    {
      q: t('istanbul.included.q'),
      a: join(
        t('istanbul.included.where'),
        f.fuelKnown && f.fuel,
        fee &&
          (fee.amount
            ? t(fee.unit === 'person' ? 'istanbul.included.feePerson' : 'istanbul.included.feeBooking', { price: formatMoney(fee.amount, 'TRY', locale) })
            : t(fee.charged ? 'istanbul.included.feeYes' : 'istanbul.included.feeNo')),
        (menus + packages > 0 || (profile.extras?.length ?? 0) > 0) && t('istanbul.included.offers'),
      ),
    },
    {
      q: t('istanbul.payment.q'),
      a: join(
        t('request'),
        approvalLine(f, texts),
        f.deposit === 'percent_20'
          ? methods.length
            ? t('istanbul.payment.splitMethods', { methods: methods.join(', ') })
            : t('istanbul.payment.split')
          : f.deposit === 'full' && t('istanbul.payment.full'),
      ),
    },
    { q: t('istanbul.cancel.q'), a: join(cancellationLine(f, texts), t('istanbul.cancel.weather')) },
    { q: t('istanbul.extend.q'), a: t('istanbul.extend.a') },
    { q: t('istanbul.talk.q'), a: t('istanbul.talk.a') },
  ]
}

/* ------------------------------------------------------------------ */
/* Ege ve Akdeniz: günlük tur, konaklama, transit log                  */
/* ------------------------------------------------------------------ */

function coastalFaq(boat: SerializedBoatDTO, f: Facts, texts: FaqTexts): FaqItem[] {
  const { t, boatT } = texts
  const transit =
    f.rules.transit_log_included === true ? 'included' : f.rules.transit_log_not_included === true ? 'notIncluded' : 'unknown'
  const checkIn = cleanText(boat.checkInNotes ?? '')
  const checkOut = cleanText(boat.checkOutNotes ?? '')
  const notes = checkIn.length > 0 && checkIn.length <= 160 && checkOut.length <= 160
  const where = f.city || f.place
  const extras = boat.extras.slice(0, 2).map(e => cleanText(e.name)).filter(Boolean)

  return [
    {
      q: t('coastal.type.q'),
      a: join(t('coastal.type.text'), f.models.length > 0 && t('coastal.type.options', { list: f.models.join(', ') })),
    },
    { q: t('coastal.transit.q'), a: join(t('coastal.transit.text'), t(`coastal.transit.${transit}`)) },
    {
      q: t('coastal.times.q'),
      a: join(
        notes && (checkOut ? t('coastal.times.inOut', { in: withoutStop(checkIn), out: withoutStop(checkOut) }) : t('coastal.times.in', { in: withoutStop(checkIn) })),
        f.weeklyDay && t('coastal.times.weekly', { day: prettyValue(f.weeklyDay, boatT) }),
        t('coastal.times.text'),
      ),
    },
    {
      q: t('coastal.sleep.q'),
      a: join(
        f.capacity && t('coastal.sleep.day', { count: f.capacity }),
        f.berths
          ? f.cabins
            ? t('coastal.sleep.nightCabins', { cabins: f.cabins, count: f.berths })
            : t('coastal.sleep.night', { count: f.berths })
          : f.cabins && t('coastal.sleep.cabins', { cabins: f.cabins }),
        t('coastal.sleep.text'),
      ),
    },
    { q: t('coastal.children.q'), a: t('coastal.children.a') },
    { q: t('coastal.fuel.q'), a: join(f.fuel, t('coastal.fuel.text')) },
    {
      q: t('coastal.route.q'),
      a: join(where ? t('coastal.route.from', { place: where }) : t('coastal.route.fromHarbour'), t('coastal.route.note')),
    },
    {
      q: t('coastal.min.q'),
      a: join(f.minDuration ? t('istanbul.minHours.text', { duration: f.minDuration }) : t('coastal.min.unknown'), t('coastal.min.text')),
    },
    {
      q: t('coastal.crew.q'),
      a: join(f.crew && t('coastal.crew.count', { count: f.crew }), t('coastal.crew.text'), f.bareboat && t('coastal.crew.bareboat')),
    },
    {
      q: t('coastal.payment.q'),
      a: join(
        t('request'),
        approvalLine(f, texts),
        f.deposit === 'percent_20' || f.deposit === 'percent_50'
          ? t('coastal.payment.deposit', { percent: f.deposit === 'percent_20' ? 20 : 50 })
          : f.deposit === 'full' && t('coastal.payment.full'),
      ),
    },
    {
      q: t('coastal.extras.q'),
      a: join(extras.length > 0 ? t('coastal.extras.list', { list: extras.join(', ') }) : t('coastal.extras.unknown'), t('coastal.extras.text')),
    },
    { q: t('istanbul.cancel.q'), a: join(cancellationLine(f, texts), t('coastal.cancelWeather')) },
  ]
}

export function buildListingFaq(boat: SerializedBoatDTO, region: FaqRegion, texts: FaqTexts): FaqItem[] {
  const f = facts(boat, texts)
  return (region === 'istanbul' ? istanbulFaq(f, texts) : coastalFaq(boat, f, texts)).filter(item => item.a.trim())
}

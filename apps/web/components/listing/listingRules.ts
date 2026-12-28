import { currentMenuNames, INCLUDED_FEE_FIELD_GROUPS, readIncludedFeePair } from '@ahoy/shared'
import type { Locale } from '@/i18n/config'
import { boatText, ruleValue, type BoatText } from '@/lib/boatFormat'

type Rules = Record<string, unknown>

const str = (v: unknown) => (v == null ? '' : String(v).trim())

/** "12" → "12:00", "9:30" → "09:30"; diğer serbest metinler olduğu gibi kalır. */
export function formatTime(v: string): string {
  if (/^\d{1,2}$/.test(v)) return `${v.padStart(2, '0')}:00`
  const m = v.match(/^(\d{1,2})[:.](\d{2})$/)
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]}` : v
}

export interface Schedule {
  key: 'overnight' | 'daily'
  title: string
  checkIn: string | null
  checkOut: string | null
}

export interface Fee {
  key: string
  label: string
  value: string | null
}

export interface HouseRule {
  key: 'food' | 'alcohol' | 'smoking' | 'pets'
  label: string
  allowed: boolean
  note?: string
}

/** Kaptanın fiyat adımında verdiği kurallar, aktif dilde; kendi yazdığı metinler ilanla birlikte çevrilmiş gelir. */
export function buildRules(raw: Rules | null | undefined, t: BoatText, locale: Locale) {
  const r = raw ?? {}

  const schedules: Schedule[] = []
  const ci = str(r.check_in)
  const co = str(r.check_out)
  if (ci || co) schedules.push({ key: 'overnight', title: t('schedule.overnight'), checkIn: ci ? formatTime(ci) : null, checkOut: co ? formatTime(co) : null })
  const dci = str(r.check_in_time_day_rental)
  const dco = str(r.check_out_time_day_rental)
  if (dci || dco) schedules.push({ key: 'daily', title: t('schedule.daily'), checkIn: dci ? formatTime(dci) : null, checkOut: dco ? formatTime(dco) : null })

  const minDuration = ruleValue(str(r.min_rental_duration), t) || null
  const weeklyDay = ruleValue(str(r.weekly_check_in_out_day), t) || null
  const acUsage = ruleValue(str(r.daily_a_c_usage).replace(/^0+(\d)/, '$1'), t) || null

  const included: Fee[] = []
  const extras: Fee[] = []
  for (const g of INCLUDED_FEE_FIELD_GROUPS) {
    const { mode, fee } = readIncludedFeePair(r as Record<string, string | boolean>, g.includedKey, g.notIncludedKey)
    const key = g.includedKey
    const label = boatText(t, `fees.${key}`) ?? g.label
    if (mode === 'included') included.push({ key, label, value: null })
    else if (mode === 'not_included') extras.push({ key, label, value: fee.trim() || null })
  }

  const house: HouseRule[] = []
  if (typeof r.outside_food_drink_allowed === 'boolean')
    house.push({ key: 'food', label: t('house.food'), allowed: r.outside_food_drink_allowed })
  if (typeof r.alcohol_allowed === 'boolean') house.push({ key: 'alcohol', label: t('house.alcohol'), allowed: r.alcohol_allowed })
  if (r.smoking_outdoor_only === true) house.push({ key: 'smoking', label: t('house.smoking'), allowed: true })
  if (r.not_permitted === true) house.push({ key: 'pets', label: t('house.pets'), allowed: false })
  else if (r.welcome_at_no_additional_charge === true) house.push({ key: 'pets', label: t('house.pets'), allowed: true, note: t('petNotes.free') })
  else if (str(r.welcome_at_additional_charge) && r.welcome_at_additional_charge !== false)
    house.push({
      key: 'pets',
      label: t('house.pets'),
      allowed: true,
      note: r.welcome_at_additional_charge === true ? t('petNotes.paid') : t('petNotes.fee', { fee: str(r.welcome_at_additional_charge).toLocaleLowerCase(locale) }),
    })

  const services = currentMenuNames(str(r.services_dj_photoshoot_decoration_birthday_laser_show_etc))

  return { schedules, minDuration, weeklyDay, acUsage, included, extras, house, services }
}

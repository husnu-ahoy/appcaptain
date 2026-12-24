import { SITE_URL } from '@/lib/siteLinks'

/** Calendar date of an instant in Türkiye, YYYY-MM-DD (the site's visitors see the calendar in this zone). */
export function istanbulDate(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

export interface DateRange {
  start: string
  end: string
}

/**
 * Checks a requested stay. Returns the range, null when no dates were given, or an error
 * text for the model. A start date alone means that single day (hourly rentals, day trips).
 */
export function readRange(start?: string, end?: string, now: Date = new Date()): DateRange | null | string {
  if (!start && !end) return null
  if (!start) return 'end_date needs a start_date.'
  const today = istanbulDate(now)
  if (start < today) return `start_date ${start} is in the past (today in Türkiye is ${today}).`
  const last = end ?? start
  if (last < start) return `end_date ${last} is before start_date ${start}.`
  return { start, end: last }
}

/**
 * Whole days, both ends included, any status blocks. A tour of a few hours leaves the rest of its day free,
 * so it never closes the day here: the listing shows which hours are left.
 */
export function overlapsRange(blocked: { startDate: string; endDate: string; startTime?: string | null }, range: DateRange): boolean | null {
  const from = new Date(blocked.startDate)
  const to = new Date(blocked.endDate)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null
  if (blocked.startTime) return false
  return istanbulDate(from) <= range.end && istanbulDate(to) >= range.start
}

/** /listing/{id} moves to the listing's own address with ?start= and ?end= kept (app/listing/[id]/page.tsx); there is no guest-count parameter. */
export function listingUrl(id: string, range?: { start: string; end?: string | null } | null): string {
  const url = `${SITE_URL}/listing/${encodeURIComponent(id)}`
  if (!range) return url
  const qs = new URLSearchParams({ start: range.start })
  if (range.end) qs.set('end', range.end)
  return `${url}?${qs}`
}

/** Lower-case, Turkish-aware and without accents, so "cesme" and "ÇEŞME" both match "Çeşme". */
export function fold(text: string): string {
  return text
    .trim()
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function slugify(text: string): string {
  return fold(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const NUMBER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

/** "12,000 EUR": the amount and currency exactly as the API gave them, no conversion. */
export function money(amount: number, currency: string | null): string {
  return `${NUMBER.format(amount)}${currency ? ` ${currency}` : ''}`
}

export function clip(text: string | null | undefined, max: number): string | null {
  if (!text) return null
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return null
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

/** Positive whole number from a listing field ("8" → 8); anything else is "not stated". */
export function toCount(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN
  return Number.isInteger(n) && n > 0 ? n : null
}

export function toPositive(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN
  return Number.isFinite(n) && n > 0 ? n : null
}

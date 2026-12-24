import { createTranslator } from 'next-intl'
import { z } from 'zod'
import { ApprovalType, brandModelText, toBoatDetailViewModel } from '@ahoy/shared'
import type { PublicBoatSummary } from '@/lib/api'
import type { DestinationCard } from '@/lib/destinations'
import { boatTypeLabel, cleanText } from '@/lib/boatFormat'
import { SITE_URL } from '@/lib/siteLinks'
import tr from '@/messages/tr.json'
import { fetchBlockedRanges, fetchBoatDetail, fetchBoatList, fetchDestinationList, SEARCH_POOL, type BoatSearchQuery } from './ahoyApi'
import { clip, fold, isRealDate, istanbulDate, listingUrl, money, overlapsRange, readRange, slugify, toCount, toPositive, type DateRange } from './format'

/**
 * The MCP tools: read-only views of the public Ahoy API. Rules shared with lib/llms.ts and the
 * Ahoy Asistan (apps/api chat tools): never invent prices, availability or counts, keep the
 * listing's own currency, say when a field is missing, never claim anything is booked.
 */

export interface ToolResult {
  [key: string]: unknown
  content: { type: 'text'; text: string }[]
  structuredContent?: Record<string, unknown>
  isError?: boolean
}

type JsonSchema = Record<string, unknown>

/** Araçlar Türkçe site adlarını verir (sayfanın dilinden bağımsız). */
const boatT = createTranslator({ locale: 'tr', messages: tr, namespace: 'boat' })

const BOAT_TYPES = ['gulet', 'sailboat', 'catamaran', 'motoryacht', 'rib'] as const
const RENTAL_TYPES = ['hourly', 'daily', 'overnight', 'weekly_charter'] as const
/** Parallel calendar reads per search; keeps one tool call from flooding the API. */
const MAX_AVAILABILITY_CHECKS = 10
const DEFAULT_LIMIT = 10
const MAX_LIMIT = 20

const PER: Record<string, string> = { hourly: 'hour', daily: 'day', overnight: 'night', weekly_charter: 'week' }
const TYPE_EN: Record<string, string> = {
  gulet: 'Gulet',
  sailboat: 'Sailboat',
  sailing_yacht: 'Sailboat',
  catamaran: 'Catamaran',
  motoryacht: 'Motor yacht',
  motor_yacht: 'Motor yacht',
  rib: 'RIB',
  motorboat: 'Motorboat',
  speedboat: 'Speedboat',
  speed_boat: 'Speedboat',
  luxury_yacht: 'Luxury yacht',
  fishing_boat: 'Fishing boat',
  trawler: 'Trawler',
}
const EXTRA_PER: Record<string, string> = { PER_BOOKING: 'booking', PER_PERSON: 'person', PER_DAY: 'day', PER_HOUR: 'hour' }

const BOOKING_NOTE = 'Bookings are completed by the user on www.ahoyboat.com; nothing is booked or reserved through this server.'
const API_DOWN = 'AhoyBoat data could not be loaded right now (the public API did not answer). Try again shortly; do not guess boats, prices or availability.'

/* ------------------------------------------------------------------ */
/* JSON Schemas (2020-12 dialect, also valid draft-07)                 */

const nullable = (type: string, description?: string): JsonSchema => ({ type: [type, 'null'], ...(description ? { description } : {}) })
const strings = (description?: string): JsonSchema => ({ type: 'array', items: { type: 'string' }, ...(description ? { description } : {}) })
const object = (properties: Record<string, JsonSchema>, description?: string): JsonSchema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
  ...(description ? { description } : {}),
})

const DATE_PATTERN = '^\\d{4}-\\d{2}-\\d{2}$'
const BOAT_ID_INPUT: JsonSchema = { type: 'string', minLength: 8, maxLength: 64, pattern: '^[A-Za-z0-9_-]+$', description: 'Boat id from search_boats.' }
const dateInput = (description: string): JsonSchema => ({ type: 'string', pattern: DATE_PATTERN, description })

const PRICE_SCHEMA = object(
  {
    rental_type: { type: 'string', description: 'hourly, daily, overnight or weekly_charter.' },
    amount: { type: 'number' },
    currency: nullable('string', 'Currency code exactly as the listing has it (e.g. TRY, EUR). Do not convert.'),
    per: { type: ['string', 'null'], enum: ['hour', 'day', 'night', 'week', null] },
  },
  'Price per rental unit as the captain listed it.',
)

const BOAT_RESULT_SCHEMA = object({
  id: { type: 'string' },
  title: nullable('string'),
  url: { type: 'string', description: 'Listing page; carries the dates when they were given.' },
  boat_type: nullable('string'),
  boat_type_label: nullable('string', 'As the Turkish site shows it.'),
  city: nullable('string'),
  marina: nullable('string'),
  country: nullable('string'),
  capacity: nullable('integer', 'Most guests the captain allows; null when not stated.'),
  cabins: nullable('integer'),
  berths: nullable('integer'),
  length_m: nullable('number'),
  year: nullable('integer'),
  rental_types: strings(),
  prices: { type: 'array', items: PRICE_SCHEMA },
  instant_booking: nullable('boolean', 'true: confirmed without waiting for the captain.'),
  cancellation_policy: nullable('string', 'flexible, moderate or strict.'),
  photo_url: nullable('string'),
  available: nullable('boolean', 'Only with dates: true when the calendar is free on all of them, false when not, null when not checked.'),
})

const LOCATION_MATCH_SCHEMA: JsonSchema = {
  ...object({
    kind: { type: 'string', enum: ['destination', 'city'] },
    query: { type: 'string' },
    slug: nullable('string'),
    name: nullable('string'),
  }),
  type: ['object', 'null'],
  description: 'How location was used: a destination (boats departing within its area) or a city name.',
}

const SEARCH_OUTPUT = object({
  location_match: LOCATION_MATCH_SCHEMA,
  start_date: nullable('string'),
  end_date: nullable('string'),
  total_matches: nullable('integer', 'Boats matching every filter; null when it cannot be known exactly.'),
  returned: { type: 'integer' },
  results: { type: 'array', items: BOAT_RESULT_SCHEMA },
  notes: strings(),
})

const DETAILS_OUTPUT = object({
  id: { type: 'string' },
  url: { type: 'string' },
  title: nullable('string'),
  boat_type: nullable('string'),
  boat_type_label: nullable('string'),
  description: nullable('string'),
  location: object({ country: nullable('string'), region: nullable('string'), city: nullable('string'), marina: nullable('string') }),
  capacity: nullable('integer'),
  cabins: nullable('integer'),
  berths: nullable('integer'),
  crew: nullable('integer'),
  length_m: nullable('number'),
  year: nullable('integer'),
  brand: nullable('string'),
  model: nullable('string'),
  rental_types: strings(),
  prices: { type: 'array', items: PRICE_SCHEMA },
  instant_booking: { type: 'boolean' },
  cancellation_policy: nullable('string'),
  cancellation_policy_label: nullable('string'),
  payment_terms: nullable('string', 'Deposit or payment rule as the listing shows it (Turkish).'),
  conditions: {
    type: 'array',
    items: object({ label: { type: 'string' }, value: { type: 'string' } }),
    description: 'Rules and fees as the listing shows them (Turkish).',
  },
  amenities: strings('Included in the price.'),
  paid_amenities: { type: 'array', items: object({ name: { type: 'string' }, price: nullable('number'), currency: nullable('string') }) },
  extras: { type: 'array', items: object({ name: { type: 'string' }, price: { type: 'number' }, currency: nullable('string'), per: nullable('string') }) },
  rules: nullable('string'),
  photos: strings(),
  missing: strings('Fields the captain has not filled in.'),
})

const AVAILABILITY_OUTPUT = object({
  boat_id: { type: 'string' },
  boat_title: nullable('string'),
  start_date: { type: 'string' },
  end_date: { type: 'string' },
  available: { type: 'boolean', description: 'The calendar is free on every day of the range (both ends included).' },
  conflicts: { type: 'array', items: object({ start_date: { type: 'string' }, end_date: { type: 'string' }, status: nullable('string') }) },
  instant_booking: { type: 'boolean' },
  booking_url: { type: 'string' },
  note: { type: 'string' },
})

const BOOKING_LINK_OUTPUT = object({
  boat_id: { type: 'string' },
  boat_title: nullable('string'),
  url: { type: 'string' },
  start_date: nullable('string'),
  end_date: nullable('string'),
  guests: nullable('integer'),
  capacity: nullable('integer'),
  instant_booking: { type: 'boolean' },
  warnings: strings(),
  note: { type: 'string' },
})

const DESTINATIONS_OUTPUT = object({
  destinations: {
    type: 'array',
    items: object({
      slug: { type: 'string' },
      name: { type: 'string' },
      kind: nullable('string'),
      parent: { ...object({ slug: { type: 'string' }, name: { type: 'string' } }), type: ['object', 'null'] },
      has_boats: { type: 'boolean' },
      url: nullable('string', 'Destination page; null while no boats depart from there.'),
    }),
  },
})

/* ------------------------------------------------------------------ */
/* Input validation                                                    */

// Assistants often send null or "" for "not given".
const absent = (v: unknown) => (v === null || (typeof v === 'string' && !v.trim()) ? undefined : v)
const optional = <T extends z.ZodTypeAny>(schema: T) => z.preprocess(absent, schema.optional())

const DATE = z.string().refine(v => isRealDate(v), 'use a real date in the format YYYY-MM-DD')
const BOAT_ID = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{8,64}$/, 'not an AhoyBoat listing id; take ids from search_boats')

const INPUTS = {
  search_boats: z
    .object({
      location: optional(z.string().trim().max(80)),
      boat_type: optional(z.enum(BOAT_TYPES)),
      rental_type: optional(z.enum(RENTAL_TYPES)),
      guests: optional(z.number().int().min(1).max(500)),
      start_date: optional(DATE),
      end_date: optional(DATE),
      limit: optional(z.number().int().min(1).max(MAX_LIMIT)),
    })
    .strict(),
  get_boat_details: z.object({ boat_id: BOAT_ID }).strict(),
  check_availability: z.object({ boat_id: BOAT_ID, start_date: DATE, end_date: DATE }).strict(),
  get_booking_link: z
    .object({ boat_id: BOAT_ID, start_date: optional(DATE), end_date: optional(DATE), guests: optional(z.number().int().min(1).max(500)) })
    .strict(),
  list_destinations: z.object({}).strict(),
}

type ToolName = keyof typeof INPUTS

interface ToolDefinition {
  name: ToolName
  title: string
  description: string
  inputSchema: JsonSchema & { type: 'object' }
  outputSchema: JsonSchema
  annotations: JsonSchema
}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }

/** tools/list, in a fixed order (stable for client caches). */
export const TOOL_DEFINITIONS = [
  {
    name: 'search_boats',
    title: 'Search boats',
    description:
      'Search boats published on AhoyBoat (Türkiye). All filters are optional. location is matched to an AhoyBoat destination by name or slug (accents and case ignored, e.g. "cesme" = Çeşme) and then finds boats departing within that area; otherwise it is used as a city name. guests keeps boats whose stated capacity is high enough. With start_date (and end_date), each of the first 10 results is marked available or not on the listing calendar. Prices are per rental unit, as the captain listed them.',
    inputSchema: {
      type: 'object',
      properties: {
        location: {
          type: 'string',
          maxLength: 80,
          description: 'Place as the user wrote it, e.g. "Bodrum", "Göcek", "cesme", or a slug from list_destinations.',
        },
        boat_type: {
          type: 'string',
          enum: [...BOAT_TYPES],
          description: 'gulet; sailboat (yelkenli); catamaran (katamaran); motoryacht (motoryat); rib (şişme bot).',
        },
        rental_type: {
          type: 'string',
          enum: [...RENTAL_TYPES],
          description: 'hourly (saatlik), daily (günlük), overnight (konaklamalı, sleeping on board), weekly_charter (haftalık, e.g. a blue cruise).',
        },
        guests: { type: 'integer', minimum: 1, maximum: 500, description: 'Number of people.' },
        start_date: dateInput('First day, YYYY-MM-DD, today or later (Türkiye time).'),
        end_date: dateInput('Last day, YYYY-MM-DD; needs start_date. Leave out for a single day.'),
        limit: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT, description: 'How many boats to return.' },
      },
      additionalProperties: false,
    },
    outputSchema: SEARCH_OUTPUT,
    annotations: { title: 'Search boats', ...READ_ONLY },
  },
  {
    name: 'get_boat_details',
    title: 'Boat details',
    description:
      'The full public listing of one boat: location, capacity and specs, rental types and prices as listed, payment and cancellation terms, included and extra costs, amenities, rules and photos. Fields the captain has not filled in are null and named in missing.',
    inputSchema: { type: 'object', properties: { boat_id: BOAT_ID_INPUT }, required: ['boat_id'], additionalProperties: false },
    outputSchema: DETAILS_OUTPUT,
    annotations: { title: 'Boat details', ...READ_ONLY },
  },
  {
    name: 'check_availability',
    title: 'Check availability',
    description:
      "Whether a boat's calendar is free from start_date to end_date (both days included), by the same rule as the listing page: requested, approved and captain-blocked days all count as taken. A free calendar is not a booking: the captain still approves the request unless the listing has instant booking.",
    inputSchema: {
      type: 'object',
      properties: {
        boat_id: BOAT_ID_INPUT,
        start_date: dateInput('First day, YYYY-MM-DD, today or later (Türkiye time).'),
        end_date: dateInput('Last day, YYYY-MM-DD; the same as start_date for one day.'),
      },
      required: ['boat_id', 'start_date', 'end_date'],
      additionalProperties: false,
    },
    outputSchema: AVAILABILITY_OUTPUT,
    annotations: { title: 'Check availability', ...READ_ONLY },
  },
  {
    name: 'get_booking_link',
    title: 'Get booking link',
    description:
      "Link to the boat's listing page on www.ahoyboat.com, opened with the given dates, where the user completes the booking request themselves. It does not book or reserve anything. The page has no guest-count parameter: guests are chosen on the website, and the tool warns when they exceed the stated capacity.",
    inputSchema: {
      type: 'object',
      properties: {
        boat_id: BOAT_ID_INPUT,
        start_date: dateInput('First day, YYYY-MM-DD, today or later (Türkiye time).'),
        end_date: dateInput('Last day, YYYY-MM-DD; needs start_date.'),
        guests: { type: 'integer', minimum: 1, maximum: 500, description: "Number of people, checked against the boat's capacity." },
      },
      required: ['boat_id'],
      additionalProperties: false,
    },
    outputSchema: BOOKING_LINK_OUTPUT,
    annotations: { title: 'Get booking link', ...READ_ONLY },
  },
  {
    name: 'list_destinations',
    title: 'List destinations',
    description:
      'AhoyBoat destinations (provinces, districts and neighbourhoods) with slug, name, parent and has_boats (whether boats depart from there). Use a name or slug as location in search_boats.',
    inputSchema: { type: 'object', additionalProperties: false },
    outputSchema: DESTINATIONS_OUTPUT,
    annotations: { title: 'List destinations', ...READ_ONLY },
  },
] satisfies ToolDefinition[]

export function hasTool(name: string): name is ToolName {
  return Object.prototype.hasOwnProperty.call(INPUTS, name)
}

/** Runs a tool. Bad input and upstream failures come back as isError results the model can act on. */
export async function callTool(name: ToolName, args: Record<string, unknown>): Promise<ToolResult> {
  const parsed = INPUTS[name].safeParse(args)
  if (!parsed.success) {
    const issues = parsed.error.issues.map(i => `${i.path.join('.') || 'arguments'}: ${i.message}`)
    return toolError(`Invalid arguments for ${name}. ${issues.join('; ')}.`)
  }
  try {
    switch (name) {
      case 'search_boats':
        return await searchBoats(parsed.data as z.infer<typeof INPUTS.search_boats>)
      case 'get_boat_details':
        return await getBoatDetails(parsed.data as z.infer<typeof INPUTS.get_boat_details>)
      case 'check_availability':
        return await checkAvailability(parsed.data as z.infer<typeof INPUTS.check_availability>)
      case 'get_booking_link':
        return await getBookingLink(parsed.data as z.infer<typeof INPUTS.get_booking_link>)
      case 'list_destinations':
        return await listDestinations()
    }
  } catch (err) {
    console.error(`MCP: tool ${name} failed:`, err)
    return toolError('The tool failed unexpectedly. Try again; do not guess the answer.')
  }
}

export function toolError(text: string): ToolResult {
  return { content: [{ type: 'text', text }], isError: true }
}

function done(text: string, structured: Record<string, unknown>): ToolResult {
  return { content: [{ type: 'text', text }], structuredContent: structured }
}

/* ------------------------------------------------------------------ */
/* Shared mapping                                                      */

type Price = { rental_type: string; amount: number; currency: string | null; per: string | null }

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? cleanText(v.trim()) : null)

/** Like the listing page: only prices above zero are shown. */
function readPrices(pricing: { listingModelKey: string; price: number; currency: string }[] | undefined): Price[] {
  return (pricing ?? [])
    .filter(p => typeof p.price === 'number' && p.price > 0)
    .map(p => ({ rental_type: p.listingModelKey, amount: p.price, currency: text(p.currency), per: PER[p.listingModelKey] ?? null }))
}

const priceText = (prices: Price[]) => prices.map(p => `${money(p.amount, p.currency)} per ${p.per ?? p.rental_type}`).join(', ') || 'no price listed'
const typeText = (key: string | null, label: string | null) => (key && TYPE_EN[key]) || label

function notFound(id: string): ToolResult {
  return toolError(`No published boat has the id "${id}". It may have been unpublished or the id is wrong; use search_boats to find boats.`)
}

/* ------------------------------------------------------------------ */
/* search_boats                                                        */

type LocationMatch = { kind: 'destination' | 'city'; query: string; slug: string | null; name: string | null }

function findDestination(list: DestinationCard[], location: string): DestinationCard | undefined {
  const name = fold(location)
  const slug = slugify(location)
  return list.find(d => fold(d.name) === name || d.slug === slug)
}

async function searchBoats(args: z.infer<typeof INPUTS.search_boats>): Promise<ToolResult> {
  const range = readRange(args.start_date, args.end_date)
  if (typeof range === 'string') return toolError(range)
  const limit = args.limit ?? DEFAULT_LIMIT
  const notes: string[] = []

  const query: BoatSearchQuery = { boatType: args.boat_type, listingModel: args.rental_type }
  let match: LocationMatch | null = null
  if (args.location) {
    const destinations = await fetchDestinationList()
    if (!destinations.ok) notes.push('The destination list could not be loaded, so location was used as a city name.')
    const hit = destinations.ok ? findDestination(destinations.data, args.location) : undefined
    if (hit) {
      query.destination = hit.slug
      match = { kind: 'destination', query: args.location, slug: hit.slug, name: hit.name }
    } else {
      query.city = args.location
      match = { kind: 'city', query: args.location, slug: null, name: null }
    }
  }

  const list = await fetchBoatList(query)
  if (!list.ok) return toolError(API_DOWN)

  let items = list.data.items
  let total: number | null = list.data.total
  if (args.guests) {
    const guests = args.guests
    const unstated = items.filter(b => toCount(b.capacity) === null).length
    items = items.filter(b => (toCount(b.capacity) ?? 0) >= guests)
    // The guest filter runs here, on one page of results; past that page the count is unknown.
    total = list.data.total <= list.data.items.length ? items.length : null
    if (unstated > 0) notes.push(`${unstated} boat(s) without a stated capacity were left out.`)
    if (total === null) notes.push(`More than ${SEARCH_POOL} boats match the other filters; only the first ${SEARCH_POOL} were checked for capacity.`)
  }
  const shown = items.slice(0, limit)

  const available = new Map<string, boolean | null>()
  if (range) {
    const checked = shown.slice(0, MAX_AVAILABILITY_CHECKS)
    const calendars = await Promise.all(checked.map(b => fetchBlockedRanges(b.id)))
    let failed = 0
    checked.forEach((b, i) => {
      const calendar = calendars[i]
      if (!calendar?.ok) {
        failed++
        return available.set(b.id, null)
      }
      const hits = calendar.data.map(r => overlapsRange(r, range))
      available.set(b.id, hits.includes(true) ? false : hits.includes(null) ? null : true)
    })
    if (failed > 0) notes.push(`The calendar of ${failed} boat(s) could not be read; available is null for them.`)
    if (shown.length > checked.length) notes.push(`Only the first ${checked.length} results were checked for these dates; available is null for the rest.`)
  }

  // Like the site's search: the link carries end= only when an end date was given.
  const link = range ? { start: range.start, end: args.end_date ? range.end : null } : null
  const results = shown.map(b => boatResult(b, link, available.get(b.id) ?? null))
  const structured = {
    location_match: match,
    start_date: range?.start ?? null,
    end_date: range?.end ?? null,
    total_matches: total,
    returned: results.length,
    results,
    notes,
  }
  return done(searchText(structured, range), structured)
}

function boatResult(b: PublicBoatSummary, link: { start: string; end: string | null } | null, available: boolean | null) {
  return {
    id: b.id,
    title: text(b.title),
    url: listingUrl(b.id, link),
    boat_type: b.boatType?.key ?? null,
    boat_type_label: boatTypeLabel(b.boatType, boatT),
    city: text(b.city),
    marina: text(b.marina),
    country: text(b.country),
    capacity: toCount(b.capacity),
    cabins: toCount(b.cabinCount),
    berths: toCount(b.berths),
    length_m: toPositive(b.length),
    year: toCount(b.productionYear),
    rental_types: (b.listingModels ?? []).map(m => m.key),
    prices: readPrices(b.pricing),
    instant_booking: typeof b.instantBooking === 'boolean' ? b.instantBooking : null,
    cancellation_policy: b.cancellationPolicy ?? null,
    photo_url: text(b.coverPhotoUrl),
    available,
  }
}

function searchText(
  s: { location_match: LocationMatch | null; total_matches: number | null; results: ReturnType<typeof boatResult>[]; notes: string[] },
  range: DateRange | null,
): string {
  const where = s.location_match
    ? s.location_match.kind === 'destination'
      ? ` departing from the ${s.location_match.name} area (destination "${s.location_match.slug}")`
      : ` with city matching "${s.location_match.query}"`
    : ''
  const lines: string[] = []
  if (s.results.length === 0) lines.push(`No published boats${where} match these filters.`)
  else {
    const count = s.total_matches === null ? `${s.results.length} boats shown` : `${s.total_matches} boat(s) match, ${s.results.length} shown`
    lines.push(`${count}${where}${range ? `, dates ${range.start} to ${range.end}` : ''}:`)
  }
  s.results.forEach((r, i) => {
    const facts = [
      typeText(r.boat_type, r.boat_type_label),
      [r.city, r.marina].filter(Boolean).join(', ') || null,
      r.capacity ? `up to ${r.capacity} ${r.capacity === 1 ? 'guest' : 'guests'}` : 'capacity not stated',
      priceText(r.prices),
    ].filter(Boolean)
    const calendar = !range
      ? ''
      : r.available === true
        ? ' · calendar free on these dates'
        : r.available === false
          ? ' · NOT free on these dates'
          : ' · calendar unknown'
    lines.push(`${i + 1}. ${r.title ?? 'Untitled listing'} — ${facts.join(' · ')}${calendar}`, `   id ${r.id} · ${r.url}`)
  })
  for (const n of s.notes) lines.push(`Note: ${n}`)
  lines.push(`Prices are as each captain listed them. ${BOOKING_NOTE}`)
  return lines.join('\n')
}

/* ------------------------------------------------------------------ */
/* get_boat_details                                                    */

async function getBoatDetails(args: z.infer<typeof INPUTS.get_boat_details>): Promise<ToolResult> {
  const res = await fetchBoatDetail(args.boat_id)
  if (!res.ok) return res.notFound ? notFound(args.boat_id) : toolError(API_DOWN)
  const boat = res.data
  const view = toBoatDetailViewModel(boat)
  const feature = (key: string) => text(boat.features.find(f => f.key === key)?.value)
  const rules = (boat.structuredRules ?? {}) as Record<string, unknown>
  const crewRaw = Number(feature('number_of_crew_members'))

  const details = {
    id: boat.id,
    url: listingUrl(boat.id),
    title: text(boat.title),
    boat_type: boat.boatType?.key ?? null,
    boat_type_label: boatTypeLabel(boat.boatType, boatT),
    description: clip(boat.description, 2000),
    location: {
      country: text(view.location?.country),
      region: text(view.location?.region),
      city: text(view.location?.city),
      marina: text(view.location?.marina),
    },
    capacity: toCount(feature('capacity')),
    cabins: toCount(feature('number_of_cabins_for_customer_without_crew')),
    berths: toCount(feature('maximum_sleeps_berths')),
    crew: Number.isInteger(crewRaw) && crewRaw >= 0 && feature('number_of_crew_members') !== null ? crewRaw : null,
    length_m: toPositive(feature('length_ft_m')),
    year: toCount(feature('year_of_manufacture')),
    brand: feature('manufacturer_brand'),
    model: feature('model'),
    rental_types: boat.listingModels.map(m => m.key),
    prices: readPrices(boat.pricing),
    instant_booking: boat.approvalType === ApprovalType.INSTANT,
    cancellation_policy: text(rules.cancellation_policy),
    cancellation_policy_label: text([view.cancellationLabel, view.cancellationText].filter(Boolean).join(': ')),
    payment_terms: text(view.depositLabel),
    conditions: view.policyLines.filter(l => text(l.label) && text(l.value)).map(l => ({ label: text(l.label)!, value: text(l.value)! })),
    amenities: boat.amenities.filter(a => a.isIncluded).map(a => cleanText(a.label)),
    paid_amenities: boat.amenities
      .filter(a => a.isExtra)
      .map(a => ({ name: cleanText(a.label), price: typeof a.extraPrice === 'number' && a.extraPrice > 0 ? a.extraPrice : null, currency: text(a.currency) })),
    extras: boat.extras.map(e => ({ name: cleanText(e.name), price: e.price, currency: text(e.currency), per: EXTRA_PER[e.pricingType] ?? null })),
    rules: clip(view.rules, 1500),
    photos: view.gallery.slice(0, 6).map(p => p.url),
    missing: [] as string[],
  }
  const required: [string, unknown][] = [
    ['description', details.description],
    ['city', details.location.city],
    ['capacity', details.capacity],
    ['cabins', details.cabins],
    ['length', details.length_m],
    ['year', details.year],
    ['prices', details.prices.length ? details.prices : null],
    ['cancellation policy', details.cancellation_policy],
    ['photos', details.photos.length ? details.photos : null],
  ]
  details.missing = required.filter(([, v]) => v === null).map(([k]) => k)
  return done(detailsText(details), details)
}

function detailsText(d: {
  id: string
  url: string
  title: string | null
  boat_type: string | null
  boat_type_label: string | null
  description: string | null
  location: Record<string, string | null>
  capacity: number | null
  cabins: number | null
  berths: number | null
  crew: number | null
  length_m: number | null
  year: number | null
  brand: string | null
  model: string | null
  prices: Price[]
  instant_booking: boolean
  cancellation_policy: string | null
  payment_terms: string | null
  conditions: { label: string; value: string }[]
  amenities: string[]
  paid_amenities: { name: string }[]
  extras: { name: string; price: number; currency: string | null; per: string | null }[]
  missing: string[]
}): string {
  const place = [d.location.marina, d.location.city, d.location.region, d.location.country].filter(Boolean).join(', ')
  const specs = [
    d.capacity ? `up to ${d.capacity} ${d.capacity === 1 ? 'guest' : 'guests'}` : null,
    d.cabins ? `${d.cabins} cabin(s)` : null,
    d.berths ? `${d.berths} berth(s)` : null,
    d.crew !== null ? `${d.crew} crew` : null,
    d.length_m ? `${d.length_m} m` : null,
    d.year ? `built ${d.year}` : null,
    brandModelText(d.brand, d.model),
  ].filter(Boolean)
  const lines = [
    `${d.title ?? 'Untitled listing'} (id ${d.id}) — ${typeText(d.boat_type, d.boat_type_label) ?? 'boat'}${place ? ` in ${place}` : ''}`,
    specs.length ? specs.join(' · ') : '',
    `Prices: ${d.prices.map(p => `${money(p.amount, p.currency)} per ${p.per ?? p.rental_type} (${p.rental_type})`).join(', ') || 'none listed'}`,
    `Booking: ${d.instant_booking ? 'instant booking (confirmed without waiting)' : 'the captain approves each request'}. Cancellation: ${d.cancellation_policy ?? 'not stated'}. Payment: ${d.payment_terms ?? 'not stated'}.`,
    d.conditions.length ? `Conditions: ${d.conditions.map(c => `${c.label}: ${c.value}`).join('; ')}` : '',
    d.amenities.length ? `Included: ${d.amenities.join(', ')}` : '',
    d.paid_amenities.length || d.extras.length
      ? `Paid extras: ${[...d.paid_amenities.map(a => a.name), ...d.extras.map(e => `${e.name} (${money(e.price, e.currency)}${e.per ? ` per ${e.per}` : ''})`)].join(', ')}`
      : '',
    d.description ? `Description: ${clip(d.description, 400)}` : '',
    d.missing.length ? `Not stated on the listing: ${d.missing.join(', ')}.` : '',
    `Listing: ${d.url}`,
    BOOKING_NOTE,
  ]
  return lines.filter(Boolean).join('\n')
}

/* ------------------------------------------------------------------ */
/* check_availability                                                  */

async function checkAvailability(args: z.infer<typeof INPUTS.check_availability>): Promise<ToolResult> {
  const range = readRange(args.start_date, args.end_date)
  if (typeof range === 'string') return toolError(range)
  if (!range) return toolError('start_date and end_date are required.')
  // The calendar endpoint answers for any id, so the listing is checked first.
  const boat = await fetchBoatDetail(args.boat_id)
  if (!boat.ok) return boat.notFound ? notFound(args.boat_id) : toolError(API_DOWN)
  const calendar = await fetchBlockedRanges(args.boat_id)
  if (!calendar.ok) return toolError(API_DOWN)

  const checks = calendar.data.map(r => ({ r, hit: overlapsRange(r, range) }))
  if (checks.some(c => c.hit === null))
    return toolError("The boat's calendar could not be read. Do not assume the dates are free; try again or ask the captain on the website.")
  const conflicts = checks
    .filter(c => c.hit)
    .map(({ r }) => ({ start_date: istanbulDate(new Date(r.startDate)), end_date: istanbulDate(new Date(r.endDate)), status: text(r.status) }))
  const instant = boat.data.approvalType === ApprovalType.INSTANT
  const title = text(boat.data.title)
  const note = `Pre-check against the listing calendar only. ${instant ? 'This listing has instant booking: a request on free dates is confirmed without waiting.' : 'The captain still has to approve the request.'} ${BOOKING_NOTE}`
  const structured = {
    boat_id: args.boat_id,
    boat_title: title,
    start_date: range.start,
    end_date: range.end,
    available: conflicts.length === 0,
    conflicts,
    instant_booking: instant,
    booking_url: listingUrl(args.boat_id, range),
    note,
  }
  const verdict = structured.available
    ? 'the calendar is free'
    : `the calendar is NOT free (taken: ${conflicts.map(c => `${c.start_date} to ${c.end_date}${c.status ? ` ${c.status.toLowerCase()}` : ''}`).join('; ')})`
  return done(
    `${title ?? 'Boat'} (id ${args.boat_id}), ${range.start} to ${range.end}: ${verdict}.\n${note}\nListing with these dates: ${structured.booking_url}`,
    structured,
  )
}

/* ------------------------------------------------------------------ */
/* get_booking_link                                                    */

async function getBookingLink(args: z.infer<typeof INPUTS.get_booking_link>): Promise<ToolResult> {
  const range = readRange(args.start_date, args.end_date)
  if (typeof range === 'string') return toolError(range)
  const boat = await fetchBoatDetail(args.boat_id)
  if (!boat.ok) return boat.notFound ? notFound(args.boat_id) : toolError(API_DOWN)

  const capacity = toCount(boat.data.features.find(f => f.key === 'capacity')?.value)
  const instant = boat.data.approvalType === ApprovalType.INSTANT
  const warnings: string[] = []
  if (args.guests && capacity && args.guests > capacity) warnings.push(`${args.guests} guests is more than this boat's stated capacity of ${capacity}.`)
  if (args.guests && !capacity) warnings.push('The listing does not state a capacity; the user should confirm the guest count with the captain.')
  // A single date opens the listing with that day only, as the site's own search does.
  const url = listingUrl(args.boat_id, range ? { start: range.start, end: args.end_date ? range.end : null } : null)
  const steps = range ? 'The page opens with these dates selected' : 'The user picks the dates on the page'
  const guestsText = args.guests ? `; the guest count (${args.guests}) is chosen on the website, the link does not carry it` : ''
  const note = `${steps}${guestsText}. The user sends the booking request on the website; ${instant ? 'this listing has instant booking' : 'the captain then approves or declines it'}. Nothing has been booked or reserved.`
  const structured = {
    boat_id: args.boat_id,
    boat_title: text(boat.data.title),
    url,
    start_date: range?.start ?? null,
    end_date: range && args.end_date ? range.end : null,
    guests: args.guests ?? null,
    capacity,
    instant_booking: instant,
    warnings,
    note,
  }
  const lines = [`Booking link for ${structured.boat_title ?? 'this boat'}: ${url}`, note, ...warnings.map(w => `Warning: ${w}`)]
  return done(lines.join('\n'), structured)
}

/* ------------------------------------------------------------------ */
/* list_destinations                                                   */

async function listDestinations(): Promise<ToolResult> {
  const res = await fetchDestinationList()
  if (!res.ok) return toolError(API_DOWN)
  const destinations = res.data
    .filter(d => typeof d.slug === 'string' && typeof d.name === 'string')
    .map(d => {
      const hasBoats = typeof d.boatCount === 'number' && d.boatCount > 0
      return {
        slug: d.slug,
        name: cleanText(d.name),
        kind: text(d.kind)?.toLowerCase() ?? null,
        parent: d.parent ? { slug: d.parent.slug, name: cleanText(d.parent.name) } : null,
        has_boats: hasBoats,
        // Same rule as sitemap.xml and llms.txt: no links to pages without boats.
        url: hasBoats ? `${SITE_URL}/tekne-kiralama/${encodeURIComponent(d.slug)}` : null,
      }
    })
  const lines = destinations.length
    ? destinations.map(
        d =>
          `- ${d.name} (${d.slug})${d.kind ? `, ${d.kind}` : ''}${d.parent ? ` in ${d.parent.name}` : ''}: ${d.has_boats ? `boats depart from here · ${d.url}` : 'no boats listed yet'}`,
      )
    : ['No destinations are published yet.']
  return done(['AhoyBoat destinations (use the name or slug as location in search_boats):', ...lines].join('\n'), { destinations })
}

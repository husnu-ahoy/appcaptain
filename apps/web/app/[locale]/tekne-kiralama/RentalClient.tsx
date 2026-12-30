'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { useRouter } from '@/i18n/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDownWideNarrow,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ListIcon,
  Mail,
  MapIcon,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { spreadCaptains, type RentalSearch } from '@ahoy/shared'
import { fetchBoatsInArea, fetchTakenBoats, type PublicBoatSummary } from '@/lib/api'
import { NearMeNote, NearMeRow } from '@/components/search/NearMe'
import { NEAR_ENOUGH_KM, NEAR_PARAM, useNearMe } from '@/lib/myLocation'
import { alternativeText, boatsAround, boxOf, byPlace, distanceKm, isOneCity, kmText, nearbyText, nearestPlaces, searchQuery, type NearbyBoat } from '@/lib/alternatives'
import { useGoogleMapsAuthFailed } from '@ahoy/ui/places'
import MapErrorBoundary from '@/components/map/MapErrorBoundary'
import MapsProvider, { hasGoogleMaps } from '@/components/map/MapsProvider'
import PlaceSearchBox from '@/components/map/PlaceSearchBox'
import { formatBBox, type BBox, type GeoArea } from '@/lib/geoArea'
import BoatListCard from '@/components/boats/BoatListCard'
import { INTL_LOCALE } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import { boatTypeLabel, formatDayMonth, formatMoney, listingModelLabel, lowestPrice, toISODate } from '@/lib/boatFormat'
import { IconPaw, IconSnowflake } from '@tabler/icons-react'
import { MeetingPin } from '@/components/icons/ahoyIcons'
import { AMENITY_ICONS, DEFAULT_AMENITY_ICON } from '@/components/listing/featureIcons'
import { BOAT_TYPE_PHOTO, CORE_BOAT_TYPES, DEFAULT_BOAT_PHOTO } from './BoatTypeArt'
import { parseDate } from '@/lib/bookingPrice'
import { placeMatches } from '@/lib/places'
import { listingPathOf } from '@/lib/listingUrl'
import { amenityLabel as amenityName } from '@/components/listing/amenityCatalog'
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/contact'
import PickerSheet from '@/components/sh/PickerSheet'
import RangeCalendar from '@/components/sh/RangeCalendar'
import DolphinMascot from '@/components/sh/DolphinMascot'

// The map loads only where it is shown (Google bills each map load).
const BoatMap = dynamic(() => import('@/components/map/BoatMap'), {
  ssr: false,
  loading: () => <div className="sh-map sh-map--loading" aria-hidden="true" />,
})

const NO_BOATS: PublicBoatSummary[] = []

type Sort = 'recommended' | 'distance' | 'price-asc' | 'price-desc' | 'newest' | 'capacity'
/** Sıralamalar; adları dil dosyasında (rental.sorts). */
const SORTS: Sort[] = ['recommended', 'price-asc', 'price-desc', 'capacity', 'newest']

export type Range = [number, number]

/** Kışa uygun: ısıtması olan tekneler (imkan kataloğundaki ısıtma anahtarları). */
const WINTER_AMENITY_KEYS = ['heating_isinma_webasto']
/** En iyi puanlı ilanlar: misafir puanı bu değer ve üzeri. */
const TOP_RATING = 4.5
/** İmkanlar listesinde baştan görünen madde sayısı; kalanı "Devamını gör" ile açılır. */
const AMENITY_PREVIEW = 6
const isWinterReady = (b: PublicBoatSummary) => (b.amenities ?? []).some(a => WINTER_AMENITY_KEYS.includes(a.key))

/** İlanlardaki şehirler ve ilan sayıları, çoktan aza. */
function cityCounts(list: PublicBoatSummary[]): [string, number][] {
  const m = new Map<string, number>()
  for (const b of list) if (b.city) m.set(b.city, (m.get(b.city) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

interface Filters {
  city: string
  types: string[]
  models: string[]
  price: Range
  instant: boolean
  flexible: boolean
  pets: boolean
  winter: boolean
  topRated: boolean
  amenities: string[]
  guests: number
  length: Range
  power: Range
}

interface Bounds {
  price: Range
  length: Range
  power: Range
  currency: string
  maxGuests: number
}

/** Değerleri adım katlarına yuvarlayarak kaydırıcı sınırı üretir. */
export function niceBounds(values: number[], step: number): Range {
  if (values.length === 0) return [0, step]
  const lo = Math.floor(Math.min(...values) / step) * step
  const hi = Math.ceil(Math.max(...values) / step) * step
  return [lo, hi > lo ? hi : lo + step]
}

const priceStep = (r: Range) => (r[1] - r[0] <= 2000 ? 50 : r[1] - r[0] <= 10000 ? 100 : 500)
const isFull = (r: Range, b: Range) => r[0] <= b[0] && r[1] >= b[1]
const inRange = (v: number | null | undefined, r: Range, b: Range) => isFull(r, b) || (v != null && v >= r[0] && v <= r[1])

interface Props {
  boats: PublicBoatSummary[]
  initialCity: string
  initialType: string
  /** Kiralama türü (ör. weekly_charter — ana sayfadaki "Mavi Yolculuk" sekmesi) */
  initialModel: string
  /** Ana sayfa aramasından gelen check-in / check-out ("2026-11-29") */
  initialStart?: string
  initialEnd?: string
  /** Ana sayfadan gelen saatlik kiralama saatleri; yalnızca tek günlük aramada ilana taşınır. */
  initialTimes?: { from: string; to: string } | null
  /** A searched place or map area from the URL (?place=&bbox=), with its boats from the server. */
  initialArea?: GeoArea | null
  initialAreaBoats?: PublicBoatSummary[] | null
  /** ?yakin=1: the "Konumun" search, nearest first. */
  initialNear?: boolean
  destination?: DestinationView | null
  /** Rendered under the results: the destination's texts and links. */
  extra?: ReactNode
  /** A boat-type page's own type and city (/gulet-kiralama/bodrum): its address already says them, so the query leaves them out. */
  preset?: { types?: string[]; city?: string }
}

/** A destination page (/tekne-kiralama/{slug}): the page fixes the area. */
export interface DestinationView {
  slug: string
  /** The place: "Bodrum". */
  name: string
  /** The admin's own page title; null for the standard "Bodrum Tekne Kiralama". */
  title: string | null
  parent: { slug: string; name: string } | null
  /** Destinations in it, or else around it: the links under the page title. */
  places: { slug: string; name: string; boatCount: number }[]
  /** Are `places` inside it, or around it? */
  placesInside: boolean
  /** GeoJSON outline of its area, drawn on the map. */
  outline: unknown
}

interface TripDates {
  start: Date | null
  end: Date | null
}

/** Geçmiş ya da ters sıralı tarihleri yok sayar. */
function readDates(start?: string, end?: string): TripDates {
  const s = parseDate(start)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (!s || s < today) return { start: null, end: null }
  const e = parseDate(end)
  return { start: s, end: e && e >= s ? e : null }
}

interface Suggestion {
  boat: PublicBoatSummary
  query?: string
  mark: { kind: 'time'; text: string }
}
const SUGGESTION_PREVIEW = 6

/** Sonuçların altındaki işaretli öneriler: başka zamanda boş olan tekneler. */
function Suggestions({ title, text, items }: { title: string; text: string; items: Suggestion[] }) {
  const t = useTranslations('rental')
  const [all, setAll] = useState(false)
  if (items.length === 0) return null
  return (
    <section className="sh-rl-more">
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="sh-bgrid sh-bgrid--rl">
        {(all ? items : items.slice(0, SUGGESTION_PREVIEW)).map(({ boat, query, mark }) => (
          <BoatListCard key={boat.id} boat={boat} query={query} mark={mark} />
        ))}
      </div>
      {items.length > SUGGESTION_PREVIEW && !all && (
        <button type="button" className="sh-ld-outline" onClick={() => setAll(true)}>
          {t('showMore', { count: items.length - SUGGESTION_PREVIEW })}
        </button>
      )}
    </section>
  )
}

/** Listede bir yerin ilanları bitip yakındaki bir yerinkiler başlarken araya giren kutu. */
function PlaceTurn({ place, away, children }: { place: string; away: string | null; children: ReactNode }) {
  return (
    <div className="sh-turn">
      <MeetingPin className="sh-turn-ico" size={34} strokeWidth={1.5} aria-hidden="true" />
      <h3>{place}</h3>
      <p>{children}</p>
      {away && <small>{away}</small>}
    </div>
  )
}

export default function RentalClient({
  boats,
  initialCity,
  initialType,
  initialModel,
  initialStart,
  initialEnd,
  initialTimes = null,
  initialArea = null,
  initialAreaBoats = null,
  initialNear = false,
  destination = null,
  extra = null,
  preset,
}: Props) {
  const t = useTranslations('rental')
  const boatT = useTranslations('boat')
  const common = useTranslations('common')
  const locale = useLocale()
  const amenityLabel = useCallback((key: string, fallback: string) => amenityName(key, boatT, fallback), [boatT])
  const router = useRouter()
  // Map search: PostGIS on the API picks the boats in the area; every filter below still applies.
  const [area, setArea] = useState<GeoArea | null>(initialArea)
  const [areaBoats, setAreaBoats] = useState<PublicBoatSummary[] | null>(initialArea ? (initialAreaBoats ?? []) : null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const areaKey = area ? formatBBox(area.bbox) : ''
  const serverAreaKey = useRef(initialArea ? formatBBox(initialArea.bbox) : '')
  const source = useMemo(() => (area ? (areaBoats ?? NO_BOATS) : boats), [area, areaBoats, boats])

  useEffect(() => {
    if (!areaKey) {
      setAreaBoats(null)
      setSearchError(null)
      setSearching(false)
      return
    }
    if (areaKey === serverAreaKey.current) {
      serverAreaKey.current = '' // the server already sent these boats
      return
    }
    const controller = new AbortController()
    setSearching(true)
    setSearchError(null)
    fetchBoatsInArea(areaKey, locale, controller.signal)
      .then(r => setAreaBoats(r.items))
      .catch(() => {
        if (controller.signal.aborted) return
        setAreaBoats([])
        setSearchError(t('searchError'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false)
      })
    return () => controller.abort()
  }, [areaKey, t, locale])

  // Sayfa her ekranda haritasız (liste) açılır; harita "Haritada göster" / "Harita" butonuyla açılır:
  // geniş ekranda listenin yanında, telefonda tam ekran.
  // A key Google rejects (wrong domain, API off) behaves like no key: the list as before.
  const mapsRejected = useGoogleMapsAuthFailed()
  const mapsOn = hasGoogleMaps && !mapsRejected
  const [viewChoice, setViewChoice] = useState<'list' | 'map'>('list')
  const layout: 'list' | 'map' = mapsOn ? viewChoice : 'list'
  const mapVisible = mapsOn && viewChoice === 'map'
  const toggleMap = () => setViewChoice(mapVisible ? 'list' : 'map')
  const [activeId, setActiveId] = useState<string | null>(null)
  const bounds = useMemo<Bounds>(() => {
    const prices = boats.map(b => lowestPrice(b.pricing)?.price).filter((v): v is number => v != null)
    const rawPrice = niceBounds(prices, 10)
    return {
      price: niceBounds(prices, priceStep(rawPrice)),
      length: niceBounds(boats.map(b => b.length).filter((v): v is number => v != null), 1),
      power: niceBounds(boats.map(b => b.enginePowerHp).filter((v): v is number => v != null), 10),
      currency: boats.flatMap(b => b.pricing)[0]?.currency ?? 'TRY',
      maxGuests: Math.max(12, ...boats.map(b => b.capacity ?? 0)),
    }
  }, [boats])

  const blank = useMemo<Filters>(
    () => ({
      city: '',
      types: [],
      models: [],
      price: bounds.price,
      instant: false,
      flexible: false,
      pets: false,
      winter: false,
      topRated: false,
      amenities: [],
      guests: 0,
      length: bounds.length,
      power: bounds.power,
    }),
    [bounds],
  )

  const [f, setF] = useState<Filters>(() => ({
    ...blank,
    city: initialCity,
    types: initialType ? initialType.split(',').filter(Boolean) : [],
    models: initialModel ? initialModel.split(',').filter(Boolean) : [],
  }))
  // Seçilen tarihte dolu tekneler listeden ayrılır (aşağıda `taken`); tarih ilan sayfasına da taşınır.
  const [dates, setDates] = useState<TripDates>(() => readDates(initialStart, initialEnd))
  // Saatler tek günlük (saatlik) aramaya aittir; tarih çok günlüğe çevrilirse bırakılır.
  const times = dates.start && (!dates.end || dates.end.getTime() === dates.start.getTime()) ? initialTimes : null
  const dateQuery = dates.start
    ? new URLSearchParams({
        start: toISODate(dates.start),
        ...(dates.end ? { end: toISODate(dates.end) } : {}),
        ...(times ? { from: times.from, to: times.to } : {}),
      }).toString()
    : undefined
  /** Seçilen tarihte dolu tekneler ve boş oldukları en yakın zaman. null: tarih yok ya da müsaitlik okunamadı. */
  const [taken, setTaken] = useState<{ search: RentalSearch; boats: Map<string, RentalSearch | null> } | null>(null)
  const [checking, setChecking] = useState(false)
  useEffect(() => {
    if (!dateQuery) {
      setTaken(null)
      setChecking(false)
      return
    }
    const q = new URLSearchParams(dateQuery)
    const start = q.get('start')!
    const search = { start, end: q.get('end') ?? start, from: q.get('from'), to: q.get('to') }
    const controller = new AbortController()
    setChecking(true)
    fetchTakenBoats(search, controller.signal)
      .then(boats => setTaken({ search, boats }))
      // Okunamazsa liste eskisi gibi süzülmeden kalır; müsaitlik ilan sayfasında görülür.
      .catch(() => !controller.signal.aborted && setTaken(null))
      .finally(() => !controller.signal.aborted && setChecking(false))
    return () => controller.abort()
  }, [dateQuery])
  const near = useNearMe(initialNear)
  const nearT = useTranslations('nav.near')
  const [sort, setSort] = useState<Sort>(initialNear ? 'distance' : 'recommended')
  useEffect(() => setSort(cur => (near.on ? 'distance' : cur === 'distance' ? 'recommended' : cur)), [near.on])
  const sortName = (s: Sort) => (s === 'distance' ? nearT('sort') : t(`sorts.${s}`))
  /** Misafirin konumuna uzaklık (km); konumu ya da kalkış noktası bilinmiyorsa null. */
  const kmOf = useCallback((b: PublicBoatSummary) => (near.point && b.location ? distanceKm(near.point, b.location) : null), [near.point])
  const [drawer, setDrawer] = useState(false)
  /** Pazaryeri başlığındaki seçim pencereleri (ana liste, tekne tipi ve konum sayfaları). */
  const [pick, setPick] = useState<'place' | 'date' | 'type' | null>(null)
  const closePick = useCallback(() => setPick(null), [])
  const [sortOpen, setSortOpen] = useState(false)
  const sortRef = useRef<HTMLDivElement>(null)

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setF(cur => ({ ...cur, [key]: value }))
  const toggleIn = <K extends 'types' | 'models' | 'amenities'>(key: K, value: Filters[K][number]) =>
    setF(cur => {
      const list = cur[key] as string[]
      return { ...cur, [key]: list.includes(value) ? list.filter(x => x !== value) : [...list, value] }
    })

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!sortRef.current?.contains(e.target as Node)) setSortOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  // Paylaşılabilir URL: lokasyon, tekne tipleri ve kiralama türleri adres çubuğunda tutulur.
  const presetCity = preset?.city ?? ''
  const presetTypes = preset?.types?.join(',') ?? ''
  useEffect(() => {
    const qs = new URLSearchParams()
    if (area && !destination) {
      qs.set('place', area.label)
      if (area.detail) qs.set('placeDetail', area.detail)
      qs.set('bbox', formatBBox(area.bbox))
    }
    if (near.on) qs.set(NEAR_PARAM, '1')
    if (f.city && f.city !== presetCity) qs.set('city', f.city)
    if (f.types.length && f.types.join(',') !== presetTypes) qs.set('type', f.types.join(','))
    if (f.models.length) qs.set('model', f.models.join(','))
    if (dates.start) qs.set('start', toISODate(dates.start))
    if (dates.end) qs.set('end', toISODate(dates.end))
    if (times) {
      qs.set('from', times.from)
      qs.set('to', times.to)
    }
    const next = `${window.location.pathname}${qs.toString() ? `?${qs}` : ''}`
    window.history.replaceState(null, '', next)
  }, [area, destination, near.on, f.city, f.types, f.models, dates, times, presetCity, presetTypes])

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawer])

  // Haritada elle seçilen alan bir yer değildir: çevresi yalnız içinde ilan yoksa gösterilir.
  const isMapArea = !!area && area.label === t('mapArea')
  const searched = area ? area.label : f.city
  /** Aranan yerin çevresindeki ve (orada hiç yoksa gösterilecek) daha uzaktaki tekneler; filtrelerden önce. */
  const around = useMemo(() => {
    if (!searched || (area && !areaBoats)) return { near: [], far: [] }
    const own = area ? (areaBoats ?? NO_BOATS) : boats.filter(b => placeMatches(b, searched))
    const ownIds = new Set(own.map(b => b.id))
    return boatsAround(boats.filter(b => !ownIds.has(b.id)), area ? area.bbox : boxOf(own), searched)
  }, [searched, area, areaBoats, boats])
  /** Tekne tipi ve imkan sayıları listede görünebilecek bütün tekneleri sayar. */
  const pool = useMemo(() => {
    if (!area || isMapArea) return source
    const more = source.length + around.near.length > 0 ? around.near : nearestPlaces(around.far).flatMap(g => g.boats)
    return [...source, ...more.map(n => n.boat)]
  }, [area, isMapArea, source, around])

  const cities = useMemo(() => cityCounts(source), [source])
  const allCities = useMemo(() => cityCounts(boats), [boats])

  const types = useMemo(() => {
    const m = new Map<string, { label: string; count: number }>()
    // Katalogdaki tipler her zaman (örnek tasarımdaki gibi kart ızgarası); ilanı olmayan 0 tekneyle.
    for (const k of CORE_BOAT_TYPES) m.set(k, { label: boatTypeLabel({ key: k, label: k }, boatT) ?? k, count: 0 })
    for (const b of pool) {
      if (!b.boatType) continue
      const cur = m.get(b.boatType.key)
      m.set(b.boatType.key, { label: boatTypeLabel(b.boatType, boatT) ?? b.boatType.label, count: (cur?.count ?? 0) + 1 })
    }
    // URL'den gelen ama henüz ilanı olmayan tip de listede görünür (0 tekne).
    for (const k of f.types) if (!m.has(k)) m.set(k, { label: boatTypeLabel({ key: k, label: k }, boatT) ?? k, count: 0 })
    return [...m.entries()]
  }, [pool, f.types, boatT])

  // İmkanlar: bu teknelerde gerçekten olanlar, en yaygından aza; seçili olup listede kalmayan da görünür.
  const amenityOptions = useMemo(() => {
    const m = new Map<string, { label: string; count: number }>()
    for (const b of pool)
      for (const a of b.amenities ?? []) m.set(a.key, { label: amenityLabel(a.key, a.label), count: (m.get(a.key)?.count ?? 0) + 1 })
    for (const k of f.amenities) if (!m.has(k)) m.set(k, { label: amenityLabel(k, k), count: 0 })
    return [...m.entries()].sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label, locale))
  }, [pool, f.amenities, amenityLabel, locale])
  const hasPower = pool.some(b => b.enginePowerHp != null)
  const hasLength = pool.some(b => b.length != null)

  /** Yer ve tarih dışındaki bütün filtreler. */
  const passes = useCallback(
    (b: PublicBoatSummary) => {
      const price = lowestPrice(b.pricing)?.price
      if (f.types.length && !f.types.includes(b.boatType?.key ?? '')) return false
      if (f.models.length && !b.listingModels.some(m => f.models.includes(m.key))) return false
      if (!inRange(price, f.price, bounds.price)) return false
      if (f.instant && !b.instantBooking) return false
      if (f.flexible && b.freeCancellationDays !== 1) return false
      if (f.pets && b.petPolicy !== 'free' && b.petPolicy !== 'paid') return false
      if (f.winter && !isWinterReady(b)) return false
      if (f.topRated && (b.rating ?? 0) < TOP_RATING) return false
      if (f.amenities.length && !f.amenities.every(k => (b.amenities ?? []).some(a => a.key === k))) return false
      if (f.guests && (b.capacity ?? 0) < f.guests) return false
      if (!inRange(b.length, f.length, bounds.length)) return false
      if (!inRange(b.enginePowerHp, f.power, bounds.power)) return false
      return true
    },
    [f, bounds],
  )

  /** Seçili sıralama; "Önerilen" gelen sırayı korur. */
  const sorted = useCallback((list: PublicBoatSummary[]): PublicBoatSummary[] => {
    const price = (b: PublicBoatSummary) => lowestPrice(b.pricing)?.price ?? Number.POSITIVE_INFINITY
    switch (sort) {
      case 'distance':
        return near.point ? [...list].sort((a, b) => (kmOf(a) ?? 1e9) - (kmOf(b) ?? 1e9)) : list
      case 'price-asc':
        return [...list].sort((a, b) => price(a) - price(b))
      case 'price-desc':
        return [...list].sort((a, b) => (price(b) === Infinity ? -1 : price(b)) - (price(a) === Infinity ? -1 : price(a)))
      case 'capacity':
        return [...list].sort((a, b) => (b.capacity ?? 0) - (a.capacity ?? 0))
      case 'newest':
        return [...list].sort((a, b) => (b.productionYear ?? 0) - (a.productionYear ?? 0))
      default:
        return list
    }
  }, [sort, near.point, kmOf])

  const matching = useMemo(() => {
    // İl araması ("İstanbul", "Muğla") o ildeki ilçe/beldeleri de kapsar (lib/places).
    const list = source.filter(b => (!f.city || placeMatches(b, f.city)) && passes(b))
    // Örnek ilanlar her sıralamada gerçek teknelerin arkasında kalır.
    // "En yakın" sıralamada uzaktaki tekneler yakındaki örneklerin de arkasına geçer.
    const far = (b: PublicBoatSummary) => sort === 'distance' && !!near.point && (kmOf(b) ?? Infinity) > NEAR_ENOUGH_KM
    return [...sorted(list)].sort((a, b) => Number(far(a)) - Number(far(b)) || Number(!!a.isSample) - Number(!!b.isSample))
  }, [source, f.city, passes, sorted, sort, near.point, kmOf])

  const filtered = useMemo(() => {
    const free = taken ? matching.filter(b => !taken.boats.has(b.id)) : matching
    if (sort !== 'recommended') return free
    // Süzünce aynı kaptanın tekneleri yan yana gelebilir: önerilen sırada araları yeniden açılır.
    const real = free.filter(b => !b.isSample)
    return [...spreadCaptains(real, b => b.captainGroup), ...free.slice(real.length)]
  }, [matching, taken, sort])
  const nearestKm = near.point ? Math.min(...filtered.map(b => kmOf(b) ?? Infinity)) : Infinity
  const farKm = Number.isFinite(nearestKm) && nearestKm > NEAR_ENOUGH_KM ? kmText(nearestKm, locale) : null
  /** Aramaya uyan ama o tarihte dolu tekneler, boş oldukları en yakın zamanla. */
  const otherTimes = useMemo(
    () =>
      taken
        ? matching.flatMap(boat => {
            const alternative = taken.boats.get(boat.id)
            return alternative ? [{ boat, alternative }] : []
          })
        : [],
    [matching, taken],
  )
  /** Aranan yerin ilanlarından sonra gelen yakın yerler: aynı tarihte boş olan ve diğer filtrelere uyan tekneler. */
  const reached = useMemo(() => {
    const none = { groups: [], isFar: false }
    if (isMapArea && filtered.length > 0) return none
    const fits = ({ boat }: { boat: PublicBoatSummary }) => !taken?.boats.has(boat.id) && passes(boat)
    const near = byPlace(around.near.filter(fits))
    // Orada da yakınında da ilan yoksa liste boş kalmasın: en yakın yerler, uzaklığıyla.
    const isFar = near.length === 0 && filtered.length === 0
    const groups = (isFar ? nearestPlaces(around.far.filter(fits)) : near).map(g => {
      const rank = new Map(sorted(g.boats.map(n => n.boat)).map((b, i) => [b.id, i]))
      return { ...g, boats: [...g.boats].sort((a, b) => Number(!!a.boat.isSample) - Number(!!b.boat.isSample) || rank.get(a.boat.id)! - rank.get(b.boat.id)!) }
    })
    return { groups, isFar }
  }, [isMapArea, filtered, taken, passes, around, sorted])
  /** Kartın üstündeki uzaklık; İstanbul'da iskelenin adıyla (öbür yerlerin adı kutuda ve kartta zaten yazıyor). */
  const markOf = (n: NearbyBoat, place: string) => {
    const pier = isOneCity(place) ? n.boat.marina : null
    return n.km === null && !pier ? undefined : ({ kind: 'place', text: nearbyText(n, boatT, locale, pier) } as const)
  }
  const nearby = useMemo(() => reached.groups.flatMap(g => g.boats.map(n => n.boat)), [reached])
  const shown = useMemo(() => [...filtered, ...nearby], [filtered, nearby])

  // Örnek ilanlar "tekne" diye sayılmaz; ayrıca belirtilir.
  const sampleCount = shown.filter(b => b.isSample).length
  const realCount = shown.length - sampleCount
  const samplesText = sampleCount > 0 ? t('samples', { count: sampleCount }) : null
  const countText = (key: 'boats' | 'available') =>
    reached.isFar && nearby.length > 0 ? t('around.nearest') : realCount > 0 ? [key === 'boats' ? boatT('boats', { count: realCount }) : t('available', { count: realCount }), samplesText].filter(Boolean).join(' · ') : (samplesText ?? t('none'))

  const money = (n: number) => formatMoney(n, bounds.currency, locale)
  const day = (d: Date) => formatDayMonth(d, locale)

  const chips = [
    near.on && { key: 'near', label: nearT('value'), clear: near.turnOff },
    !destination && area && { key: 'area', label: area.detail ? `${area.label} (${area.detail})` : area.label, clear: () => setArea(null) },
    dates.start && {
      key: 'dates',
      label: dates.end ? `${day(dates.start)} – ${day(dates.end)}` : t('from', { date: day(dates.start) }),
      clear: () => setDates({ start: null, end: null }),
    },
    f.city && { key: 'city', label: placeName(f.city, locale), clear: () => set('city', '') },
    ...f.types.map(type => ({ key: `t-${type}`, label: types.find(([k]) => k === type)?.[1].label ?? type, clear: () => toggleIn('types', type) })),
    ...f.models.map(m => ({ key: `m-${m}`, label: listingModelLabel(m, boatT), clear: () => toggleIn('models', m) })),
    !isFull(f.price, bounds.price) && { key: 'price', label: `${money(f.price[0])} – ${money(f.price[1])}`, clear: () => set('price', bounds.price) },
    f.instant && { key: 'instant', label: t('instant'), clear: () => set('instant', false) },
    f.flexible && { key: 'flex', label: t('flexible'), clear: () => set('flexible', false) },
    f.pets && { key: 'pets', label: t('pets'), clear: () => set('pets', false) },
    f.winter && { key: 'winter', label: t('winter'), clear: () => set('winter', false) },
    f.topRated && { key: 'top', label: t('topRated'), clear: () => set('topRated', false) },
    ...f.amenities.map(k => ({ key: `a-${k}`, label: amenityOptions.find(([x]) => x === k)?.[1].label ?? amenityLabel(k, k), clear: () => toggleIn('amenities', k) })),
    f.guests > 0 && { key: 'guests', label: t('guests', { count: f.guests }), clear: () => set('guests', 0) },
    !isFull(f.length, bounds.length) && { key: 'len', label: `${f.length[0]}–${f.length[1]} m`, clear: () => set('length', bounds.length) },
    !isFull(f.power, bounds.power) && { key: 'pow', label: `${f.power[0]}–${f.power[1]} hp`, clear: () => set('power', bounds.power) },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[]

  const reset = () => {
    setF(blank)
    setDates({ start: null, end: null })
    near.turnOff()
    if (!destination) setArea(null)
  }
  // On a destination page the page is the area: another place is a new search.
  const pickArea = (next: GeoArea) => {
    if (destination) {
      const qs = new URLSearchParams({ place: next.label, bbox: formatBBox(next.bbox) })
      if (next.detail) qs.set('placeDetail', next.detail)
      if (dateQuery) new URLSearchParams(dateQuery).forEach((v, k) => qs.set(k, v))
      router.push(`/tekne-kiralama?${qs}`)
      return
    }
    set('city', '') // the place search replaces the text location filter
    near.turnOff()
    setArea(next)
  }
  /** Kendi yerlerimizden biri seçildi: o yerin tam sınırıyla açılan kendi sayfası var. */
  const pickPlace = (slug: string) => router.push(withSearch(`/tekne-kiralama/${slug}`))
  const clearArea = () => (destination ? router.push('/tekne-kiralama') : setArea(null))

  /** İlan no ile ara: "48213", ilan adresinin sonundaki 8 karakter ya da tam kimlik. Hata metni döner; bulursa ilana gider. */
  const searchByRef = (raw: string): string | null => {
    const q = raw.trim().replace(/^#/, '').replace(/\s+/g, '').toLowerCase()
    if (q.length < 5) return t('refShort')
    const pool = [...new Map([...boats, ...source].map(b => [b.id, b])).values()]
    const hits = /^\d{5,6}$/.test(q) ? pool.filter(b => String(b.listingNo) === q) : q.length < 6 ? [] : pool.filter(b => b.id.toLowerCase().endsWith(q))
    const go = (path: string) => router.push(`${path}${dateQuery ? `?${dateQuery}` : ''}`)
    if (hits.length === 1) {
      go(listingPathOf(hits[0]!))
      return null
    }
    if (hits.length > 1) return t('refMany')
    // Listede olmayan tam kimlik: ilan sayfası kendisi kontrol eder (yoksa 404).
    if (/^c[a-z0-9]{20,}$/.test(q)) {
      go(`/listing/${q}`)
      return null
    }
    return t('refNone')
  }
  const searchMapArea = (bbox: BBox) => pickArea({ label: t('mapArea'), bbox })

  const priceList = pool.map(b => lowestPrice(b.pricing)?.price).filter((n): n is number => typeof n === 'number')

  const panel = (
    <FilterPanel
      f={f}
      bounds={bounds}
      set={set}
      toggleIn={toggleIn}
      cities={cities}
      types={types}
      amenityOptions={amenityOptions}
      onRefSearch={searchByRef}
      prices={priceList}
      totalBoats={source.length}
      hasPower={hasPower}
      hasLength={hasLength}
      money={money}
    />
  )

  // Pazaryeri başlığı: seçili tek tip başlığa yazılır, "Gulet Kiralama" gibi.
  // Aynı adı taşıyan tipler (sailboat + sailing_yacht = Yelkenli) tek tip sayılır.
  const typeLabels = new Set(f.types.map(type => types.find(([k]) => k === type)?.[1].label ?? type))
  const typeName = typeLabels.size === 1 ? [...typeLabels][0]! : boatT('boat')
  const placeLabel = area ? area.label : f.city || (near.on ? nearT('value') : null)
  const placeText = placeLabel && placeName(placeLabel, locale)
  // Konum sayfasında başlık yeri de söyler: "Bodrum Tekne Kiralama", "Bodrum Gulet Kiralama".
  const pageTitle = !destination || !placeText
    ? t('title', { type: typeName })
    : destination.title && f.types.length === 0
      ? destination.title
      : t('placeTitle', { place: placeText, type: typeName })
  // Konum sayfasından başka bir yere geçerken seçili tarih ve tekne tipi taşınır.
  const withSearch = (path: string) => {
    const qs = new URLSearchParams(dateQuery)
    if (f.types.length) qs.set('type', f.types.join(','))
    const q = qs.toString()
    return q ? `${path}${path.includes('?') ? '&' : '?'}${q}` : path
  }
  const cityPath = (city: string) => {
    const known = destination?.places.find(p => p.name === city)
    return known ? `/tekne-kiralama/${known.slug}` : `/tekne-kiralama?city=${encodeURIComponent(city)}`
  }
  const dateLabel = dates.start
    ? dates.end && dates.end.getTime() !== dates.start.getTime()
      ? `${day(dates.start)} – ${day(dates.end)}`
      : day(dates.start)
    : null
  const toResults = () => {
    setPick(null)
    requestAnimationFrame(() => document.getElementById('rl-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const busy = searching || checking
  const countLine = busy ? t('searching') : countText('boats')
  /** "Çeşme ve yakın lokasyonlarda 103 ilan bulundu." */
  const foundLine = () => {
    if (busy) return countLine
    const bold = (text: ReactNode) => <b>{text}</b>
    if (!placeText || isMapArea || near.on) return filtered.length === 0 ? countLine : t.rich('availableLine', { line: countLine, b: bold })
    if (shown.length === 0 || reached.isFar) return t('around.none', { place: placeText })
    const listings = realCount > 0 ? t('around.listings', { count: realCount }) : null
    const line = listings && samplesText ? t('around.both', { listings, samples: samplesText }) : (listings ?? samplesText ?? '')
    return t.rich(nearby.length > 0 ? 'around.found' : 'around.foundHere', { place: placeText, line, b: bold })
  }
  /** Yakın yerin kutusundaki cümle: aranan yer bitti, orada hiç yok ya da sıradaki yer. */
  const turnText = (place: string, index: number) => {
    const name = placeName(place, locale)
    const values = { from: placeText ?? '', place: isOneCity(place) ? t('around.other', { place: name }) : name, b: (text: ReactNode) => <b>{text}</b> }
    if (index > 0) return t.rich('around.then', values)
    if (filtered.length > 0) return t.rich('around.next', values)
    return t.rich(reached.isFar ? 'around.far' : 'around.instead', values)
  }

  const market = (
    <header className="sh-mk-head">
      <div className="sh-mk-search" role="search" aria-label={t('searchLabel')}>
        <button type="button" className="sh-mk-field" onClick={() => setPick('place')} aria-haspopup="dialog">
          <MapPin size={18} strokeWidth={2} aria-hidden="true" />
          <span className={placeLabel ? undefined : 'is-empty'}>{placeText ?? t('chooseLocation')}</span>
        </button>
        <span className="sh-mk-sep" aria-hidden="true" />
        <button type="button" className="sh-mk-field" onClick={() => setPick('date')} aria-haspopup="dialog">
          <CalendarDays size={18} strokeWidth={2} aria-hidden="true" />
          <span className={dateLabel ? undefined : 'is-empty'}>{dateLabel ?? t('chooseDate')}</span>
        </button>
        <button type="button" className="sh-mk-go" onClick={toResults} aria-label={t('showBoats')}>
          <Search size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <h1 className="sh-mk-title">
        <button type="button" onClick={() => setPick('type')} aria-haspopup="dialog" aria-label={t('changeType', { title: pageTitle })}>
          {pageTitle}
          <ChevronDown size={22} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </h1>
      <p className="sh-mk-count" aria-live="polite">
        {foundLine()}
        {chips.length > 0 && (
          <button type="button" className="sh-mk-clear" onClick={reset}>
            {t('clearFilters')}
          </button>
        )}
      </p>
      {destination && (destination.parent || destination.places.length > 0) && (
        <nav className="sh-mk-places" aria-label={t(destination.placesInside ? 'placesInside' : 'placesNearby')}>
          <ul>
            <li className="sh-mk-places-label">{t(destination.placesInside ? 'placesInside' : 'placesNearby')}</li>
            {destination.parent && (
              <li>
                <Link href={withSearch(`/tekne-kiralama/${destination.parent.slug}`)}>{t('allOf', { place: placeName(destination.parent.name, locale) })}</Link>
              </li>
            )}
            {destination.places.map(p => (
              <li key={p.slug}>
                <Link href={withSearch(`/tekne-kiralama/${p.slug}`)}>
                  {placeName(p.name, locale)}
                  {/* sayı tüm tipleri kapsar: tip seçiliyken yazılmaz */}
                  {p.boatCount > 0 && f.types.length === 0 && <small>{boatT('boats', { count: p.boatCount })}</small>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )

  const marketSheets =
    pick === 'place' ? (
      <PickerSheet title={t('chooseLocation')} onClose={closePick}>
        {mapsOn && (
          <div className="sh-mk-placebox">
            <PlaceSearchBox
              area={area}
              onPick={next => {
                pickArea(next)
                toResults()
              }}
              onPickPlace={slug => {
                closePick()
                pickPlace(slug)
              }}
              onClear={clearArea}
            />
          </div>
        )}
        <div className="sh-mk-near">
          <NearMeRow
            mode="rental"
            onLocated={() => {
              // Konum ve tekne tipi sayfalarının adresi yerini söyler: yakınımda araması ana listede açılır.
              if (destination || preset) {
                router.push(withSearch(`/tekne-kiralama?${NEAR_PARAM}=1`))
                return
              }
              set('city', '')
              setArea(null)
              near.turnOn()
              toResults()
            }}
          />
        </div>
        <p className="sh-mk-sheet-title">{t('boatPlaces')}</p>
        <div className="sh-mk-options">
          <button
            type="button"
            className={`sh-mk-option${!f.city && !area && !near.on ? ' is-on' : ''}`}
            onClick={() => {
              if (destination) {
                router.push(withSearch('/tekne-kiralama'))
                return
              }
              set('city', '')
              setArea(null)
              near.turnOff()
              toResults()
            }}
          >
            <span>{t('allLocations')}</span>
            <small>{boats.length}</small>
          </button>
          {(destination ? allCities : cities).map(([c, n]) => (
            <button
              key={c}
              type="button"
              className={`sh-mk-option${(destination ? placeLabel : f.city) === c ? ' is-on' : ''}`}
              onClick={() => {
                if (destination) {
                  if (c === placeLabel) toResults()
                  else router.push(withSearch(cityPath(c)))
                  return
                }
                setArea(null)
                near.turnOff()
                set('city', c)
                toResults()
              }}
            >
              <span>{placeName(c, locale)}</span>
              <small>{n}</small>
            </button>
          ))}
        </div>
      </PickerSheet>
    ) : pick === 'date' ? (
      <PickerSheet title={t('chooseDate')} onClose={closePick}>
        <RangeCalendar value={{ start: dates.start, end: dates.end }} onChange={r => setDates({ start: r.start, end: r.end })} />
        <div className="sh-hb-pick-foot sh-mk-pick-foot">
          {dates.start && (
            <button type="button" className="sh-link-btn" onClick={() => setDates({ start: null, end: null })}>
              {t('clearDate')}
            </button>
          )}
          <button type="button" className="sh-btn sh-btn--navy" onClick={toResults}>
            {t('ok')}
          </button>
        </div>
      </PickerSheet>
    ) : pick === 'type' ? (
      <PickerSheet title={t('boatType')} onClose={closePick}>
        <div className="sh-mk-options">
          <button
            type="button"
            className={`sh-mk-option${f.types.length === 0 ? ' is-on' : ''}`}
            onClick={() => {
              set('types', [])
              toResults()
            }}
          >
            <span>{t('allBoats')}</span>
            <small>{pool.length}</small>
          </button>
          {types.map(([k, type]) => (
            <button
              key={k}
              type="button"
              className={`sh-mk-option${f.types.length === 1 && f.types[0] === k ? ' is-on' : ''}`}
              onClick={() => {
                set('types', [k])
                toResults()
              }}
            >
              <span>{type.label}</span>
              <small>{type.count}</small>
            </button>
          ))}
        </div>
      </PickerSheet>
    ) : null

  return (
    <MapsProvider>
    <div className="sh-home sh-rl-page sh-rl-page--market">
      <div className="sh-container">
        {market}
      </div>

      {/* beyaz tabaka: filtreler + sonuçlar */}
      <div className="sh-rl-sheet sh-rl-sheet--end">
        <div className="sh-container">
        <div className={`sh-rl sh-rl--${layout}${mapVisible ? ' sh-rl--map-on' : ''}`}>
          <aside className="sh-rl-side" aria-label={t('filters')}>
            <div className="sh-flt-top">
              <h2>{t('filters')}</h2>
              {chips.length > 0 && (
                <button type="button" className="sh-link-btn" onClick={reset}>
                  {t('clear')}
                </button>
              )}
            </div>
            {panel}
          </aside>

          <section className="sh-rl-main" id="rl-results" aria-label={t('results')}>
            <div className="sh-rl-bar">
              <div className="sh-rl-bar-text">
                <h2 className="sh-rl-count" id="rl-count" aria-live="polite">
                  {busy ? t('searching') : countText('available')}
                </h2>
                <p className="sh-rl-note">
                  {dates.start
                    ? t(taken ? 'noteFree' : 'noteDates')
                    : t('notePrices')}
                </p>
              </div>
              <div className="sh-rl-actions">
                {mapsOn && (
                  <button type="button" className="sh-pill-btn sh-rl-maptoggle" onClick={toggleMap} aria-pressed={mapVisible}>
                    {mapVisible ? <ListIcon size={17} strokeWidth={2} aria-hidden="true" /> : <MapIcon size={17} strokeWidth={2} aria-hidden="true" />}
                    {t(mapVisible ? 'hideMap' : 'showMap')}
                  </button>
                )}
                <button type="button" className="sh-pill-btn sh-rl-filterbtn" onClick={() => setDrawer(true)}>
                  <SlidersHorizontal size={17} strokeWidth={2} aria-hidden="true" /> {t('filters')}
                  {chips.length > 0 && <span className="sh-count">{chips.length}</span>}
                </button>
                <div className="sh-sort" ref={sortRef}>
                  <button
                    type="button"
                    className={`sh-pill-btn${sortOpen ? ' open' : ''}`}
                    onClick={() => setSortOpen(o => !o)}
                    aria-haspopup="listbox"
                    aria-expanded={sortOpen}
                  >
                    <ArrowDownWideNarrow size={17} strokeWidth={2} aria-hidden="true" />
                    {sortName(sort)}
                  </button>
                  {sortOpen && (
                    <ul className="sh-pop sh-pop-list sh-sort-list" role="listbox">
                      {(near.on ? (['distance', ...SORTS] as Sort[]) : SORTS).map(s => (
                        <li key={s}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={sort === s}
                            className="sh-pop-item sh-sort-item"
                            onClick={() => {
                              setSort(s)
                              setSortOpen(false)
                            }}
                          >
                            <b>{sortName(s)}</b>
                            {sort === s && <Check size={16} aria-hidden="true" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {chips.length > 0 && (
              <div className="sh-rent-chips">
                {chips.map(c => (
                  <button key={c.key} type="button" className="sh-fchip" onClick={c.clear}>
                    {c.label} <X size={14} strokeWidth={2.2} aria-label={t('remove')} />
                  </button>
                ))}
                <button type="button" className="sh-link-btn" onClick={reset}>
                  {t('clearAll')}
                </button>
              </div>
            )}

            {searchError && (
              <p className="sh-rl-error" role="alert">
                {searchError}
              </p>
            )}

            <NearMeNote mode="rental" needsLocation={near.needsLocation} farKm={farKm} />

            {filtered.length > 0 || (nearby.length > 0 && !busy) ? (
              <div className={`sh-bgrid sh-bgrid--rl${busy ? ' is-busy' : ''}`}>
                {filtered.map(b => {
                  const km = kmOf(b)
                  return (
                    <BoatListCard
                      key={b.id}
                      boat={b}
                      query={dateQuery}
                      onHover={mapVisible ? setActiveId : undefined}
                      active={mapVisible && activeId === b.id}
                      mark={km === null ? undefined : { kind: 'place', text: nearT('away', { km: kmText(km, locale) }) }}
                    />
                  )
                })}
                {!busy &&
                  reached.groups.map((g, i) => (
                    <Fragment key={g.place}>
                      <PlaceTurn place={placeName(g.place, locale)} away={g.km === null || isOneCity(g.place) ? null : boatT('free.away', { km: kmText(g.km, locale) })}>
                        {turnText(g.place, i)}
                      </PlaceTurn>
                      {g.boats.map(n => (
                        <BoatListCard
                          key={n.boat.id}
                          boat={n.boat}
                          query={dateQuery}
                          onHover={mapVisible ? setActiveId : undefined}
                          active={mapVisible && activeId === n.boat.id}
                          mark={markOf(n, g.place)}
                          surface="nearby"
                        />
                      ))}
                    </Fragment>
                  ))}
              </div>
            ) : busy ? (
              <div className="sh-empty sh-empty--wait" role="status">
                <DolphinMascot mood="search" className="sh-empty-mascot" />
                <h3>{t(searching ? 'searchingArea' : 'searching')}</h3>
              </div>
            ) : (
              <div className="sh-empty">
                <DolphinMascot mood="sad" className="sh-empty-mascot" />
                <h3>{placeText ? t('emptyPlace', { place: placeText }) : t('empty')}</h3>
                <p>
                  {taken && matching.length > 0
                    ? t('emptyDates')
                    : area && source.length === 0
                      ? t('emptyArea')
                      : t('emptyFilters')}
                </p>
                {chips.length > 0 && (
                  <button type="button" className="sh-btn sh-btn--navy" onClick={reset}>
                    <RotateCcw size={16} aria-hidden="true" /> {t(area ? 'backToAll' : 'clearFilters')}
                  </button>
                )}
              </div>
            )}

            {!busy && (
              <Suggestions
                title={t('otherTimes')}
                text={t('otherTimesText')}
                items={otherTimes.map(({ boat, alternative }) => ({
                  boat,
                  query: searchQuery(alternative),
                  mark: { kind: 'time', text: alternativeText(taken!.search, alternative, boatT, locale) },
                }))}
              />
            )}
          </section>

          {mapsOn && (
            <div className="sh-rl-mapcol">
              {mapVisible && (
                <MapErrorBoundary>
                <BoatMap
                  boats={shown}
                  area={area?.bbox ?? null}
                  viewKey={areaKey || 'all'}
                  activeId={activeId}
                  onActive={setActiveId}
                  onSearchArea={searchMapArea}
                  searching={searching}
                  linkQuery={dateQuery}
                  outline={destination?.outline ?? null}
                />
                </MapErrorBoundary>
              )}
            </div>
          )}
        </div>

        </div>
        {extra}
      </div>

      {/* ---------- mobil filtre çekmecesi ---------- */}
      {drawer &&
        createPortal(
          <div className="sh-drawer-overlay sh-rl-drawer" onClick={() => setDrawer(false)}>
            <aside className="sh-drawer" role="dialog" aria-modal="true" aria-label={t('filters')} onClick={e => e.stopPropagation()}>
              <header className="sh-drawer-head">
                <h2>{t('filters')}</h2>
                <button type="button" className="sh-icon-btn" onClick={() => setDrawer(false)} aria-label={common('close')}>
                  <X size={20} />
                </button>
              </header>
              <div className="sh-drawer-body">{panel}</div>
              <footer className="sh-drawer-foot">
                <button type="button" className="sh-link-btn" onClick={reset}>
                  {t('clear')}
                </button>
                <button type="button" className="sh-btn sh-btn--navy" onClick={() => setDrawer(false)}>
                  {t('showCount', { count: shown.length })}
                </button>
              </footer>
            </aside>
          </div>,
          document.body,
        )}

      {marketSheets}

      {mapsOn && (
        <button type="button" className="sh-rl-float" onClick={toggleMap}>
          {mapVisible ? <ListIcon size={18} aria-hidden="true" /> : <MapIcon size={18} aria-hidden="true" />}
          {t(mapVisible ? 'list' : 'map')}
        </button>
      )}
    </div>
    </MapsProvider>
  )
}

/* ------------------------------------------------------------------ */

interface PanelProps {
  f: Filters
  bounds: Bounds
  set: <K extends keyof Filters>(key: K, value: Filters[K]) => void
  toggleIn: <K extends 'types' | 'models' | 'amenities'>(key: K, value: Filters[K][number]) => void
  cities: [string, number][]
  types: [string, { label: string; count: number }][]
  amenityOptions: [string, { label: string; count: number }][]
  /** İlan no ile ara: hata metni döner, bulursa ilana gider (null). */
  onRefSearch: (raw: string) => string | null
  /** Başlangıç fiyatları: fiyat aralığının üstündeki dağılım çubukları. */
  prices: number[]
  totalBoats: number
  hasPower: boolean
  hasLength: boolean
  money: (n: number) => string
}

function FilterPanel({ f, bounds, set, toggleIn, cities, types, amenityOptions, onRefSearch, prices, totalBoats, hasPower, hasLength, money }: PanelProps) {
  const t = useTranslations('rental.panel')
  const rental = useTranslations('rental')
  const locale = useLocale()
  const [allAmenities, setAllAmenities] = useState(false)
  const [ref, setRef] = useState('')
  const [refError, setRefError] = useState<string | null>(null)
  const preview = amenityOptions.slice(0, AMENITY_PREVIEW)
  // Kapalıyken de seçili imkanlar görünür kalır.
  const shownAmenities = allAmenities
    ? amenityOptions
    : [...preview, ...amenityOptions.slice(AMENITY_PREVIEW).filter(([k]) => f.amenities.includes(k))]
  const hiddenCount = amenityOptions.length - shownAmenities.length
  return (
    <div className="sh-flt">
      <section className="sh-flt-sec">
        <Counter
          label={t('guests')}
          icon={<Users size={22} strokeWidth={1.5} />}
          value={f.guests}
          max={bounds.maxGuests}
          onChange={v => set('guests', v)}
        />
      </section>

      {cities.length > 0 && (
        <section className="sh-flt-sec">
          <h3>{t('location')}</h3>
          <div className="sh-check-list">
            <CheckRow on={!f.city} radio label={rental('allLocations')} count={totalBoats} onClick={() => set('city', '')} />
            {cities.map(([c, n]) => (
              <CheckRow key={c} on={f.city === c} radio label={placeName(c, locale)} count={n} onClick={() => set('city', f.city === c ? '' : c)} />
            ))}
          </div>
        </section>
      )}

      {bounds.price[1] > bounds.price[0] && (
        <section className="sh-flt-sec sh-flt-price">
          <h3>{t('price')}</h3>
          <PriceBars values={prices} bounds={bounds.price} value={f.price} />
          <RangeFilter
            bounds={bounds.price}
            step={priceStep(bounds.price)}
            value={f.price}
            onChange={v => set('price', v)}
            format={money}
            unit={bounds.currency === 'EUR' ? '€' : bounds.currency === 'TRY' ? '₺' : bounds.currency}
            plusAtMax
          />
        </section>
      )}

      {types.length > 0 && (
        <section className="sh-flt-sec">
          <h3>{rental('boatType')}</h3>
          <div className="sh-bt-grid">
            {types.map(([k, type]) => {
              const art = BOAT_TYPE_PHOTO[k] ?? DEFAULT_BOAT_PHOTO
              const on = f.types.includes(k)
              return (
                <button
                  key={k}
                  type="button"
                  className={`sh-bt${on ? ' is-on' : ''}`}
                  aria-pressed={on}
                  aria-label={t('typeCount', { type: type.label, count: type.count })}
                  title={t('typeTitle', { type: type.label, count: type.count })}
                  onClick={() => toggleIn('types', k)}
                >
                  <Image src={`/pages/ortaklar/tekneler/kucuk/${art}.webp`} alt="" width={120} height={96} sizes="96px" />
                  <span>{type.label}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section className="sh-flt-sec">
        <Toggle
          on={f.instant}
          onChange={v => set('instant', v)}
          icon={<Zap size={22} strokeWidth={1.5} />}
          label={rental('instant')}
          hint={t('instantHint')}
        />
        <Toggle
          on={f.flexible}
          onChange={v => set('flexible', v)}
          icon={<CalendarCheck size={22} strokeWidth={1.5} />}
          label={rental('flexible')}
          hint={t('flexibleHint')}
        />
        <Toggle
          on={f.pets}
          onChange={v => set('pets', v)}
          icon={<IconPaw size={22} stroke={1.5} />}
          label={rental('pets')}
          hint={t('petsHint')}
        />
        <Toggle
          on={f.winter}
          onChange={v => set('winter', v)}
          icon={<IconSnowflake size={22} stroke={1.5} />}
          label={t('winter')}
          hint={t('winterHint')}
        />
        <Toggle
          on={f.topRated}
          onChange={v => set('topRated', v)}
          icon={<Star size={22} strokeWidth={1.5} />}
          label={t('topRated')}
          hint={t('topRatedHint')}
        />
      </section>

      {amenityOptions.length > 0 && (
        <section className="sh-flt-sec">
          <h3>{t('amenities')}</h3>
          <div className="sh-check-list">
            {shownAmenities.map(([k, a]) => {
              const Icon = AMENITY_ICONS[k] ?? DEFAULT_AMENITY_ICON
              return (
                <CheckRow
                  key={k}
                  on={f.amenities.includes(k)}
                  icon={<Icon size={22} strokeWidth={1.5} />}
                  label={a.label}
                  onClick={() => toggleIn('amenities', k)}
                />
              )
            })}
          </div>
          {amenityOptions.length > AMENITY_PREVIEW && (
            <button type="button" className="sh-flt-more" aria-expanded={allAmenities} onClick={() => setAllAmenities(v => !v)}>
              {allAmenities ? t('less') : t('more', { count: hiddenCount })}
              <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </section>
      )}

      {hasLength && bounds.length[1] > bounds.length[0] && (
        <section className="sh-flt-sec">
          <h3>
            {t('length')}
            <small>
              {f.length[0]} – {f.length[1]}
              {f.length[1] >= bounds.length[1] ? '+' : ''} m
            </small>
          </h3>
          <RangeFilter bounds={bounds.length} step={1} value={f.length} onChange={v => set('length', v)} hideInputs />
        </section>
      )}

      {hasPower && bounds.power[1] > bounds.power[0] && (
        <section className="sh-flt-sec">
          <h3>
            {t('power')}
            <small>
              {f.power[0]} – {f.power[1]}
              {f.power[1] >= bounds.power[1] ? '+' : ''} hp
            </small>
          </h3>
          <RangeFilter bounds={bounds.power} step={10} value={f.power} onChange={v => set('power', v)} hideInputs />
        </section>
      )}

      <section className="sh-flt-sec" aria-labelledby="flt-ref">
        <h3 id="flt-ref">{t('ref')}</h3>
        <form
          className="sh-flt-ref"
          onSubmit={e => {
            e.preventDefault()
            setRefError(onRefSearch(ref))
          }}
        >
          <span aria-hidden="true">#</span>
          <input
            value={ref}
            onChange={e => {
              setRef(e.target.value)
              setRefError(null)
            }}
            placeholder={t('refPlaceholder')}
            aria-label={t('refLabel')}
            aria-invalid={refError ? true : undefined}
            aria-describedby="flt-ref-hint"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            enterKeyHint="search"
          />
          <button type="submit">
            <Search size={16} strokeWidth={2.2} aria-hidden="true" /> {t('search')}
          </button>
        </form>
        {refError ? (
          <p className="sh-flt-ref-err" role="alert">
            {refError}
          </p>
        ) : (
          <small className="sh-flt-ref-hint" id="flt-ref-hint">
            {t('refHint')}
          </small>
        )}
      </section>

      <section className="sh-flt-sec sh-flt-contact" aria-labelledby="flt-contact">
        <h3 id="flt-contact">{t('help')}</h3>
        <p>{t('helpText')}</p>
        <a href={SUPPORT_PHONE.href}>
          <Phone size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            <small>{t('phone')}</small>
            {SUPPORT_PHONE.display}
          </span>
        </a>
        <a href={SUPPORT_WHATSAPP.href} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            <small>{t('whatsapp')}</small>
            {SUPPORT_WHATSAPP.display}
          </span>
        </a>
        <a href={`mailto:${SUPPORT_EMAIL}`}>
          <Mail size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            <small>{t('email')}</small>
            {SUPPORT_EMAIL}
          </span>
        </a>
      </section>
    </div>
  )
}

/** Deneyim listesi de kullanır. */
export function CheckRow({
  on,
  label,
  count,
  radio,
  icon,
  onClick,
}: {
  on: boolean
  label: string
  count?: number
  radio?: boolean
  /** Etiketin solunda küçük ikon kutusu (tekne tipi, imkan, kiralama türü). */
  icon?: ReactNode
  onClick: () => void
}) {
  return (
    <button type="button" className={`sh-check${on ? ' is-on' : ''}${radio ? ' sh-check--radio' : ''}`} aria-pressed={on} onClick={onClick}>
      <span className="sh-check-box">{on && (radio ? <span className="sh-check-dot" /> : <Check size={14} strokeWidth={3} />)}</span>
      {icon && (
        <span className="sh-flt-ico" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="sh-check-label">{label}</span>
      {count != null && <span className="sh-check-count">{count}</span>}
    </button>
  )
}

/** Deneyim listesi de kullanır. */
export function Toggle({ on, onChange, label, hint, icon }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string; icon?: ReactNode }) {
  return (
    <div className={`sh-flt-toggle${on ? ' is-on' : ''}`}>
      {icon && (
        <span className="sh-flt-ico" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="sh-flt-toggle-text">
        <b>{label}</b>
        <small>{hint}</small>
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className="sh-switch" onClick={() => onChange(!on)} />
    </div>
  )
}

/** Deneyim listesi de kullanır. */
export function Counter({ label, value, max, onChange, icon }: { label: string; value: number; max: number; onChange: (v: number) => void; icon?: ReactNode }) {
  const t = useTranslations('filters')
  return (
    <div className="sh-flt-count">
      <span className="sh-flt-count-label">
        {icon && (
          <span className="sh-flt-ico" aria-hidden="true">
            {icon}
          </span>
        )}
        {label}
      </span>
      <div className="sh-mini-stepper">
        <button type="button" aria-label={t('decrease', { label })} disabled={value <= 0} onClick={() => onChange(value - 1)}>
          <Minus size={16} strokeWidth={2.2} />
        </button>
        <output aria-live="polite">{value === 0 ? t('all') : `${value}+`}</output>
        <button type="button" aria-label={t('increase', { label })} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus size={16} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  )
}

/** Fiyat dağılımı: seçili aralıktaki çubuklar lacivert, dışındakiler gri (gerçek başlangıç fiyatlarından). */
function PriceBars({ values, bounds, value }: { values: number[]; bounds: Range; value: Range }) {
  const BINS = 18
  if (values.length < 4) return null
  const span = bounds[1] - bounds[0] || 1
  const bins = Array.from({ length: BINS }, () => 0)
  for (const v of values) {
    const i = Math.min(BINS - 1, Math.max(0, Math.floor(((v - bounds[0]) / span) * BINS)))
    bins[i] = (bins[i] ?? 0) + 1
  }
  const top = Math.max(1, ...bins)
  return (
    <div className="sh-flt-bars" aria-hidden="true">
      {bins.map((n, i) => {
        const from = bounds[0] + (i / BINS) * span
        const to = bounds[0] + ((i + 1) / BINS) * span
        return <span key={i} className={to > value[0] && from < value[1] ? 'is-on' : undefined} style={{ height: n ? `${Math.max(14, (n / top) * 100)}%` : 0 }} />
      })}
    </div>
  )
}

/** Deneyim listesi de kullanır. */
export function RangeFilter({
  bounds,
  step,
  value,
  onChange,
  format,
  unit,
  plusAtMax,
  hideInputs,
}: {
  bounds: Range
  step: number
  value: Range
  onChange: (v: Range) => void
  format?: (n: number) => string
  unit?: string
  plusAtMax?: boolean
  hideInputs?: boolean
}) {
  const t = useTranslations('filters')
  const [lo, hi] = value
  const span = bounds[1] - bounds[0] || 1
  const pct = (v: number) => ((v - bounds[0]) / span) * 100
  const clamp = (v: number) => Math.min(bounds[1], Math.max(bounds[0], v))

  return (
    <div>
      <div className="sh-range">
        <span className="sh-range-track" />
        <span className="sh-range-fill" style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }} />
        <input
          type="range"
          min={bounds[0]}
          max={bounds[1]}
          step={step}
          value={lo}
          aria-label={t('atLeast')}
          aria-valuetext={format ? format(lo) : String(lo)}
          onChange={e => onChange([Math.min(Number(e.target.value), hi - step), hi])}
        />
        <input
          type="range"
          min={bounds[0]}
          max={bounds[1]}
          step={step}
          value={hi}
          aria-label={t('atMost')}
          aria-valuetext={format ? format(hi) : String(hi)}
          onChange={e => onChange([lo, Math.max(Number(e.target.value), lo + step)])}
        />
      </div>
      {!hideInputs && (
        <div className="sh-range-inputs">
          <NumberBox label={t('minimum')} unit={unit} value={lo} onCommit={v => onChange([clamp(Math.min(v, hi - step)), hi])} />
          <span aria-hidden="true">–</span>
          <NumberBox
            label={t('maximum')}
            unit={unit}
            value={hi}
            suffix={plusAtMax && hi >= bounds[1] ? '+' : ''}
            onCommit={v => onChange([lo, clamp(Math.max(v, lo + step))])}
          />
        </div>
      )}
    </div>
  )
}

function NumberBox({ label, unit, value, suffix = '', onCommit }: { label: string; unit?: string; value: number; suffix?: string; onCommit: (v: number) => void }) {
  const locale = useLocale()
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? `${value.toLocaleString(INTL_LOCALE[locale])}${suffix}`
  const commit = () => {
    if (text == null) return
    const n = Number(text.replace(/[^\d]/g, ''))
    if (text.trim() !== '' && Number.isFinite(n)) onCommit(n)
    setText(null)
  }
  return (
    <label>
      {label}
      <span>
        {unit && <i>{unit}</i>}
        <input
          inputMode="numeric"
          value={shown}
          onFocus={() => setText(String(value))}
          onChange={e => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={e => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          }}
        />
      </span>
    </label>
  )
}

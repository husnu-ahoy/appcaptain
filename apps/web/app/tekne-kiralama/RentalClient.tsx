'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
  Sailboat,
  Search,
  SlidersHorizontal,
  Star,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { fetchBoatsInArea, type PublicBoatSummary } from '@/lib/api'
import { useGoogleMapsAuthFailed } from '@ahoy/ui/places'
import MapErrorBoundary from '@/components/map/MapErrorBoundary'
import MapsProvider, { hasGoogleMaps } from '@/components/map/MapsProvider'
import PlaceSearchBox from '@/components/map/PlaceSearchBox'
import { formatBBox, type BBox, type GeoArea } from '@/lib/geoArea'
import BoatListCard from '@/components/boats/BoatListCard'
import { CashbackCard } from '@/components/home/HomeStatic'
import AhoyGuarantee from '@/components/sh/AhoyGuarantee'
import { boatTypeLabel, formatDayMonth, listingModelLabel, lowestPrice, toISODate } from '@/lib/boatFormat'
import { IconPaw, IconSnowflake } from '@tabler/icons-react'
import { AMENITY_ICONS, DEFAULT_AMENITY_ICON } from '@/components/listing/featureIcons'
import { BOAT_TYPE_ART, CORE_BOAT_TYPES, DEFAULT_BOAT_ART } from './BoatTypeArt'
import { parseDate } from '@/lib/bookingPrice'
import { placeMatches } from '@/lib/places'
import { listingPathOf } from '@/lib/listingUrl'
import { AMENITIES } from '@/components/listing/amenityCatalog'
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/contact'
import PickerSheet from '@/components/sh/PickerSheet'
import RangeCalendar from '@/components/sh/RangeCalendar'

// The map loads only where it is shown (Google bills each map load).
const BoatMap = dynamic(() => import('@/components/map/BoatMap'), {
  ssr: false,
  loading: () => <div className="sh-map sh-map--loading" aria-hidden="true" />,
})

const NO_BOATS: PublicBoatSummary[] = []

type Sort = 'recommended' | 'price-asc' | 'price-desc' | 'newest' | 'capacity'
const SORTS: { value: Sort; label: string }[] = [
  { value: 'recommended', label: 'Önerilen' },
  { value: 'price-asc', label: 'Fiyat: Düşükten yükseğe' },
  { value: 'price-desc', label: 'Fiyat: Yüksekten düşüğe' },
  { value: 'capacity', label: 'Kapasite: En geniş' },
  { value: 'newest', label: 'Model yılı: En yeni' },
]

export type Range = [number, number]

/** Kışa uygun: ısıtması olan tekneler (imkan kataloğundaki ısıtma anahtarları). */
const WINTER_AMENITY_KEYS = ['heating_isinma_webasto']
/** En iyi puanlı ilanlar: misafir puanı bu değer ve üzeri. */
const TOP_RATING = 4.5
/** İmkanlar listesinde baştan görünen madde sayısı; kalanı "Devamını gör" ile açılır. */
const AMENITY_PREVIEW = 6
const isWinterReady = (b: PublicBoatSummary) => (b.amenities ?? []).some(a => WINTER_AMENITY_KEYS.includes(a.key))
const amenityLabel = (key: string, fallback: string) => AMENITIES[key]?.label ?? fallback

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
  destination?: DestinationView | null
  /** Rendered under the results: the destination's texts and links. */
  extra?: ReactNode
  /** A boat-type page's own type and city (/gulet-kiralama/bodrum): its address already says them, so the query leaves them out. */
  preset?: { types?: string[]; city?: string }
}

/** A destination page (/tekne-kiralama/{slug}): the page fixes the area; these are its texts. */
export interface DestinationView {
  slug: string
  name: string
  title: string
  subtitle: string | null
  intro: string | null
  /** "Kandilli'de": the name with the locative ending, for "Kandilli'de kiralık tekneler". */
  nameIn?: string
  /** "₺950'den başlayan fiyatlarla", from the boats in the area; null when it has none. */
  priceFrom?: string | null
  /** The area's boats by type, for quick filters; empty when it has none. */
  boatTypes?: { key: string; label: string; count: number }[]
  coverImageUrl: string | null
  parent: { slug: string; name: string } | null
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
  destination = null,
  extra = null,
  preset,
}: Props) {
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
    fetchBoatsInArea(areaKey, controller.signal)
      .then(r => setAreaBoats(r.items))
      .catch(() => {
        if (controller.signal.aborted) return
        setAreaBoats([])
        setSearchError('Bu bölgedeki tekneler şu an yüklenemedi. Biraz sonra tekrar dene.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false)
      })
    return () => controller.abort()
  }, [areaKey])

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
  // Tarihler tekneleri süzmez (liste müsaitlik bilgisi taşımaz); ilan sayfasına taşınır ve orada müsaitlik görülür.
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
  const [sort, setSort] = useState<Sort>('recommended')
  const [drawer, setDrawer] = useState(false)
  /** Pazaryeri başlığındaki seçim pencereleri (yalnız ana liste; destinasyon sayfalarında yok). */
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
  }, [area, destination, f.city, f.types, f.models, dates, times, presetCity, presetTypes])

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawer])

  const cities = useMemo(() => {
    const m = new Map<string, number>()
    for (const b of source) if (b.city) m.set(b.city, (m.get(b.city) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [source])

  const types = useMemo(() => {
    const m = new Map<string, { label: string; count: number }>()
    // Katalogdaki tipler her zaman (örnek tasarımdaki gibi kart ızgarası); ilanı olmayan 0 tekneyle.
    for (const k of CORE_BOAT_TYPES) m.set(k, { label: boatTypeLabel({ key: k, label: k }) ?? k, count: 0 })
    for (const b of source) {
      if (!b.boatType) continue
      const cur = m.get(b.boatType.key)
      m.set(b.boatType.key, { label: boatTypeLabel(b.boatType) ?? b.boatType.label, count: (cur?.count ?? 0) + 1 })
    }
    // URL'den gelen ama henüz ilanı olmayan tip de listede görünür (0 tekne).
    for (const t of f.types) if (!m.has(t)) m.set(t, { label: boatTypeLabel({ key: t, label: t }) ?? t, count: 0 })
    return [...m.entries()]
  }, [source, f.types])

  // İmkanlar: bu teknelerde gerçekten olanlar, en yaygından aza; seçili olup listede kalmayan da görünür.
  const amenityOptions = useMemo(() => {
    const m = new Map<string, { label: string; count: number }>()
    for (const b of source)
      for (const a of b.amenities ?? []) m.set(a.key, { label: amenityLabel(a.key, a.label), count: (m.get(a.key)?.count ?? 0) + 1 })
    for (const k of f.amenities) if (!m.has(k)) m.set(k, { label: amenityLabel(k, k), count: 0 })
    return [...m.entries()].sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label, 'tr'))
  }, [source, f.amenities])
  const hasPower = source.some(b => b.enginePowerHp != null)
  const hasLength = source.some(b => b.length != null)

  const filtered = useMemo(() => {
    const list = source.filter(b => {
      const price = lowestPrice(b.pricing)?.price
      // İl araması ("İstanbul", "Muğla") o ildeki ilçe/beldeleri de kapsar (lib/places).
      if (f.city && !placeMatches(b.city, f.city)) return false
      if (f.types.length && !f.types.includes(b.boatType?.key ?? '')) return false
      if (f.models.length && !b.listingModels.some(m => f.models.includes(m.key))) return false
      if (!inRange(price, f.price, bounds.price)) return false
      if (f.instant && !b.instantBooking) return false
      if (f.flexible && b.cancellationPolicy !== 'flexible') return false
      if (f.pets && b.petPolicy !== 'free' && b.petPolicy !== 'paid') return false
      if (f.winter && !isWinterReady(b)) return false
      if (f.topRated && (b.rating ?? 0) < TOP_RATING) return false
      if (f.amenities.length && !f.amenities.every(k => (b.amenities ?? []).some(a => a.key === k))) return false
      if (f.guests && (b.capacity ?? 0) < f.guests) return false
      if (!inRange(b.length, f.length, bounds.length)) return false
      if (!inRange(b.enginePowerHp, f.power, bounds.power)) return false
      return true
    })
    const price = (b: PublicBoatSummary) => lowestPrice(b.pricing)?.price ?? Number.POSITIVE_INFINITY
    const sorted = (() => {
      switch (sort) {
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
    })()
    // Örnek ilanlar her sıralamada gerçek teknelerin arkasında kalır.
    return [...sorted].sort((a, b) => Number(!!a.isSample) - Number(!!b.isSample))
  }, [source, f, bounds, sort])

  // Örnek ilanlar "tekne" diye sayılmaz; ayrıca belirtilir.
  const sampleCount = filtered.filter(b => b.isSample).length
  const realCount = filtered.length - sampleCount
  const countText = (suffix: string) =>
    realCount > 0
      ? `${realCount} tekne${suffix}${sampleCount > 0 ? ` · ${sampleCount} örnek ilan` : ''}`
      : sampleCount > 0
        ? `${sampleCount} örnek ilan`
        : 'Uygun tekne yok'

  const money = (n: number) =>
    new Intl.NumberFormat('tr-TR', { style: 'currency', currency: bounds.currency, maximumFractionDigits: 0 }).format(n)

  const chips = [
    !destination && area && { key: 'area', label: area.detail ? `${area.label} (${area.detail})` : area.label, clear: () => setArea(null) },
    dates.start && {
      key: 'dates',
      label: dates.end ? `${formatDayMonth(dates.start)} – ${formatDayMonth(dates.end)}` : `${formatDayMonth(dates.start)} itibarıyla`,
      clear: () => setDates({ start: null, end: null }),
    },
    f.city && { key: 'city', label: f.city, clear: () => set('city', '') },
    ...f.types.map(t => ({ key: `t-${t}`, label: types.find(([k]) => k === t)?.[1].label ?? t, clear: () => toggleIn('types', t) })),
    ...f.models.map(m => ({ key: `m-${m}`, label: listingModelLabel(m), clear: () => toggleIn('models', m) })),
    !isFull(f.price, bounds.price) && { key: 'price', label: `${money(f.price[0])} – ${money(f.price[1])}`, clear: () => set('price', bounds.price) },
    f.instant && { key: 'instant', label: 'Anında rezervasyon', clear: () => set('instant', false) },
    f.flexible && { key: 'flex', label: 'Esnek iptal', clear: () => set('flexible', false) },
    f.pets && { key: 'pets', label: 'Evcil hayvan dostu', clear: () => set('pets', false) },
    f.winter && { key: 'winter', label: 'Kışa uygun', clear: () => set('winter', false) },
    f.topRated && { key: 'top', label: 'En iyi puanlı', clear: () => set('topRated', false) },
    ...f.amenities.map(k => ({ key: `a-${k}`, label: amenityOptions.find(([x]) => x === k)?.[1].label ?? amenityLabel(k, k), clear: () => toggleIn('amenities', k) })),
    f.guests > 0 && { key: 'guests', label: `${f.guests}+ kişi`, clear: () => set('guests', 0) },
    !isFull(f.length, bounds.length) && { key: 'len', label: `${f.length[0]}–${f.length[1]} m`, clear: () => set('length', bounds.length) },
    !isFull(f.power, bounds.power) && { key: 'pow', label: `${f.power[0]}–${f.power[1]} hp`, clear: () => set('power', bounds.power) },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[]

  const reset = () => {
    setF(blank)
    setDates({ start: null, end: null })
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
    setArea(next)
  }
  const clearArea = () => (destination ? router.push('/tekne-kiralama') : setArea(null))

  /** İlan no ile ara: numara (kimliğin son 8 karakteri) ya da tam kimlik. Hata metni döner; bulursa ilana gider. */
  const searchByRef = (raw: string): string | null => {
    const q = raw.trim().replace(/^#/, '').replace(/\s+/g, '').toLowerCase()
    if (q.length < 6) return 'İlan numarasının en az 6 karakterini yaz.'
    const pool = [...new Map([...boats, ...source].map(b => [b.id, b])).values()]
    const hits = pool.filter(b => b.id.toLowerCase().endsWith(q))
    const go = (path: string) => router.push(`${path}${dateQuery ? `?${dateQuery}` : ''}`)
    if (hits.length === 1) {
      go(listingPathOf(hits[0]!))
      return null
    }
    if (hits.length > 1) return 'Birden fazla ilan eşleşti; numaranın tamamını yaz.'
    // Listede olmayan tam kimlik: ilan sayfası kendisi kontrol eder (yoksa 404).
    if (/^c[a-z0-9]{20,}$/.test(q)) {
      go(`/listing/${q}`)
      return null
    }
    return 'Bu numarayla yayında bir ilan bulunamadı.'
  }
  const searchMapArea = (bbox: BBox) => pickArea({ label: 'Haritadaki alan', bbox })
  const placeName = destination ? destination.name : area ? area.label : f.city
  const title = destination ? destination.title : placeName ? `${placeName} tekne kiralama` : 'Tekne kiralama'
  // Boş sonuçta yer adı: tekne tipi sayfasında başlık değil, yer ("Bodrum için …").
  const emptyPlace = area?.label ?? (f.city || placeName)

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
      totalBoats={source.length}
      hasPower={hasPower}
      hasLength={hasLength}
      money={money}
    />
  )

  // Pazaryeri başlığı (ana liste): seçili tek tip başlığa yazılır, "Gulet Kiralama" gibi.
  // Aynı adı taşıyan tipler (sailboat + sailing_yacht = Yelkenli) tek tip sayılır.
  const typeLabels = new Set(f.types.map(t => types.find(([k]) => k === t)?.[1].label ?? t))
  const typeTitle = typeLabels.size === 1 ? `${[...typeLabels][0]} Kiralama` : 'Tekne Kiralama'
  const placeLabel = area ? area.label : f.city || null
  const dateLabel = dates.start
    ? dates.end && dates.end.getTime() !== dates.start.getTime()
      ? `${formatDayMonth(dates.start)} – ${formatDayMonth(dates.end)}`
      : formatDayMonth(dates.start)
    : null
  const toResults = () => {
    setPick(null)
    requestAnimationFrame(() => document.getElementById('rl-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const countLine = searching ? 'Aranıyor…' : countText('')

  const market = !destination && (
    <header className="sh-mk-head">
      <div className="sh-mk-search" role="search" aria-label="Tekne ara">
        <button type="button" className="sh-mk-field" onClick={() => setPick('place')} aria-haspopup="dialog">
          <MapPin size={18} strokeWidth={2} aria-hidden="true" />
          <span className={placeLabel ? undefined : 'is-empty'}>{placeLabel ?? 'Lokasyon seç'}</span>
        </button>
        <span className="sh-mk-sep" aria-hidden="true" />
        <button type="button" className="sh-mk-field" onClick={() => setPick('date')} aria-haspopup="dialog">
          <CalendarDays size={18} strokeWidth={2} aria-hidden="true" />
          <span className={dateLabel ? undefined : 'is-empty'}>{dateLabel ?? 'Tarih seç'}</span>
        </button>
        <button type="button" className="sh-mk-go" onClick={toResults} aria-label="Tekneleri göster">
          <Search size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <h1 className="sh-mk-title">
        <button type="button" onClick={() => setPick('type')} aria-haspopup="dialog" aria-label={`${typeTitle}: tekne tipini değiştir`}>
          {typeTitle}
          <ChevronDown size={22} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </h1>
      <p className="sh-mk-count" aria-live="polite">
        {searching || filtered.length === 0 ? countLine : (
          <>
            <b>{countLine}</b> mevcut.
          </>
        )}
        {chips.length > 0 && (
          <button type="button" className="sh-mk-clear" onClick={reset}>
            Filtreleri temizle
          </button>
        )}
      </p>
    </header>
  )

  const marketSheets =
    !destination &&
    (pick === 'place' ? (
      <PickerSheet title="Lokasyon seç" onClose={closePick}>
        {mapsOn && (
          <div className="sh-mk-placebox">
            <PlaceSearchBox
              area={area}
              onPick={next => {
                pickArea(next)
                toResults()
              }}
              onClear={clearArea}
            />
          </div>
        )}
        <p className="sh-mk-sheet-title">Teknelerin bulunduğu yerler</p>
        <div className="sh-mk-options">
          <button
            type="button"
            className={`sh-mk-option${!f.city && !area ? ' is-on' : ''}`}
            onClick={() => {
              set('city', '')
              setArea(null)
              toResults()
            }}
          >
            <span>Tüm lokasyonlar</span>
            <small>{boats.length}</small>
          </button>
          {cities.map(([c, n]) => (
            <button
              key={c}
              type="button"
              className={`sh-mk-option${f.city === c ? ' is-on' : ''}`}
              onClick={() => {
                setArea(null)
                set('city', c)
                toResults()
              }}
            >
              <span>{c}</span>
              <small>{n}</small>
            </button>
          ))}
        </div>
      </PickerSheet>
    ) : pick === 'date' ? (
      <PickerSheet title="Tarih seç" onClose={closePick}>
        <RangeCalendar value={{ start: dates.start, end: dates.end }} onChange={r => setDates({ start: r.start, end: r.end })} />
        <div className="sh-hb-pick-foot sh-mk-pick-foot">
          {dates.start && (
            <button type="button" className="sh-link-btn" onClick={() => setDates({ start: null, end: null })}>
              Tarihi temizle
            </button>
          )}
          <button type="button" className="sh-btn sh-btn--navy" onClick={toResults}>
            Tamam
          </button>
        </div>
      </PickerSheet>
    ) : pick === 'type' ? (
      <PickerSheet title="Tekne tipi" onClose={closePick}>
        <div className="sh-mk-options">
          <button
            type="button"
            className={`sh-mk-option${f.types.length === 0 ? ' is-on' : ''}`}
            onClick={() => {
              set('types', [])
              toResults()
            }}
          >
            <span>Tüm tekneler</span>
            <small>{source.length}</small>
          </button>
          {types.map(([k, t]) => (
            <button
              key={k}
              type="button"
              className={`sh-mk-option${f.types.length === 1 && f.types[0] === k ? ' is-on' : ''}`}
              onClick={() => {
                set('types', [k])
                toResults()
              }}
            >
              <span>{t.label}</span>
              <small>{t.count}</small>
            </button>
          ))}
        </div>
      </PickerSheet>
    ) : null)

  return (
    <MapsProvider>
    <div className={`sh-home sh-rl-page${destination ? ' sh-rl-page--dest' : ' sh-rl-page--market'}`}>
      <div className="sh-container">
        {market}
        {destination && (
        <>
        <nav className="sh-crumbs" aria-label="Sayfa yolu">
          <Link href="/">Ana sayfa</Link>
          <span aria-hidden="true">/</span>
          {placeName ? (
            <>
              <Link
                href="/tekne-kiralama"
                onClick={() => {
                  set('city', '')
                  if (!destination) setArea(null)
                }}
              >
                Tekne kiralama
              </Link>
              <span aria-hidden="true">/</span>
              {destination?.parent && (
                <>
                  <Link href={`/tekne-kiralama/${destination.parent.slug}`}>{destination.parent.name}</Link>
                  <span aria-hidden="true">/</span>
                </>
              )}
              <span aria-current="page">{placeName}</span>
            </>
          ) : (
            <span aria-current="page">Tekne kiralama</span>
          )}
        </nav>
        <header className={`sh-rl-head${destination?.coverImageUrl ? ' sh-rl-head--cover' : ''}`}>
          <div className="sh-rl-head-text">
            <h1 className="sh-rl-title">{title}</h1>
            {destination?.subtitle ? (
              <p className="sh-rl-where">{destination.subtitle}</p>
            ) : !destination && area?.detail ? (
              <p className="sh-rl-where">{area.detail} çevresinden kalkan tekneler</p>
            ) : null}
            <p className="sh-rl-sub">
              {destination?.intro ?? 'Doğrulanmış kaptanların teknelerini karşılaştır, sana uygun olanı seç ve rezervasyon talebini gönder.'}
            </p>
            {destination?.priceFrom && <p className="sh-rl-from">{destination.priceFrom}</p>}
            {destination?.boatTypes && destination.boatTypes.length > 0 && (
              <div className="sh-rl-types">
                <span>{destination.nameIn ?? destination.name} kiralık tekneler:</span>
                {destination.boatTypes.map(t => (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={f.types.includes(t.key)}
                    onClick={() => {
                      set('types', [t.key])
                      document.getElementById('rl-count')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }}
                  >
                    {t.label} ({t.count})
                  </button>
                ))}
              </div>
            )}
            {mapsOn && (
              <div className="sh-rl-search">
                <PlaceSearchBox area={area} onPick={pickArea} onClear={clearArea} />
              </div>
            )}
          </div>
          {destination?.coverImageUrl && (
            <div className="sh-rl-cover">
              <Image
                src={destination.coverImageUrl}
                alt={`${destination.nameIn ?? destination.name} kiralık tekneler`}
                fill
                priority
                sizes="(max-width: 860px) 100vw, 480px"
              />
            </div>
          )}
        </header>
        </>
        )}
      </div>

      {/* beyaz tabaka: filtreler + sonuçlar */}
      <div className="sh-rl-sheet">
        <div className="sh-container">
        <div className={`sh-rl sh-rl--${layout}${mapVisible ? ' sh-rl--map-on' : ''}`}>
          <aside className="sh-rl-side" aria-label="Filtreler">
            <div className="sh-flt-top">
              <h2>Filtreler</h2>
              {chips.length > 0 && (
                <button type="button" className="sh-link-btn" onClick={reset}>
                  Temizle
                </button>
              )}
            </div>
            {panel}
          </aside>

          <section className="sh-rl-main" id="rl-results" aria-labelledby={destination ? 'rl-count' : undefined} aria-label={destination ? undefined : 'Tekneler'}>
            <div className="sh-rl-bar">
              <div className="sh-rl-bar-text">
                <h2 className="sh-rl-count" id="rl-count" aria-live="polite">
                  {searching ? 'Aranıyor…' : countText(' mevcut')}
                </h2>
                <p className="sh-rl-note">
                  {dates.start
                    ? 'Seçtiğin tarihler ilan sayfasında hazır gelir; müsaitliği orada görürsün.'
                    : 'Fiyatlar seçilen kiralama türünün başlangıç fiyatıdır.'}
                </p>
              </div>
              <div className="sh-rl-actions">
                {mapsOn && (
                  <button type="button" className="sh-pill-btn sh-rl-maptoggle" onClick={toggleMap} aria-pressed={mapVisible}>
                    {mapVisible ? <ListIcon size={17} strokeWidth={2} aria-hidden="true" /> : <MapIcon size={17} strokeWidth={2} aria-hidden="true" />}
                    {mapVisible ? 'Haritayı gizle' : 'Haritada göster'}
                  </button>
                )}
                <button type="button" className="sh-pill-btn sh-rl-filterbtn" onClick={() => setDrawer(true)}>
                  <SlidersHorizontal size={17} strokeWidth={2} aria-hidden="true" /> Filtreler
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
                    {SORTS.find(s => s.value === sort)?.label}
                  </button>
                  {sortOpen && (
                    <ul className="sh-pop sh-pop-list sh-sort-list" role="listbox">
                      {SORTS.map(s => (
                        <li key={s.value}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={sort === s.value}
                            className="sh-pop-item sh-sort-item"
                            onClick={() => {
                              setSort(s.value)
                              setSortOpen(false)
                            }}
                          >
                            <b>{s.label}</b>
                            {sort === s.value && <Check size={16} aria-hidden="true" />}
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
                    {c.label} <X size={14} strokeWidth={2.2} aria-label="Kaldır" />
                  </button>
                ))}
                <button type="button" className="sh-link-btn" onClick={reset}>
                  Tümünü temizle
                </button>
              </div>
            )}

            {searchError && (
              <p className="sh-rl-error" role="alert">
                {searchError}
              </p>
            )}

            {filtered.length > 0 ? (
              <div className={`sh-bgrid sh-bgrid--rl${searching ? ' is-busy' : ''}`}>
                {filtered.map(b => (
                  <BoatListCard key={b.id} boat={b} query={dateQuery} onHover={mapVisible ? setActiveId : undefined} active={mapVisible && activeId === b.id} />
                ))}
              </div>
            ) : searching ? null : (
              <div className="sh-empty">
                <span className="sh-empty-ico">
                  <Sailboat size={30} strokeWidth={1.6} />
                </span>
                <h3>{emptyPlace ? `${emptyPlace} için uygun tekne bulunamadı` : 'Uygun tekne bulunamadı'}</h3>
                <p>
                  {area && source.length === 0
                    ? 'Bu bölgeden kalkan tekne henüz yok. Haritayı uzaklaştırıp "Bu alanda ara"ya basabilir ya da başka bir yer arayabilirsin.'
                    : 'Filtreleri gevşetmeyi ya da yakındaki lokasyonlara göz atmayı deneyebilirsin.'}
                </p>
                {chips.length > 0 && (
                  <button type="button" className="sh-btn sh-btn--navy" onClick={reset}>
                    <RotateCcw size={16} aria-hidden="true" /> {area ? 'Tüm teknelere dön' : 'Filtreleri temizle'}
                  </button>
                )}
              </div>
            )}
          </section>

          {mapsOn && (
            <div className="sh-rl-mapcol">
              {mapVisible && (
                <MapErrorBoundary>
                <BoatMap
                  boats={filtered}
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

      {/* krem bant: Ahoy güvencesi + cashback */}
      <div className="sh-rl-band">
        <div className="sh-container">
          <AhoyGuarantee />
        </div>
        <CashbackCard />
      </div>

      {/* ---------- mobil filtre çekmecesi ---------- */}
      {drawer &&
        createPortal(
          <div className="sh-drawer-overlay sh-rl-drawer" onClick={() => setDrawer(false)}>
            <aside className="sh-drawer" role="dialog" aria-modal="true" aria-label="Filtreler" onClick={e => e.stopPropagation()}>
              <header className="sh-drawer-head">
                <h2>Filtreler</h2>
                <button type="button" className="sh-icon-btn" onClick={() => setDrawer(false)} aria-label="Kapat">
                  <X size={20} />
                </button>
              </header>
              <div className="sh-drawer-body">{panel}</div>
              <footer className="sh-drawer-foot">
                <button type="button" className="sh-link-btn" onClick={reset}>
                  Temizle
                </button>
                <button type="button" className="sh-btn sh-btn--navy" onClick={() => setDrawer(false)}>
                  {filtered.length} tekneyi göster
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
          {mapVisible ? 'Liste' : 'Harita'}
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
  totalBoats: number
  hasPower: boolean
  hasLength: boolean
  money: (n: number) => string
}

function FilterPanel({ f, bounds, set, toggleIn, cities, types, amenityOptions, onRefSearch, totalBoats, hasPower, hasLength, money }: PanelProps) {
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
          label="Kişi sayısı"
          icon={<Users size={22} strokeWidth={1.5} />}
          value={f.guests}
          max={bounds.maxGuests}
          onChange={v => set('guests', v)}
        />
      </section>

      {cities.length > 0 && (
        <section className="sh-flt-sec">
          <h3>Lokasyon</h3>
          <div className="sh-check-list">
            <CheckRow on={!f.city} radio label="Tüm lokasyonlar" count={totalBoats} onClick={() => set('city', '')} />
            {cities.map(([c, n]) => (
              <CheckRow key={c} on={f.city === c} radio label={c} count={n} onClick={() => set('city', f.city === c ? '' : c)} />
            ))}
          </div>
        </section>
      )}

      {types.length > 0 && (
        <section className="sh-flt-sec">
          <h3>Tekne tipi</h3>
          <div className="sh-bt-grid">
            {types.map(([k, t]) => {
              const Art = BOAT_TYPE_ART[k] ?? DEFAULT_BOAT_ART
              const on = f.types.includes(k)
              return (
                <button
                  key={k}
                  type="button"
                  className={`sh-bt${on ? ' is-on' : ''}`}
                  aria-pressed={on}
                  aria-label={`${t.label}, ${t.count} tekne`}
                  title={`${t.label} · ${t.count} tekne`}
                  onClick={() => toggleIn('types', k)}
                >
                  <Art />
                  <span>{t.label}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {bounds.price[1] > bounds.price[0] && (
        <section className="sh-flt-sec">
          <h3>Başlangıç fiyatı</h3>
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

      <section className="sh-flt-sec">
        <Toggle
          on={f.instant}
          onChange={v => set('instant', v)}
          icon={<Zap size={22} strokeWidth={1.5} />}
          label="Anında rezervasyon"
          hint="Kaptanın onayını beklemeden rezervasyon yap"
        />
        <Toggle
          on={f.flexible}
          onChange={v => set('flexible', v)}
          icon={<CalendarCheck size={22} strokeWidth={1.5} />}
          label="Esnek iptal"
          hint="Esnek iptal politikası olan tekneler"
        />
        <Toggle
          on={f.pets}
          onChange={v => set('pets', v)}
          icon={<IconPaw size={22} stroke={1.5} />}
          label="Evcil hayvan dostu"
          hint="Evcil hayvanını kabul eden tekneler"
        />
        <Toggle
          on={f.winter}
          onChange={v => set('winter', v)}
          icon={<IconSnowflake size={22} stroke={1.5} />}
          label="Kışa uygun tekneler"
          hint="Isıtması (Webasto) olan, soğukta da rahat tekneler"
        />
        <Toggle
          on={f.topRated}
          onChange={v => set('topRated', v)}
          icon={<Star size={22} strokeWidth={1.5} />}
          label="En iyi puanlı ilanlar"
          hint="Misafir puanı 4,5 ve üzeri olan tekneler"
        />
      </section>

      {amenityOptions.length > 0 && (
        <section className="sh-flt-sec">
          <h3>İmkanlar</h3>
          <div className="sh-check-list">
            {shownAmenities.map(([k, a]) => {
              const Icon = AMENITY_ICONS[k] ?? DEFAULT_AMENITY_ICON
              return (
                <CheckRow
                  key={k}
                  on={f.amenities.includes(k)}
                  icon={<Icon size={22} strokeWidth={1.5} />}
                  label={a.label}
                  count={a.count}
                  onClick={() => toggleIn('amenities', k)}
                />
              )
            })}
          </div>
          {amenityOptions.length > AMENITY_PREVIEW && (
            <button type="button" className="sh-flt-more" aria-expanded={allAmenities} onClick={() => setAllAmenities(v => !v)}>
              {allAmenities ? 'Daha az göster' : `Devamını gör (${hiddenCount} imkan daha)`}
              <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </section>
      )}

      {hasLength && bounds.length[1] > bounds.length[0] && (
        <section className="sh-flt-sec">
          <h3>
            Tekne boyu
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
            Motor gücü
            <small>
              {f.power[0]} – {f.power[1]}
              {f.power[1] >= bounds.power[1] ? '+' : ''} hp
            </small>
          </h3>
          <RangeFilter bounds={bounds.power} step={10} value={f.power} onChange={v => set('power', v)} hideInputs />
        </section>
      )}

      <section className="sh-flt-sec" aria-labelledby="flt-ref">
        <h3 id="flt-ref">İlan no ile ara</h3>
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
            placeholder="Örn. UV2EBGEL"
            aria-label="İlan numarası"
            aria-invalid={refError ? true : undefined}
            aria-describedby="flt-ref-hint"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            enterKeyHint="search"
          />
          <button type="submit">
            <Search size={16} strokeWidth={2.2} aria-hidden="true" /> Ara
          </button>
        </form>
        {refError ? (
          <p className="sh-flt-ref-err" role="alert">
            {refError}
          </p>
        ) : (
          <small className="sh-flt-ref-hint" id="flt-ref-hint">
            İlan numarası, ilan sayfasında başlığın altında yazar.
          </small>
        )}
      </section>

      <section className="sh-flt-sec sh-flt-contact" aria-labelledby="flt-contact">
        <h3 id="flt-contact">Yardıma mı ihtiyacın var?</h3>
        <p>Sana uygun tekneyi birlikte bulalım.</p>
        <a href={SUPPORT_PHONE.href}>
          <Phone size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            <small>Çağrı merkezi</small>
            {SUPPORT_PHONE.display}
          </span>
        </a>
        <a href={SUPPORT_WHATSAPP.href} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            <small>WhatsApp destek hattı</small>
            {SUPPORT_WHATSAPP.display}
          </span>
        </a>
        <a href={`mailto:${SUPPORT_EMAIL}`}>
          <Mail size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            <small>E-posta</small>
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
        <button type="button" aria-label={`${label} azalt`} disabled={value <= 0} onClick={() => onChange(value - 1)}>
          <Minus size={16} strokeWidth={2.2} />
        </button>
        <output aria-live="polite">{value === 0 ? 'Tümü' : `${value}+`}</output>
        <button type="button" aria-label={`${label} arttır`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus size={16} strokeWidth={2.2} />
        </button>
      </div>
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
          aria-label="En az"
          aria-valuetext={format ? format(lo) : String(lo)}
          onChange={e => onChange([Math.min(Number(e.target.value), hi - step), hi])}
        />
        <input
          type="range"
          min={bounds[0]}
          max={bounds[1]}
          step={step}
          value={hi}
          aria-label="En çok"
          aria-valuetext={format ? format(hi) : String(hi)}
          onChange={e => onChange([lo, Math.max(Number(e.target.value), lo + step)])}
        />
      </div>
      {!hideInputs && (
        <div className="sh-range-inputs">
          <NumberBox label="Minimum" unit={unit} value={lo} onCommit={v => onChange([clamp(Math.min(v, hi - step)), hi])} />
          <span aria-hidden="true">–</span>
          <NumberBox
            label="Maksimum"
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
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? `${value.toLocaleString('tr-TR')}${suffix}`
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

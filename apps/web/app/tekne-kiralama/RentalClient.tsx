'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDownWideNarrow,
  Check,
  ListIcon,
  MapIcon,
  Minus,
  Plus,
  RotateCcw,
  Sailboat,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { fetchBoatsInArea, type PublicBoatSummary } from '@/lib/api'
import { useGoogleMapsAuthFailed } from '@ahoy/ui/places'
import MapErrorBoundary from '@/components/map/MapErrorBoundary'
import MapsProvider, { hasGoogleMaps } from '@/components/map/MapsProvider'
import PlaceSearchBox from '@/components/map/PlaceSearchBox'
import { formatBBox, type BBox, type GeoArea } from '@/lib/geoArea'
import { useMediaQuery } from '@/lib/useMediaQuery'
import BoatListCard from '@/components/boats/BoatListCard'
import { CashbackCard } from '@/components/home/HomeStatic'
import AhoyGuarantee from '@/components/sh/AhoyGuarantee'
import { boatTypeLabel, formatDayMonth, listingModelLabel, lowestPrice, toISODate } from '@/lib/boatFormat'
import { parseDate } from '@/lib/bookingPrice'
import { placeMatches } from '@/lib/places'

// The map loads only where it is shown (Google bills each map load).
const BoatMap = dynamic(() => import('@/components/map/BoatMap'), {
  ssr: false,
  loading: () => <div className="sh-map sh-map--loading" aria-hidden="true" />,
})

/** Wide screens show the list and the map side by side. */
const SPLIT_QUERY = '(min-width: 1100px)'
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
type Crew = 'with' | 'without'

interface Filters {
  city: string
  types: string[]
  models: string[]
  price: Range
  instant: boolean
  flexible: boolean
  crew: Crew[]
  guests: number
  cabins: number
  berths: number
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
  /** Ana sayfa aramasından gelen check-in / check-out ("2026-11-29") ve en az kabin sayısı */
  initialStart?: string
  initialEnd?: string
  /** Ana sayfadan gelen saatlik kiralama saatleri; yalnızca tek günlük aramada ilana taşınır. */
  initialTimes?: { from: string; to: string } | null
  initialCabins?: number
  /** A searched place or map area from the URL (?place=&bbox=), with its boats from the server. */
  initialArea?: GeoArea | null
  initialAreaBoats?: PublicBoatSummary[] | null
  destination?: DestinationView | null
  /** Rendered under the results: the destination's texts and links. */
  extra?: ReactNode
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
  initialCabins = 0,
  initialArea = null,
  initialAreaBoats = null,
  destination = null,
  extra = null,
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

  // List and map: side by side on wide screens (unless the person hides the map); a toggle on phones.
  const wide = useMediaQuery(SPLIT_QUERY)
  // A key Google rejects (wrong domain, API off) behaves like no key: the list as before.
  const mapsRejected = useGoogleMapsAuthFailed()
  const mapsOn = hasGoogleMaps && !mapsRejected
  const [viewChoice, setViewChoice] = useState<'list' | 'map' | null>(null)
  const layout: 'list' | 'map' | 'auto' = mapsOn ? (viewChoice ?? 'auto') : 'list'
  const mapVisible = mapsOn && (viewChoice === 'map' || (viewChoice === null && wide === true))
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
      crew: [],
      guests: 0,
      cabins: 0,
      berths: 0,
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
    cabins: initialCabins,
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
  const [sortOpen, setSortOpen] = useState(false)
  const sortRef = useRef<HTMLDivElement>(null)

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setF(cur => ({ ...cur, [key]: value }))
  const toggleIn = <K extends 'types' | 'models' | 'crew'>(key: K, value: Filters[K][number]) =>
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
  useEffect(() => {
    const qs = new URLSearchParams()
    if (area && !destination) {
      qs.set('place', area.label)
      if (area.detail) qs.set('placeDetail', area.detail)
      qs.set('bbox', formatBBox(area.bbox))
    }
    if (f.city) qs.set('city', f.city)
    if (f.types.length) qs.set('type', f.types.join(','))
    if (f.models.length) qs.set('model', f.models.join(','))
    if (f.cabins > 0) qs.set('cabins', String(f.cabins))
    if (dates.start) qs.set('start', toISODate(dates.start))
    if (dates.end) qs.set('end', toISODate(dates.end))
    if (times) {
      qs.set('from', times.from)
      qs.set('to', times.to)
    }
    const next = `${window.location.pathname}${qs.toString() ? `?${qs}` : ''}`
    window.history.replaceState(null, '', next)
  }, [area, destination, f.city, f.types, f.models, f.cabins, dates, times])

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
    for (const b of source) {
      if (!b.boatType) continue
      const cur = m.get(b.boatType.key)
      m.set(b.boatType.key, { label: boatTypeLabel(b.boatType) ?? b.boatType.label, count: (cur?.count ?? 0) + 1 })
    }
    // URL'den gelen ama henüz ilanı olmayan tip de listede görünür (0 tekne).
    for (const t of f.types) if (!m.has(t)) m.set(t, { label: boatTypeLabel({ key: t, label: t }) ?? t, count: 0 })
    return [...m.entries()]
  }, [source, f.types])

  const modelOptions = useMemo(() => {
    const m = new Map<string, string>()
    for (const b of source) for (const lm of b.listingModels) m.set(lm.key, listingModelLabel(lm.key, lm.label))
    return [...m.entries()]
  }, [source])

  const hasCrewData = source.some(b => b.crewCount != null)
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
      if (f.crew.length === 1) {
        if (b.crewCount == null) return false
        if (f.crew[0] === 'with' ? b.crewCount === 0 : b.crewCount > 0) return false
      }
      if (f.guests && (b.capacity ?? 0) < f.guests) return false
      if (f.cabins && (b.cabinCount ?? 0) < f.cabins) return false
      if (f.berths && (b.berths ?? 0) < f.berths) return false
      if (!inRange(b.length, f.length, bounds.length)) return false
      if (!inRange(b.enginePowerHp, f.power, bounds.power)) return false
      return true
    })
    const price = (b: PublicBoatSummary) => lowestPrice(b.pricing)?.price ?? Number.POSITIVE_INFINITY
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
  }, [source, f, bounds, sort])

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
    ...f.crew.map(c => ({ key: `c-${c}`, label: c === 'with' ? 'Kaptanlı' : 'Kaptansız', clear: () => toggleIn('crew', c) })),
    f.guests > 0 && { key: 'guests', label: `${f.guests}+ kişi`, clear: () => set('guests', 0) },
    f.cabins > 0 && { key: 'cabins', label: `${f.cabins}+ kabin`, clear: () => set('cabins', 0) },
    f.berths > 0 && { key: 'berths', label: `${f.berths}+ yatak`, clear: () => set('berths', 0) },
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
  const searchMapArea = (bbox: BBox) => pickArea({ label: 'Haritadaki alan', bbox })
  const placeName = destination ? destination.name : area ? area.label : f.city
  const title = destination ? destination.title : placeName ? `${placeName} tekne kiralama` : 'Tekne kiralama'

  const panel = (
    <FilterPanel
      f={f}
      bounds={bounds}
      set={set}
      toggleIn={toggleIn}
      cities={cities}
      types={types}
      modelOptions={modelOptions}
      totalBoats={source.length}
      hasCrewData={hasCrewData}
      hasPower={hasPower}
      hasLength={hasLength}
      money={money}
    />
  )

  return (
    <MapsProvider>
    <div className={`sh-home sh-rl-page${destination ? ' sh-rl-page--dest' : ''}`}>
      <div className="sh-container">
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

          <section className="sh-rl-main" aria-labelledby="rl-count">
            <div className="sh-rl-bar">
              <div>
                <h2 className="sh-rl-count" id="rl-count" aria-live="polite">
                  {searching ? 'Aranıyor…' : filtered.length > 0 ? `${filtered.length} tekne mevcut` : 'Uygun tekne yok'}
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
                <h3>{placeName ? `${placeName} için uygun tekne bulunamadı` : 'Uygun tekne bulunamadı'}</h3>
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
          <div className="sh-drawer-overlay" onClick={() => setDrawer(false)}>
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
  toggleIn: <K extends 'types' | 'models' | 'crew'>(key: K, value: Filters[K][number]) => void
  cities: [string, number][]
  types: [string, { label: string; count: number }][]
  modelOptions: [string, string][]
  totalBoats: number
  hasCrewData: boolean
  hasPower: boolean
  hasLength: boolean
  money: (n: number) => string
}

function FilterPanel({ f, bounds, set, toggleIn, cities, types, modelOptions, totalBoats, hasCrewData, hasPower, hasLength, money }: PanelProps) {
  return (
    <div className="sh-flt">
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
          <div className="sh-check-list">
            {types.map(([k, t]) => (
              <CheckRow key={k} on={f.types.includes(k)} label={t.label} count={t.count} onClick={() => toggleIn('types', k)} />
            ))}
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
          label="Anında rezervasyon"
          hint="Kaptanın onayını beklemeden rezervasyon yap"
        />
        <Toggle on={f.flexible} onChange={v => set('flexible', v)} label="Esnek iptal" hint="Esnek iptal politikası olan tekneler" />
      </section>

      {hasCrewData && (
        <section className="sh-flt-sec">
          <h3>Kaptan</h3>
          <div className="sh-check-list">
            <CheckRow on={f.crew.includes('with')} label="Kaptanlı" onClick={() => toggleIn('crew', 'with')} />
            <CheckRow on={f.crew.includes('without')} label="Kaptansız" onClick={() => toggleIn('crew', 'without')} />
          </div>
        </section>
      )}

      <section className="sh-flt-sec">
        <Counter label="Kişi sayısı" value={f.guests} max={bounds.maxGuests} onChange={v => set('guests', v)} />
        <Counter label="Kabin sayısı" value={f.cabins} max={10} onChange={v => set('cabins', v)} />
        <Counter label="Yatak sayısı" value={f.berths} max={20} onChange={v => set('berths', v)} />
      </section>

      {modelOptions.length > 0 && (
        <section className="sh-flt-sec">
          <h3>Kiralama türü</h3>
          <div className="sh-check-list">
            {modelOptions.map(([k, label]) => (
              <CheckRow key={k} on={f.models.includes(k)} label={label} onClick={() => toggleIn('models', k)} />
            ))}
          </div>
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
    </div>
  )
}

/** Deneyim listesi de kullanır. */
export function CheckRow({ on, label, count, radio, onClick }: { on: boolean; label: string; count?: number; radio?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`sh-check${on ? ' is-on' : ''}${radio ? ' sh-check--radio' : ''}`} aria-pressed={on} onClick={onClick}>
      <span className="sh-check-box">{on && (radio ? <span className="sh-check-dot" /> : <Check size={14} strokeWidth={3} />)}</span>
      <span className="sh-check-label">{label}</span>
      {count != null && <span className="sh-check-count">{count}</span>}
    </button>
  )
}

/** Deneyim listesi de kullanır. */
export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <div className="sh-flt-toggle">
      <span>
        <b>{label}</b>
        <small>{hint}</small>
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className="sh-switch" onClick={() => onChange(!on)} />
    </div>
  )
}

/** Deneyim listesi de kullanır. */
export function Counter({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="sh-flt-count">
      <span>{label}</span>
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

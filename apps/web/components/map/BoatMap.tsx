'use client'

import Image from 'next/image'
import Link from '@/i18n/Link'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdvancedMarker,
  APILoadingStatus,
  Map,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps'
import { MarkerClusterer, type Renderer } from '@googlemaps/markerclusterer'
import { Anchor, Loader2, Search, X } from 'lucide-react'
import type { PublicBoatSummary } from '@/lib/api'
import { GOOGLE_MAPS_MAP_ID } from '@/lib/googleMaps'
import { bboxOfPoints, widenBBox, type BBox } from '@/lib/geoArea'
import { cleanText, formatMoney, lowestPrice } from '@/lib/boatFormat'
import { countListing } from '@/lib/listingStats'
import { listingPathOf } from '@/lib/listingUrl'
import { placeName } from '@/i18n/text'
import { MapOff } from './MapErrorBoundary'

const MAP_ID = 'ahoy-boat-map'
/** Google's id for trying advanced markers; production sets NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID. */
const DEMO_MAP_ID = 'DEMO_MAP_ID'
/** Türkiye's coasts: the first view when there is nothing to show. */
const TURKEY: BBox = [25.9, 35.8, 36.6, 42.2]
/** Camera moves right after a re-frame are the map's own, not the person's. */
const OWN_MOVE_MS = 900
/** Closer than this every boat has its own marker (the clusterer's own limit). */
const CLUSTERS_UNTIL_ZOOM = 16
/** Markers of boats at the same quay stand on top of each other, this far apart. */
const STACK_PX = 34

type Pinned = PublicBoatSummary & { location: { lat: number; lng: number } }

interface Props {
  boats: PublicBoatSummary[]
  /** The searched area; the map frames it (or the boats) whenever `viewKey` changes. */
  area: BBox | null
  viewKey: string
  activeId: string | null
  onActive: (id: string | null) => void
  onSearchArea: (bbox: BBox) => void
  searching: boolean
  linkQuery?: string
  /** A destination's area (GeoJSON geometry), drawn as a light outline. */
  outline?: unknown
}

const toBounds = ([w, s, e, n]: BBox): google.maps.LatLngBoundsLiteral => ({ west: w, south: s, east: e, north: n })

function frameFor(area: BBox | null, pinned: Pinned[]): BBox {
  if (area) return area
  const around = bboxOfPoints(pinned.map(b => b.location))
  return around ? widenBBox(around, 8) : TURKEY
}

/**
 * The results map: price markers (clustered when zoomed out), the boat card for
 * a clicked marker and "Bu alanda ara". Must render inside <MapsProvider>.
 */
export default function BoatMap(props: Props) {
  const status = useApiLoadingStatus()
  const pinned = useMemo(() => props.boats.filter((b): b is Pinned => !!b.location), [props.boats])
  const [initialFrame] = useState(() => frameFor(props.area, pinned))
  const [selected, setSelected] = useState<string | null>(null)

  if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return <MapOff />
  }

  return (
    <div className="sh-map">
      <Map
        id={MAP_ID}
        mapId={GOOGLE_MAPS_MAP_ID || DEMO_MAP_ID}
        defaultBounds={{ ...toBounds(initialFrame), padding: 40 }}
        gestureHandling="greedy"
        reuseMaps
        disableDefaultUI
        zoomControl
        clickableIcons={false}
        className="sh-map-canvas"
      >
        <BoatMarkers {...props} pinned={pinned} selected={selected} onSelect={setSelected} />
      </Map>
      <MapControls {...props} pinned={pinned} selected={selected} onSelect={setSelected} />
    </div>
  )
}

/* --------------------------- markers --------------------------- */

/** When Google takes its map away (key refused, quota used up), touching the markers throws and would take the whole page down. */
function whileMapLives(work: () => void) {
  try {
    work()
  } catch (err) {
    console.warn('map markers:', err)
  }
}

interface Selection {
  pinned: Pinned[]
  selected: string | null
  onSelect: (id: string | null) => void
}

function BoatMarkers({ pinned, activeId, onActive, selected, onSelect }: Props & Selection) {
  const t = useTranslations('boat')
  const map = useMap(MAP_ID)
  const markerLib = useMapsLibrary('marker')
  const [markers, setMarkers] = useState<Record<string, google.maps.marker.AdvancedMarkerElement>>({})

  const clusterer = useMemo(() => {
    if (!map || !markerLib) return null
    const renderer: Renderer = {
      render: ({ count, position }) => {
        const el = document.createElement('div')
        el.className = 'sh-map-cluster'
        el.textContent = String(count)
        el.setAttribute('aria-label', t('boats', { count }))
        return new markerLib.AdvancedMarkerElement({ position, content: el, zIndex: 1000 + count })
      },
    }
    return new MarkerClusterer({
      map,
      renderer,
      onClusterClick: (_event, cluster, on) => {
        const { bounds } = cluster
        const [ne, sw] = [bounds?.getNorthEast(), bounds?.getSouthWest()]
        // Boats at one quay: fitting them would zoom in to the metre, where there is nothing to see.
        if (!bounds || (ne!.lat() - sw!.lat() < 0.001 && ne!.lng() - sw!.lng() < 0.001)) {
          on.setCenter(cluster.position)
          on.setZoom(CLUSTERS_UNTIL_ZOOM + 1)
        } else on.fitBounds(bounds)
      },
    })
  }, [map, markerLib, t])

  useEffect(
    () => () =>
      whileMapLives(() => {
        clusterer?.clearMarkers()
        clusterer?.setMap(null)
      }),
    [clusterer],
  )

  useEffect(() => {
    if (!clusterer) return
    whileMapLives(() => {
      clusterer.clearMarkers()
      clusterer.addMarkers(Object.values(markers))
    })
  }, [clusterer, markers])

  const setMarkerRef = useCallback((marker: google.maps.marker.AdvancedMarkerElement | null, id: string) => {
    setMarkers(prev => {
      if ((marker && prev[id] === marker) || (!marker && !prev[id])) return prev
      if (marker) return { ...prev, [id]: marker }
      const { [id]: _gone, ...rest } = prev
      return rest
    })
  }, [])

  // Several boats often share one departure point to the metre: only the top marker could be clicked.
  const floors = useMemo(() => {
    const at = new globalThis.Map<string, number>()
    return new globalThis.Map(
      pinned.map(b => {
        const key = `${b.location.lat.toFixed(4)},${b.location.lng.toFixed(4)}`
        const floor = at.get(key) ?? 0
        at.set(key, floor + 1)
        return [b.id, floor]
      }),
    )
  }, [pinned])

  return (
    <>
      {pinned.map(b => (
        <BoatPin
          key={b.id}
          boat={b}
          floor={floors.get(b.id) ?? 0}
          active={b.id === activeId || b.id === selected}
          onActive={onActive}
          onSelect={onSelect}
          setMarkerRef={setMarkerRef}
        />
      ))}
    </>
  )
}

function BoatPin({
  boat,
  floor,
  active,
  onActive,
  onSelect,
  setMarkerRef,
}: {
  boat: Pinned
  /** 0 at the point itself; the next boats at the same point stand above it. */
  floor: number
  active: boolean
  onActive: (id: string | null) => void
  onSelect: (id: string | null) => void
  setMarkerRef: (marker: google.maps.marker.AdvancedMarkerElement | null, id: string) => void
}) {
  const ref = useCallback((m: google.maps.marker.AdvancedMarkerElement | null) => setMarkerRef(m, boat.id), [setMarkerRef, boat.id])
  const t = useTranslations('boat')
  const locale = useLocale()
  const price = lowestPrice(boat.pricing)
  return (
    <AdvancedMarker
      ref={ref}
      position={boat.location}
      anchorTop={floor > 0 ? `calc(-100% - ${floor * STACK_PX}px)` : undefined}
      zIndex={active ? 2000 : undefined}
      title={cleanText(boat.title ?? t('boat'))}
      onClick={() => onSelect(boat.id)}
    >
      <span
        className={`sh-map-pin${active ? ' is-active' : ''}`}
        onMouseEnter={() => onActive(boat.id)}
        onMouseLeave={() => onActive(null)}
      >
        {price ? formatMoney(price.price, price.currency, locale) : <Anchor size={14} aria-label={t('boat')} />}
      </span>
    </AdvancedMarker>
  )
}

/* ------------------- re-framing, search area, card ------------------- */

function MapControls(props: Props & Selection) {
  const { area, viewKey, pinned, onSearchArea, searching, linkQuery, selected, onSelect, outline } = props
  const t = useTranslations('rental')
  const map = useMap(MAP_ID)
  const ownMoveUntil = useRef(Date.now() + 3000) // the first load is the map's own move
  const [moved, setMoved] = useState(false)
  const pinnedRef = useRef(pinned)
  pinnedRef.current = pinned

  // A new search or result set: frame it, and forget "Bu alanda ara" and the open card.
  useEffect(() => {
    if (!map) return
    ownMoveUntil.current = Date.now() + OWN_MOVE_MS
    map.fitBounds(toBounds(frameFor(area, pinnedRef.current)), 40)
    setMoved(false)
    onSelect(null)
  }, [map, viewKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map) return
    const idle = map.addListener('idle', () => {
      if (Date.now() < ownMoveUntil.current) return
      setMoved(true)
    })
    const click = map.addListener('click', () => onSelect(null))
    return () => {
      idle.remove()
      click.remove()
    }
  }, [map, onSelect])

  useEffect(() => {
    if (!map || !outline) return
    let added: google.maps.Data.Feature[] = []
    try {
      added = map.data.addGeoJson({ type: 'Feature', geometry: outline, properties: {} })
      map.data.setStyle({
        fillColor: '#183D85',
        fillOpacity: 0.06,
        strokeColor: '#183D85',
        strokeOpacity: 0.7,
        strokeWeight: 2,
        clickable: false,
      })
    } catch {
      // A malformed outline only costs the drawing, never the map.
    }
    return () => added.forEach(f => map.data.remove(f))
  }, [map, outline])

  function searchHere() {
    const b = map?.getBounds()?.toJSON()
    if (!b || b.west >= b.east) return
    setMoved(false)
    onSearchArea([b.west, b.south, b.east, b.north])
  }

  const boat = selected ? pinned.find(p => p.id === selected) : undefined

  return (
    <>
      {(moved || searching) && (
        <button type="button" className="sh-map-here" onClick={searchHere} disabled={searching}>
          {searching ? <Loader2 size={16} className="sh-spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
          {searching ? t('searching') : t('mapView.searchHere')}
        </button>
      )}
      {boat && <MapCard boat={boat} linkQuery={linkQuery} onClose={() => onSelect(null)} />}
    </>
  )
}

function MapCard({ boat, linkQuery, onClose }: { boat: Pinned; linkQuery?: string; onClose: () => void }) {
  const t = useTranslations('boat')
  const map = useTranslations('rental.mapView')
  const common = useTranslations('common')
  const locale = useLocale()
  const title = cleanText(boat.title ?? t('untitled'))
  const price = lowestPrice(boat.pricing)
  const href = `${listingPathOf(boat)}${linkQuery ? `?${linkQuery}` : ''}`
  const place = [boat.marina, boat.city].filter(Boolean).join(', ')
  const counted = boat.isSample ? null : boat.id
  useEffect(() => {
    if (counted) countListing(counted, 'impression', 'map')
  }, [counted])
  return (
    <div className="sh-map-card" role="dialog" aria-label={title}>
      <button type="button" className="sh-map-card-x" onClick={onClose} aria-label={common('close')}>
        <X size={16} />
      </button>
      <Link href={href} className="sh-map-card-link" onClick={() => counted && countListing(counted, 'click', 'map')}>
        <span className="sh-map-card-img">
          {boat.coverPhotoUrl ? <Image src={boat.coverPhotoUrl} alt="" fill sizes="120px" /> : <Anchor size={22} aria-hidden="true" />}
        </span>
        <span className="sh-map-card-body">
          {boat.isSample && <span className="sh-map-card-sample">{t('sample')}</span>}
          <b>{title}</b>
          {place && <small>{placeName(cleanText(place), locale)}</small>}
          {price && <em>{map('from', { price: formatMoney(price.price, price.currency, locale) })}</em>}
        </span>
      </Link>
    </div>
  )
}

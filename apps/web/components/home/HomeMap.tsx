'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState, type ReactNode } from 'react'
import { AdvancedMarker, APILoadingStatus, Map, useApiLoadingStatus } from '@vis.gl/react-google-maps'
import { Anchor, X } from 'lucide-react'
import MapsProvider, { hasGoogleMaps } from '@/components/map/MapsProvider'
import MapErrorBoundary from '@/components/map/MapErrorBoundary'
import type { PublicBoatSummary } from '@/lib/api'
import { GOOGLE_MAPS_MAP_ID } from '@/lib/googleMaps'
import { cleanText, formatMoney, lowestPrice } from '@/lib/boatFormat'

/**
 * Ana sayfa "Seyahatini planla" haritası: İstanbul (Boğaz) merkezli etkileşimli Google haritası,
 * üstünde yayındaki teknelerin fiyat iğneleri; iğneye dokununca ilana giden küçük kart.
 * Görünüm, tekne arama sayfasındaki haritayla aynı (aynı Map ID, aynı iğne ve kart stilleri).
 * Google Maps anahtarı yoksa ya da harita yüklenemezse eski statik görsel gösterilir.
 */
const ISTANBUL = { lat: 41.03, lng: 29.0 }
const ZOOM = 10
const MAP_ID = 'ahoy-home-map'

type Pinned = PublicBoatSummary & { location: { lat: number; lng: number } }

function StaticMap({ children }: { children: ReactNode }) {
  return (
    <div className="sh-map sh-hmap">
      <Image src="/home/map.webp" alt="Kıyı şeridindeki tekne ve deneyim noktalarını gösteren harita" fill sizes="(max-width: 1199px) 100vw, 842px" />
      {children}
    </div>
  )
}

export default function HomeMap({ boats, children }: { boats: PublicBoatSummary[]; children: ReactNode }) {
  if (!hasGoogleMaps) return <StaticMap>{children}</StaticMap>
  return (
    <MapErrorBoundary fallback={<StaticMap>{children}</StaticMap>}>
      <MapsProvider>
        <LiveMap boats={boats}>{children}</LiveMap>
      </MapsProvider>
    </MapErrorBoundary>
  )
}

function LiveMap({ boats, children }: { boats: PublicBoatSummary[]; children: ReactNode }) {
  const status = useApiLoadingStatus()
  const pinned = useMemo(() => boats.filter((b): b is Pinned => !!b.location), [boats])
  const [selected, setSelected] = useState<string | null>(null)
  if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) return <StaticMap>{children}</StaticMap>
  const boat = selected ? pinned.find(b => b.id === selected) : undefined
  return (
    <div className="sh-map sh-hmap">
      <Map
        id={MAP_ID}
        mapId={GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'}
        defaultCenter={ISTANBUL}
        defaultZoom={ZOOM}
        gestureHandling="cooperative" /* sayfa kaydırması haritaya takılmasın: yakınlaştırma Ctrl/⌘ + tekerlek ya da iki parmak */
        reuseMaps
        disableDefaultUI
        zoomControl
        clickableIcons={false}
        className="sh-map-canvas"
        onClick={() => setSelected(null)}
      >
        {pinned.map(b => {
          const price = lowestPrice(b.pricing)
          const active = b.id === selected
          return (
            <AdvancedMarker key={b.id} position={b.location} zIndex={active ? 2000 : undefined} title={cleanText(b.title ?? 'Tekne')} onClick={() => setSelected(b.id)}>
              <span className={`sh-map-pin${active ? ' is-active' : ''}`}>
                {price ? formatMoney(price.price, price.currency) : <Anchor size={14} aria-label="Tekne" />}
              </span>
            </AdvancedMarker>
          )
        })}
      </Map>
      {boat ? <HomeMapCard boat={boat} onClose={() => setSelected(null)} /> : children}
    </div>
  )
}

function HomeMapCard({ boat, onClose }: { boat: Pinned; onClose: () => void }) {
  const title = cleanText(boat.title ?? 'İsimsiz tekne')
  const price = lowestPrice(boat.pricing)
  const place = [boat.marina, boat.city].filter(Boolean).join(', ')
  return (
    <div className="sh-map-card" role="dialog" aria-label={title}>
      <button type="button" className="sh-map-card-x" onClick={onClose} aria-label="Kapat">
        <X size={16} />
      </button>
      <Link href={`/listing/${boat.id}`} className="sh-map-card-link">
        <span className="sh-map-card-img">
          {boat.coverPhotoUrl ? <Image src={boat.coverPhotoUrl} alt="" fill sizes="120px" /> : <Anchor size={22} aria-hidden="true" />}
        </span>
        <span className="sh-map-card-body">
          <b>{title}</b>
          {place && <small>{cleanText(place)}</small>}
          {price && <em>{formatMoney(price.price, price.currency)}&apos;den</em>}
        </span>
      </Link>
    </div>
  )
}

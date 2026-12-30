'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { APILoadingStatus, Map, useApiLoadingStatus, useMap } from '@vis.gl/react-google-maps'
import { Maximize2, Minus, Plus, X } from 'lucide-react'
import { LocationPin, type LocationMapProps } from './LocationMap'

const MAP_ID = 'ahoy-location-map'

/**
 * Sakin harita: açık zemin, açık mavi deniz, silik yollar; dükkân ve durak simgeleri yok.
 * Renkler burada verildiği için bu haritada Google Map ID kullanılmaz (Map ID'li harita rengini Google panelinden alır).
 */
const QUIET: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#f5f4f0' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6f6f6f' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#ffffff' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#dcd9d2' }] },
  { featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#eef1e6' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#dcecd2' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#e6e3dc' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#fbe9b7' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#f0dc9f' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#a9dcec' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4d8a9c' }] },
]

/** Haritanın kendisi; <MapsProvider> içinde kurulur (LocationMap). */
export default function LocationMapCanvas({ lat, lng, label, zoom, title }: LocationMapProps) {
  const t = useTranslations('nav.map')
  const status = useApiLoadingStatus()
  const map = useMap(MAP_ID)
  const [full, setFull] = useState(false)
  const position = useMemo(() => ({ lat, lng }), [lat, lng])

  // Büyük harita: sayfa arkada kaymaz, Esc kapatır.
  useEffect(() => {
    if (!full) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [full])

  // Kutunun boyu değişince yer yine ortada kalsın.
  useEffect(() => {
    if (!map) return
    const id = requestAnimationFrame(() => map.setCenter(position))
    return () => cancelAnimationFrame(id)
  }, [map, full, position])

  if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return (
      <div className="sh-lm-plain">
        <LocationPin label={label} />
      </div>
    )
  }

  const zoomBy = (step: number) => map?.setZoom((map.getZoom() ?? zoom) + step)
  const FullIcon = full ? X : Maximize2

  return (
    <div className={`sh-lm-box${full ? ' is-full' : ''}`} role={full ? 'dialog' : 'group'} aria-modal={full || undefined} aria-label={title}>
      <Map
        id={MAP_ID}
        defaultCenter={position}
        defaultZoom={zoom}
        styles={QUIET}
        disableDefaultUI
        clickableIcons={false}
        gestureHandling={full ? 'greedy' : 'cooperative'}
        className="sh-lm-map"
      />
      {map && <Pin map={map} position={position} label={label} />}
      <button type="button" className="sh-lm-btn sh-lm-full" onClick={() => setFull(f => !f)} aria-label={t(full ? 'close' : 'expand')}>
        <FullIcon size={full ? 20 : 17} strokeWidth={2} aria-hidden="true" />
      </button>
      <div className="sh-lm-zoom">
        <button type="button" className="sh-lm-btn" onClick={() => zoomBy(1)} aria-label={t('zoomIn')}>
          <Plus size={19} strokeWidth={2} aria-hidden="true" />
        </button>
        <button type="button" className="sh-lm-btn" onClick={() => zoomBy(-1)} aria-label={t('zoomOut')}>
          <Minus size={19} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

/** Kendi işaretimiz haritanın üstünde: Google'ın hazır işaretleri Map ID ister, burada bilerek kullanılmaz. */
function Pin({ map, position, label }: { map: google.maps.Map; position: google.maps.LatLngLiteral; label: string }) {
  const [el] = useState(() => {
    const node = document.createElement('div')
    node.className = 'sh-lm-at'
    return node
  })

  useEffect(() => {
    const overlay = new google.maps.OverlayView()
    overlay.onAdd = () => void overlay.getPanes()?.floatPane.appendChild(el)
    overlay.draw = () => {
      const at = overlay.getProjection()?.fromLatLngToDivPixel(new google.maps.LatLng(position))
      if (at) el.style.transform = `translate(${at.x}px, ${at.y}px)`
    }
    overlay.onRemove = () => el.remove()
    overlay.setMap(map)
    return () => {
      try {
        overlay.setMap(null)
      } catch (err) {
        // Google haritayı geri aldığında (kota, anahtar) işareti kaldırmak hata verebilir; sayfa etkilenmesin.
        console.warn('map pin:', err)
      }
    }
  }, [map, position, el])

  return createPortal(<LocationPin label={label} />, el)
}

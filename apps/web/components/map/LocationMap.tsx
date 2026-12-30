'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { useGoogleMapsAuthFailed } from '@ahoy/ui/places'
import MapErrorBoundary from './MapErrorBoundary'
import MapsProvider, { hasGoogleMaps } from './MapsProvider'

const Canvas = dynamic(() => import('./LocationMapCanvas'), { ssr: false })

export interface LocationMapProps {
  lat: number
  lng: number
  /** İşaretin altındaki ad: "Yalıkavak Marina". */
  label: string
  zoom: number
  /** Ekran okuyucu için haritanın adı. */
  title: string
}

/**
 * "Nerede?" haritası (ilan ve deneyim sayfaları): sakin renkler, tek turkuaz işaret, büyütme ve yakınlaştırma düğmeleri.
 * Google her harita açılışını saydığı için harita ancak ekrana yaklaşınca kurulur. Google açılamazsa yerin adı görünür.
 */
export default function LocationMap(props: LocationMapProps) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const rejected = useGoogleMapsAuthFailed()

  useEffect(() => {
    const el = box.current
    if (!el || near) return
    const io = new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && setNear(true), { rootMargin: '300px' })
    io.observe(el)
    return () => io.disconnect()
  }, [near])

  const plain = <LocationPin label={props.label} />
  return (
    <div className="sh-lm" ref={box}>
      {!hasGoogleMaps || rejected ? (
        <div className="sh-lm-plain">{plain}</div>
      ) : (
        near && (
          <MapErrorBoundary fallback={<div className="sh-lm-plain">{plain}</div>}>
            <MapsProvider>
              <Canvas {...props} />
            </MapsProvider>
          </MapErrorBoundary>
        )
      )}
    </div>
  )
}

/** Turkuaz konum işareti: ortası beyaz noktalı daire, altında küçük uç ve yerin adı. */
export function LocationPin({ label }: { label: string }) {
  return (
    <span className="sh-lm-pin">
      <svg width="44" height="51" viewBox="0 0 44 51" aria-hidden="true">
        <path d="M22 0a22 22 0 0 1 6.6 43l-4.3 6.2a2.8 2.8 0 0 1-4.6 0L15.4 43A22 22 0 0 1 22 0Z" fill="currentColor" />
        <circle cx="22" cy="22" r="6.5" fill="#fff" />
      </svg>
      <b>{label}</b>
    </span>
  )
}

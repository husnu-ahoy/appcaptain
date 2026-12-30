'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

/**
 * "Konumun" araması: misafir isterse konumunu paylaşır, tekneler ve deneyimler yakından uzağa sıralanır.
 *
 * Gizlilik: konum yalnız bu sekmede (sessionStorage) ve yuvarlanmış olarak (≈100 m) durur; adres çubuğuna,
 * sunucumuza ya da çerezlere yazılmaz. Uzaklıklar tarayıcıda hesaplanır. Adreste yalnız `yakin=1` görünür.
 */
export type Point = { lat: number; lng: number }
export type LocationProblem = 'denied' | 'failed'

export const NEAR_PARAM = 'yakin'
/** Bundan uzakta bir şey yoksa sayfa bunu açıkça söyler (km). */
export const NEAR_ENOUGH_KM = 60

const KEY = 'ahoy_konum'
const LOCATED_EVENT = 'ahoy:konum'

let remembered: Point | null = null

export function storedLocation(): Point | null {
  if (remembered) return remembered
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Point | null
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? { lat: p.lat, lng: p.lng } : null
  } catch {
    return null
  }
}

/** Tarayıcının izin penceresini açar; yalnız misafir "Konumun"a bastığında çağrılır. */
export function askLocation(): Promise<Point | LocationProblem> {
  return new Promise(resolve => {
    if (!('geolocation' in navigator)) return resolve('failed')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: Number(coords.latitude.toFixed(3)), lng: Number(coords.longitude.toFixed(3)) }
        remembered = point
        try {
          sessionStorage.setItem(KEY, JSON.stringify(point))
        } catch {
          // Depolama kapalıysa (gizli pencere) konum yalnız bu sayfa açıkken hatırlanır.
        }
        window.dispatchEvent(new Event(LOCATED_EVENT))
        resolve(point)
      },
      err => resolve(err.code === err.PERMISSION_DENIED ? 'denied' : 'failed'),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 },
    )
  })
}

/** Liste sayfalarındaki "yakınımda" durumu. Konum bilinmiyorsa misafire paylaşma düğmesi gösterilir. */
export function useNearMe(initial: boolean) {
  const [on, setOn] = useState(initial)
  const [point, setPoint] = useState<Point | null>(null)
  /** Saklanan konum okundu mu? İlk boyamada paylaşma düğmesi bir an görünüp kaybolmasın. */
  const [ready, setReady] = useState(false)

  const turnOn = useCallback(() => setOn(true), [])
  const turnOff = useCallback(() => setOn(false), [])

  // Konum her alındığında (bu sayfadan ya da üst menüdeki aramadan) okunur.
  useEffect(() => {
    const read = () => setPoint(storedLocation())
    read()
    setReady(true)
    window.addEventListener(LOCATED_EVENT, read)
    return () => window.removeEventListener(LOCATED_EVENT, read)
  }, [])

  // Üst menüden bu sayfada yeniden "yakınımda" arandı: adres değişir ama sayfa baştan kurulmaz.
  const wanted = useSearchParams().get(NEAR_PARAM) === '1'
  useEffect(() => {
    if (wanted) setOn(true)
  }, [wanted])

  return { on, point: on ? point : null, needsLocation: on && ready && !point, turnOn, turnOff }
}

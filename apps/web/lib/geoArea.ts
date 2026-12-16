/**
 * Map areas for boat search. A searched place ("Bebek", "Çeşme Marina") becomes
 * a rectangle; the API finds the boats in it with PostGIS (GET /public/boats?bbox=).
 */

/** [west, south, east, north] in degrees (longitude, latitude, longitude, latitude). */
export type BBox = [number, number, number, number]

export interface GeoArea {
  /** What the person searched, e.g. "Arnavutköy". */
  label: string
  /** Which one, for same-named places, e.g. "Beşiktaş/İstanbul". */
  detail?: string
  bbox: BBox
}

const KM_PER_DEG_LAT = 110.574
const kmPerDegLng = (lat: number) => 111.32 * Math.cos((lat * Math.PI) / 180)

const isLat = (n: number) => Number.isFinite(n) && n >= -90 && n <= 90
const isLng = (n: number) => Number.isFinite(n) && n >= -180 && n <= 180

/** "west,south,east,north" from the URL, or null when it is not a usable area. */
export function parseBBox(raw: string | null | undefined): BBox | null {
  if (!raw) return null
  const parts = raw.split(',').map(p => Number(p.trim()))
  if (parts.length !== 4) return null
  const [w, s, e, n] = parts as BBox
  if (![w, e].every(isLng) || ![s, n].every(isLat) || w >= e || s >= n) return null
  return [w, s, e, n]
}

/** Five decimals (about a metre) keep URLs short. */
export function formatBBox(b: BBox): string {
  return b.map(v => Number(v.toFixed(5))).join(',')
}

/** A square of `km` across, centred on a point. */
export function bboxAround(lat: number, lng: number, km: number): BBox {
  const dLat = km / 2 / KM_PER_DEG_LAT
  const dLng = km / 2 / Math.max(kmPerDegLng(lat), 1e-6)
  return clamp([lng - dLng, lat - dLat, lng + dLng, lat + dLat])
}

/**
 * Neighbourhoods are small, but boats leave from the marinas around them: widen
 * an area to at least `minKm` on each side, keeping its centre.
 */
export function widenBBox(b: BBox, minKm = 12): BBox {
  const [w, s, e, n] = b
  const midLat = (s + n) / 2
  const midLng = (w + e) / 2
  const halfLat = Math.max((n - s) / 2, minKm / 2 / KM_PER_DEG_LAT)
  const halfLng = Math.max((e - w) / 2, minKm / 2 / Math.max(kmPerDegLng(midLat), 1e-6))
  return clamp([midLng - halfLng, midLat - halfLat, midLng + halfLng, midLat + halfLat])
}

/** The smallest rectangle around the points, or null for none. */
export function bboxOfPoints(points: Array<{ lat: number; lng: number }>): BBox | null {
  if (points.length === 0) return null
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of points) {
    w = Math.min(w, p.lng)
    e = Math.max(e, p.lng)
    s = Math.min(s, p.lat)
    n = Math.max(n, p.lat)
  }
  return [w, s, e, n]
}

export function inBBox(b: BBox, p: { lat: number; lng: number }): boolean {
  return p.lng >= b[0] && p.lng <= b[2] && p.lat >= b[1] && p.lat <= b[3]
}

function clamp([w, s, e, n]: BBox): BBox {
  return [Math.max(-180, w), Math.max(-90, s), Math.min(180, e), Math.min(90, n)]
}

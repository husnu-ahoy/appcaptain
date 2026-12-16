/**
 * Google Maps Platform settings for the web app.
 *
 * One browser key serves the Maps JavaScript API, Places API (New) and the Maps
 * Static API. In the Google Cloud console it must be restricted to our domains
 * (HTTP referrers) and to those APIs only, because it ships in the page.
 */
export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ''
/** Map ID (Google Cloud console > Map management, type JavaScript); needed for advanced markers. */
export const GOOGLE_MAPS_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID ?? ''

/** Google caps each side of a static map at 640 px; `scale=2` doubles the pixels for sharp screens. */
const STATIC_MAX_SIDE = 640

/**
 * A static map image with one pin (Maps Static API), or null without a key.
 * Cheaper and lighter than an interactive map for a "where is it" picture.
 */
export function staticMapUrl(opts: { lat: number; lng: number; zoom: number; width: number; height: number }): string | null {
  if (!GOOGLE_MAPS_API_KEY) return null
  const { lat, lng, zoom } = opts
  const ratio = Math.min(1, STATIC_MAX_SIDE / Math.max(opts.width, opts.height))
  const params = new URLSearchParams({
    center: `${lat},${lng}`,
    zoom: String(Math.round(zoom)),
    size: `${Math.round(opts.width * ratio)}x${Math.round(opts.height * ratio)}`,
    scale: '2',
    markers: `color:0x183d85|${lat},${lng}`,
    language: 'tr',
    region: 'TR',
    key: GOOGLE_MAPS_API_KEY,
  })
  // No map_id: Google's Map IDs are per platform, and ours is a JavaScript one;
  // a static map with it could fail. Default styling is fine for a small picture.
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`
}

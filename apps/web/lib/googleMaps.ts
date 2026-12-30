/**
 * Google Maps Platform settings for the web app.
 *
 * One browser key serves the Maps JavaScript API and Places API (New). In the Google Cloud console it must be restricted to our domains
 * (HTTP referrers) and to those APIs only, because it ships in the page.
 */
export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ''
/** Map ID (Google Cloud console > Map management, type JavaScript); needed for advanced markers. */
export const GOOGLE_MAPS_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID ?? ''

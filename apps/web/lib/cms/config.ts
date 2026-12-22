/**
 * Sanity project settings, safe for the browser (ids, not secrets). The read token and the
 * webhook secret are only read in lib/cms/client.ts and the route handlers.
 */
export const CMS_PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID?.trim() ?? ''
export const CMS_DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET?.trim() || 'production'
/** Query behaviour is fixed to this day; raise it only after reading Sanity's changelog. */
export const CMS_API_VERSION = '2026-12-01'

export const cmsConfigured = /^[a-z0-9]+$/.test(CMS_PROJECT_ID) && /^[a-z0-9_-]+$/.test(CMS_DATASET)

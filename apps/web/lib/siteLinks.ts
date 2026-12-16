/** Kaptan paneli ayrı bir uygulama (apps/captain). Ortam değişkeni yoksa canlı adres kullanılır. */
export const CAPTAIN_APP_URL = process.env.NEXT_PUBLIC_CAPTAIN_URL ?? 'https://appcaptain-captain.vercel.app'

export const CAPTAIN_SIGNUP_URL = `${CAPTAIN_APP_URL}/signup`
export const CAPTAIN_LOGIN_URL = `${CAPTAIN_APP_URL}/login`

/**
 * The website's public address, for canonical links, sitemap.xml and share images.
 * NEXT_PUBLIC_SITE_URL overrides it (e.g. a staging domain).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.ahoyboat.com').replace(/\/+$/, '')

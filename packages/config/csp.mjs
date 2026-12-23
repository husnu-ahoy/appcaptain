/**
 * The Content-Security-Policy of the web site, the captain panel and the admin panel
 * (security remediation 2026-12-22). Used by each app's next.config.mjs.
 *
 * What it stops: scripts loaded from hosts not listed here, and data sent anywhere but our
 * API, this project's Supabase, Google Maps and Turnstile, also when a script was injected.
 * What it cannot stop: inline scripts. Next.js puts its own inline scripts into every page and
 * a nonce would make every page render per request (no static pages, no ISR), so
 * 'unsafe-inline' stays; injected markup is prevented where it is written (React escapes, no raw
 * HTML from users, JSON-LD escapes "<").
 * Google lists 'unsafe-eval' for the Maps JavaScript API:
 * https://developers.google.com/maps/documentation/javascript/content-security-policy
 */

/** Origin of a URL from the environment, or null when it is missing or not a URL. */
function originOf(value) {
  try {
    return new URL(value ?? "").origin;
  } catch {
    return null;
  }
}
const socketOf = (origin) => origin.replace(/^http/, "ws");

/**
 * @param {{ apiUrl?: string, supabaseUrl?: string, dev?: boolean, frames?: string[], ancestors?: string[] }} options
 * `frames`: extra origins this app may open in a frame; `ancestors`: origins that may frame this page
 * (nobody by default). Both serve the listing preview only (preview.mjs).
 * The production origins are always allowed: they are the fallbacks in the apps' code, and a
 * missing build variable must not cut a panel off from its API.
 */
export function contentSecurityPolicy({ apiUrl, supabaseUrl, dev = false, frames = [], ancestors = [] } = {}) {
  const own = new Set(
    [
      originOf(apiUrl),
      originOf(supabaseUrl),
      "https://api.ahoyboat.com",
      "https://ahoy-boat.vercel.app",
      "https://appcaptain-api.vercel.app",
      "https://jihihjaamotedaizksdy.supabase.co",
    ].filter(Boolean)
  );
  const connect = [...own, ...[...own].map(socketOf)];
  const turnstile = "https://challenges.cloudflare.com";
  const google = ["https://*.googleapis.com", "https://*.gstatic.com", "https://*.google.com"];

  const directives = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'", "blob:", ...google, "https://*.ggpht.com", turnstile],
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    // Photos come from Storage, Unsplash, Google and the addresses editors enter in the blog.
    "img-src": ["'self'", "data:", "blob:", "https:", ...own],
    "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
    "media-src": ["'self'", "blob:", ...own],
    "connect-src": ["'self'", "data:", "blob:", ...connect, ...google, turnstile, ...(dev ? ["ws:", "http://localhost:*"] : [])],
    "frame-src": [turnstile, "https://*.google.com", ...frames],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ancestors.length > 0 ? ancestors : ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${[...new Set(values)].join(" ")}`)
    .join("; ");
}

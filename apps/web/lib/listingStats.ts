import { LISTING_EVENTS_MAX, type ListingEvent, type ListingEventInput, type ListingSurface } from '@ahoy/shared'
import { LISTING_EVENTS_URL } from './api'

/**
 * İlan sayaçları: bir ilan listede görüldü, tıklandı, açıldı, favoriye eklendi. Sunucuda yalnız
 * günlük toplamlar tutulur; kim olduğu, cihazı ya da adresi gönderilmez ve cihaza hiçbir şey
 * yazılmaz. Aynı sayfa açıkken bir ilan aynı yerde bir kez sayılır (yalnız bellekte).
 */
const WAIT_MS = 3000
let queue: ListingEventInput[] = []
let timer: ReturnType<typeof setTimeout> | null = null
let listening = false
const seen = new Set<string>()

function flush() {
  if (timer) clearTimeout(timer)
  timer = null
  while (queue.length > 0) {
    const body = JSON.stringify({ events: queue.splice(0, LISTING_EVENTS_MAX) })
    // Metin olarak gider: sayfa kapanırken de ulaşır ve ön izin isteği (preflight) gerektirmez.
    if (!navigator.sendBeacon?.(LISTING_EVENTS_URL, body)) void fetch(LISTING_EVENTS_URL, { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => {})
  }
}

export function countListing(id: string, event: ListingEvent, surface: ListingSurface) {
  if (typeof window === 'undefined' || navigator.webdriver) return
  if (event !== 'favorite' && event !== 'unfavorite') {
    const key = `${id}|${event}|${surface}`
    if (seen.has(key)) return
    seen.add(key)
  }
  queue.push({ id, event, surface })
  if (!listening) {
    listening = true
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())
    window.addEventListener('pagehide', flush)
  }
  if (queue.length >= LISTING_EVENTS_MAX) flush()
  else timer ??= setTimeout(flush, WAIT_MS)
}

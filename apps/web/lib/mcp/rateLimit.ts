/**
 * Tool calls per address and minute, per server instance (the spec asks servers to rate limit
 * tool calls). Best effort only: instances do not share counts. Searches with dates read up to
 * ten calendars each, so this mainly protects the public API behind the tools.
 */
const WINDOW_MS = 60_000
const MAX_CALLS = 60
const MAX_KEYS = 10_000

const windows = new Map<string, { start: number; count: number }>()

/** Seconds to wait before the next tool call; 0 when the call may run (and is counted). */
export function toolCallWait(key: string, now: number = Date.now()): number {
  let w = windows.get(key)
  if (!w || now - w.start >= WINDOW_MS) {
    if (!w && windows.size >= MAX_KEYS) prune(now)
    w = { start: now, count: 0 }
    windows.set(key, w)
  }
  if (w.count >= MAX_CALLS) return Math.max(1, Math.ceil((w.start + WINDOW_MS - now) / 1000))
  w.count++
  return 0
}

function prune(now: number) {
  for (const [key, w] of windows) if (now - w.start >= WINDOW_MS) windows.delete(key)
  // Still full: many addresses at once; start over rather than grow without bound.
  if (windows.size >= MAX_KEYS) windows.clear()
}

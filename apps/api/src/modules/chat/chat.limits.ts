/**
 * Sliding-window request limits kept in memory.
 *
 * On Vercel each warm function instance has its own counters, so this stops a
 * visitor (or script) hammering the chat through one instance; it is not a
 * global quota. The hard ceiling on spend is the monthly spend limit set on the
 * Anthropic API key's workspace in the Claude Console.
 */

export interface LimitWindow {
  limit: number;
  ms: number;
}

export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly longest: number;
  private lastSweep = 0;

  constructor(
    private readonly windows: LimitWindow[],
    private readonly maxKeys = 20_000
  ) {
    this.longest = Math.max(...windows.map((w) => w.ms));
  }

  /** Counts one request for `key`. Returns null when allowed, otherwise the seconds to wait. */
  take(key: string, now = Date.now()): number | null {
    this.sweep(now);
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.longest);
    for (const window of this.windows) {
      const inWindow = recent.filter((t) => now - t < window.ms);
      if (inWindow.length >= window.limit) {
        const oldest = inWindow[0]!;
        this.hits.set(key, recent);
        return Math.max(1, Math.ceil((oldest + window.ms - now) / 1000));
      }
    }
    recent.push(now);
    this.hits.set(key, recent);
    return null;
  }

  /** Forgets keys whose last request is older than the longest window. */
  private sweep(now: number) {
    if (now - this.lastSweep < 60_000 && this.hits.size < this.maxKeys) return;
    this.lastSweep = now;
    for (const [key, times] of this.hits) {
      const last = times[times.length - 1];
      if (last === undefined || now - last >= this.longest) this.hits.delete(key);
    }
    // Still too many visitors: drop the oldest entries (Map keeps insertion order).
    for (const key of this.hits.keys()) {
      if (this.hits.size < this.maxKeys) break;
      this.hits.delete(key);
    }
  }
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/**
 * Per visitor IP. A fast typist stays well inside these; they are loose enough
 * for several people behind one address (a hotel, a mobile carrier's NAT).
 */
export const ipLimiter = new SlidingWindowLimiter([
  { limit: 12, ms: MINUTE },
  { limit: 120, ms: HOUR },
  { limit: 400, ms: 24 * HOUR },
]);

/** New sessions (each one passed Turnstile) per IP. */
export const sessionLimiter = new SlidingWindowLimiter([
  { limit: 10, ms: 10 * MINUTE },
  { limit: 60, ms: 24 * HOUR },
]);

/** Everything one instance serves, whatever the IP. */
export const instanceLimiter = new SlidingWindowLimiter([{ limit: 600, ms: HOUR }]);

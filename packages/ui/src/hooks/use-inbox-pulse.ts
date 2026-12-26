"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps a messages page current without a socket (the API runs as serverless
 * functions, which cannot hold one open). The page asks a tiny "anything new?"
 * endpoint and reloads its lists only when the answer changed.
 *
 * Pace: every 3 seconds while somebody uses the page, every 10 after two quiet
 * minutes, every 30 after fifteen. A hidden tab asks nothing and catches up the
 * moment it is shown again.
 */
export interface InboxPulseOptions {
  /** The server's state as one string; a different string means "reload". */
  pulse: () => Promise<string>;
  /** Reloads what the page shows. Reject on failure: the next round tries again. */
  onChange: () => Promise<void>;
  enabled?: boolean;
}

const ACTIVE_MS = 3_000;
const CALM_MS = 10_000;
const IDLE_MS = 30_000;
const CALM_AFTER_MS = 2 * 60_000;
const IDLE_AFTER_MS = 15 * 60_000;
/** Without an answer from the pulse (offline, or an older API during a deploy) the page reloads at this pace. */
const FALLBACK_MS = 15_000;

export function useInboxPulse({ pulse, onChange, enabled = true }: InboxPulseOptions): void {
  const pulseRef = useRef(pulse);
  pulseRef.current = pulse;
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let running = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    /** The last state the page has loaded. Null: the first round always loads, which closes the gap since the page's own first load. */
    let seen: string | null = null;
    let lastActivity = Date.now();
    let lastFallback = 0;

    const pace = () => {
      const quiet = Date.now() - lastActivity;
      if (quiet < CALM_AFTER_MS) return ACTIVE_MS;
      return quiet < IDLE_AFTER_MS ? CALM_MS : IDLE_MS;
    };

    const schedule = (ms: number) => {
      if (timer) clearTimeout(timer);
      timer = stopped ? null : setTimeout(() => void round(), ms);
    };

    const round = async () => {
      // A hidden tab waits for "visibilitychange"; a round in flight schedules the next one itself.
      if (stopped || running || document.hidden) return;
      running = true;
      let next = pace();
      try {
        const signature = await pulseRef.current().catch(() => null);
        if (stopped) return;
        if (signature === null) {
          next = Math.max(next, FALLBACK_MS);
          if (Date.now() - lastFallback >= FALLBACK_MS) {
            lastFallback = Date.now();
            await changeRef.current().catch(() => undefined);
          }
        } else if (signature !== seen) {
          const first = seen === null;
          await changeRef.current();
          seen = signature;
          // Something arrived: the conversation is live, keep the quick pace.
          if (!first) lastActivity = Date.now();
          next = pace();
        }
      } catch {
        // The reload failed; "seen" is unchanged, so the next round loads again.
      } finally {
        running = false;
        schedule(next);
      }
    };

    const onActivity = () => {
      const wasQuiet = Date.now() - lastActivity >= CALM_AFTER_MS;
      lastActivity = Date.now();
      if (wasQuiet) schedule(0);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (timer) clearTimeout(timer);
        timer = null;
        return;
      }
      lastActivity = Date.now();
      schedule(0);
    };

    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);
    window.addEventListener("focus", onVisibility);
    document.addEventListener("visibilitychange", onVisibility);
    schedule(0);

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("focus", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { api, ApiError, type SignupFeed } from "./api";

/** When this browser last looked at the sign-ups; anything newer counts as new. */
const SEEN_KEY = "ahoy-admin-signups-seen";
const POLL_MS = 60_000;
const FIRST_VISIT_MS = 7 * 24 * 60 * 60 * 1000;

function readSeen(): string {
  const stored = localStorage.getItem(SEEN_KEY);
  if (stored && !Number.isNaN(Date.parse(stored))) return stored;
  // First visit on this browser: the last week counts as new, not every account ever opened.
  const start = new Date(Date.now() - FIRST_VISIT_MS).toISOString();
  localStorage.setItem(SEEN_KEY, start);
  return start;
}

export interface SignupFeedState {
  /** null while loading, and for roles that may not see sign-ups (the bell is hidden then). */
  feed: SignupFeed | null;
  newCount: number;
  /** Rows newer than this are marked as new. */
  seenAt: string;
  markSeen: () => void;
}

/** New boat owners and affiliates: read on load, every minute while the tab is visible, and when it comes back. */
export function useSignupFeed(): SignupFeedState {
  const pathname = usePathname();
  const [feed, setFeed] = useState<SignupFeed | null>(null);
  const [seenAt, setSeenAt] = useState("");
  const [allowed, setAllowed] = useState(true);

  const load = useCallback(async () => {
    const since = readSeen();
    try {
      const next = await api.getSignupFeed(since);
      setFeed(next);
      setSeenAt(since);
    } catch (err) {
      // A role without the permission stops asking; anything else is retried at the next tick.
      if (err instanceof ApiError && err.status === 403) setAllowed(false);
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    tick();
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [allowed, load]);

  /** The newest row's own time, not the clock's: a sign-up arriving meanwhile stays new. */
  const markSeen = useCallback(() => {
    const newest = feed?.items[0]?.createdAt;
    if (newest && newest > readSeen()) localStorage.setItem(SEEN_KEY, newest);
    setFeed((f) => (f ? { ...f, newOwners: 0, newAffiliates: 0 } : f));
  }, [feed]);

  const newCount = feed ? feed.newOwners + feed.newAffiliates : 0;
  // The list page shows the same rows, so opening it counts as having looked.
  useEffect(() => {
    if (pathname === "/signups" && newCount > 0) markSeen();
  }, [pathname, newCount, markSeen]);

  return { feed, newCount, seenAt, markSeen };
}

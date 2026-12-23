"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ApiError } from "./api";

/**
 * A list's filters kept in the address (?status=…&page=2), so a link can open a filtered list and
 * the back button returns to it. Changing a filter goes back to page 1.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const query = params.toString();

  const values = useMemo(() => {
    const p = new URLSearchParams(query);
    return Object.fromEntries(keys.map((k) => [k, p.get(k) ?? ""])) as Record<K, string>;
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const change = useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(query);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [query, pathname, router]
  );
  const set = useCallback((patch: Partial<Record<K, string>>) => change({ page: "", ...(patch as Record<string, string>) }), [change]);
  const setPage = useCallback((n: number) => change({ page: n > 1 ? String(n) : "" }), [change]);
  const clear = useCallback(() => router.replace(pathname, { scroll: false }), [pathname, router]);
  const active = keys.some((k) => values[k] !== "");
  return { values, page, set, setPage, clear, active };
}

/**
 * Loads data whenever `key` changes. An answer that arrives after a newer request is dropped, and
 * `reload` refreshes in place without blanking the page.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null }>({ key: "", data: null, error: null });
  const [tick, setTick] = useState(0);
  const latest = useRef(load);
  latest.current = load;

  useEffect(() => {
    let alive = true;
    latest
      .current()
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((err) => {
        if (alive) setState((s) => ({ key, data: s.key === key ? s.data : null, error: err instanceof ApiError ? err.message : "Yüklenemedi. Tekrar dene." }));
      });
    return () => {
      alive = false;
    };
  }, [key, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data: state.data, error: state.error, loading: state.key !== key, reload };
}

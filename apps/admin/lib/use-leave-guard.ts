"use client";

import { useEffect, useRef, type MutableRefObject } from "react";

const LEAVE_TEXT = "Kaydedilmemiş değişiklikler var. Sayfadan çıkarsan kaybolur. Çıkılsın mı?";

/** Unsaved changes: the browser asks on reload/close; links inside the panel ask here. */
export function useLeaveGuard(dirty: boolean, leavingRef: MutableRefObject<boolean>) {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current || leavingRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || leavingRef.current || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      // Synchronous on purpose: the click must be stopped or let through right here.
      if (window.confirm(LEAVE_TEXT)) leavingRef.current = true;
      else {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [leavingRef]);
}

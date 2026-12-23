"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon, cn, faBell } from "@ahoy/ui";
import type { SignupFeedState } from "../lib/signup-feed";

const KIND = { owner: "Tekne sahibi", affiliate: "Tanıtım ortağı" } as const;
const WHEN = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Top bar bell: who signed up as a boat owner or an affiliate since this browser last looked. */
export function SignupBell({ feed, newCount, seenAt, markSeen }: SignupFeedState) {
  const [open, setOpen] = useState(false);
  /** The "new" marks stay while the list is open, although opening it already counts as seen. */
  const [newSince, setNewSince] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!feed) return null;

  function toggle() {
    if (!open) {
      setNewSince(seenAt);
      markSeen();
    }
    setOpen(!open);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={newCount > 0 ? `Yeni kayıtlar: ${newCount} yeni` : "Yeni kayıtlar"}
        onClick={toggle}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-gray-600 transition hover:bg-gray-100 hover:text-ink"
      >
        <FontAwesomeIcon icon={faBell} className="text-[17px]" />
        {newCount > 0 ? (
          <span className="absolute right-0 top-0 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[18px] text-white">
            {newCount > 99 ? "99+" : newCount}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="fixed inset-x-4 top-[64px] z-20 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-modal sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[340px]">
          <p className="border-b border-gray-100 px-4 py-3 text-body-sm font-bold text-ink">Yeni kayıtlar</p>
          {feed.items.length === 0 ? (
            <p className="px-4 py-6 text-body-sm text-gray-500">Henüz kayıt yok.</p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto py-1">
              {feed.items.map((item) => {
                const isNew = item.createdAt > newSince;
                return (
                  <li key={`${item.type}-${item.id}`}>
                    <Link
                      href={item.type === "owner" ? `/users/${item.id}` : `/support/${item.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-3 px-4 py-2.5 hover:bg-gray-50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-body-sm text-ink", isNew ? "font-bold" : "font-medium")}>{item.name}</span>
                        <span className="block text-caption text-gray-500">
                          {KIND[item.type]} · {WHEN.format(new Date(item.createdAt))}
                        </span>
                      </span>
                      {isNew ? <span className="mt-0.5 shrink-0 text-caption font-semibold text-red-600">Yeni</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link
            href="/signups"
            onClick={() => setOpen(false)}
            className="block border-t border-gray-100 px-4 py-3 text-body-sm font-semibold text-brand-600 hover:bg-gray-50"
          >
            Tüm kayıtlar
          </Link>
        </div>
      ) : null}
    </div>
  );
}

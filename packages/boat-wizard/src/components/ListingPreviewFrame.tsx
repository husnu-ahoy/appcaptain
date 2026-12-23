"use client";

import { cn } from "@ahoy/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SerializedBoat } from "../types";

/**
 * İlanın sitedeki tekne sayfasıyla birebir önizlemesi: sitenin `/onizleme` sayfası çerçeve
 * içinde açılır ve ilanın o anki hâlini bu pencereden mesajla alır (adreste ya da sunucuda
 * hiçbir şey tutulmaz). Mesaj yalnız `webOrigin` adresine gönderilir; site de yalnız kendi
 * izin listesindeki panellerden kabul eder (packages/config/preview.mjs).
 */

export const PREVIEW_READY = "ahoy:preview-ready";
export const PREVIEW_BOAT = "ahoy:preview-boat";

/** Sayfa bu sürede "hazırım" demezse yerine `fallback` çizilir. */
const READY_TIMEOUT_MS = 12_000;

export interface ListingPreviewOptions {
  /** Sitenin adresi, ör. "https://www.ahoyboat.com". */
  webOrigin: string;
  /** İlan sahibi kutusunda görünecek, herkese açık bilgiler. */
  owner?: Omit<NonNullable<SerializedBoat["owner"]>, "joinedAt"> | null;
}

/** Sitenin herkese açık yanıtında olmayan alanlar (sahip kimliği, belge dosyaları …) gönderilmez. */
function publicBoat(boat: SerializedBoat, owner: ListingPreviewOptions["owner"]) {
  const { ownerId: _ownerId, rejectionReason: _reason, ...rest } = boat;
  return {
    ...rest,
    // Panel katılım tarihini bilmez; ilanın açıldığı tarih en yakın karşılığıdır.
    owner: owner ? { ...owner, joinedAt: String(boat.createdAt) } : null,
    photos: boat.photos.map(({ storagePath: _path, ...photo }) => photo),
    documents: boat.documents.map(({ documentTypeKey, documentTypeLabel }) => ({ documentTypeKey, documentTypeLabel })),
  };
}

export function ListingPreviewFrame({
  boat,
  webOrigin,
  owner,
  fallback,
  className,
}: ListingPreviewOptions & { boat: SerializedBoat; fallback: ReactNode; className?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== webOrigin || e.source !== frame.current?.contentWindow) return;
      if ((e.data as { type?: unknown } | null)?.type === PREVIEW_READY) setState("ready");
    };
    window.addEventListener("message", onMessage);
    const timer = window.setTimeout(() => setState((s) => (s === "loading" ? "failed" : s)), READY_TIMEOUT_MS);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
    };
  }, [webOrigin]);

  // İlan değiştikçe (ör. fotoğraf eklendi) açık önizleme de yenilenir.
  useEffect(() => {
    if (state !== "ready") return;
    frame.current?.contentWindow?.postMessage({ type: PREVIEW_BOAT, boat: publicBoat(boat, owner) }, webOrigin);
  }, [state, boat, owner, webOrigin]);

  if (state === "failed") return <>{fallback}</>;
  return (
    <div className={cn("relative bg-white", className)}>
      {state === "loading" ? (
        <p role="status" className="absolute inset-0 grid place-items-center text-[15px] text-gray-500">
          Önizleme hazırlanıyor…
        </p>
      ) : null}
      <iframe
        ref={frame}
        src={`${webOrigin}/onizleme`}
        title="İlanın sitedeki görünümü"
        className="relative block h-full w-full border-0"
      />
    </div>
  );
}

import { NextResponse } from "next/server";
import { isSameOriginJsonRequest, isSameOriginRequest } from "@ahoy/shared";

/** The origin the browser used to reach this app (works behind Vercel's proxy). */
function requestOrigin(req: Request): string {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

/**
 * These handlers set or clear the refresh cookie, so a page on another site must
 * not be able to trigger them (login CSRF, forced logout). Returns a 403
 * response to send, or null when the request may proceed.
 */
export function rejectCrossSite(req: Request, { json }: { json: boolean }): NextResponse | null {
  const origin = requestOrigin(req);
  const ok = json ? isSameOriginJsonRequest(req.headers, origin) : isSameOriginRequest(req.headers, origin);
  return ok ? null : NextResponse.json({ message: "Geçersiz istek kaynağı" }, { status: 403 });
}

/** Responses that carry access tokens must never be cached by the browser or a CDN. */
export function noStore<T extends NextResponse>(response: T): T {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/**
 * Yenileme çerezinin ömrü API'nin verdiği oturuma göre: "Beni hatırla" işaretsizse
 * tarayıcı kapanınca silinen çerez (maxAge yok), işaretliyse oturumun bitişine kadar.
 * API eski sürümse (session yok) 12 saatlik güvenli bir üst sınır kullanılır.
 */
export function refreshCookieAge(session: { expiresAt?: string; remember?: boolean } | undefined): { maxAge?: number } {
  if (!session) return { maxAge: 12 * 60 * 60 };
  if (!session.remember) return {};
  const seconds = Math.floor((new Date(session.expiresAt ?? 0).getTime() - Date.now()) / 1000);
  return { maxAge: Number.isFinite(seconds) ? Math.max(0, seconds) : 0 };
}

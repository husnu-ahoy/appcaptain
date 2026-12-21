import { setAccessToken } from "./token-store";

type SessionExpiredListener = () => void;

const listeners = new Set<SessionExpiredListener>();

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Clears the in-memory token and notifies auth UI to reset. */
export function notifySessionExpired(): void {
  setAccessToken(null);
  for (const listener of listeners) listener();
}

type SessionIdleListener = () => void;
const idleListeners = new Set<SessionIdleListener>();

/** "Beni hatırla" işaretsiz oturum işlem yapılmadan süresini doldurdu. */
export function onSessionIdle(listener: SessionIdleListener): () => void {
  idleListeners.add(listener);
  return () => idleListeners.delete(listener);
}

export function notifySessionIdle(): void {
  for (const listener of idleListeners) listener();
}

/**
 * Giriş sayfasında gösterilecek çıkış nedeni. Sekmenin hafızasında taşınır: oturum
 * temizlenince sayfa koruması da /login'e yönlendirir ve adresteki ?expired= kaybolabilir.
 */
const NOTICE_KEY = "ahoy-captain-signed-out";
export type SignedOutReason = "idle" | "expired";

export function rememberSignedOutReason(reason: SignedOutReason): void {
  try {
    sessionStorage.setItem(NOTICE_KEY, reason);
  } catch {
    /* yok say */
  }
}

/** Son çıkışın nedeni (varsa). Başarılı girişte clearSignedOutReason ile silinir. */
export function peekSignedOutReason(): SignedOutReason | null {
  try {
    const v = sessionStorage.getItem(NOTICE_KEY);
    return v === "idle" || v === "expired" ? v : null;
  } catch {
    return null;
  }
}

export function clearSignedOutReason(): void {
  try {
    sessionStorage.removeItem(NOTICE_KEY);
  } catch {
    /* yok say */
  }
}

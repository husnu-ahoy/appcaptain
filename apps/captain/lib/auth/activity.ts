import type { AuthSessionInfoDTO } from "@ahoy/shared";

/**
 * Hareketsizlik takibi. "Beni hatırla" işaretsiz oturum, panelde 1 saat (API'nin
 * verdiği idleMinutes) hiçbir işlem yapılmazsa kapanır. Son işlem anı localStorage'da
 * tutulur: aynı panelin açık başka sekmesinde çalışmak da oturumu canlı tutar.
 * Asıl sınır sunucudadır; bu dosya ekranı zamanında kapatır ve boşta bekleyen sekmenin
 * oturumu kendiliğinden yenilemesini durdurur.
 */
const ACTIVITY_KEY = "ahoy-captain-last-activity";
const WRITE_EVERY_MS = 10_000;

let session: AuthSessionInfoDTO | null = null;
let lastActivity = Date.now();
let lastWrite = 0;

/**
 * Oturum bilgisini saklar. İşlem saymaz: yenileme kendiliğinden olur ve boşta geçen
 * süreyi sıfırlamamalı. Giriş ve paneli açmak işlem olarak ayrıca kaydedilir.
 */
export function setSessionInfo(info: AuthSessionInfoDTO | null | undefined): void {
  session = info ?? null;
}

export function getSessionInfo(): AuthSessionInfoDTO | null {
  return session;
}

export function recordActivity(force = false): void {
  const now = Date.now();
  lastActivity = now;
  if (!force && now - lastWrite < WRITE_EVERY_MS) return;
  lastWrite = now;
  try {
    localStorage.setItem(ACTIVITY_KEY, String(now));
  } catch {
    /* gizli sekme vb.: yalnız bu sekmenin bilgisi kullanılır */
  }
}

export function lastActivityAt(): number {
  let shared = 0;
  try {
    shared = Number(localStorage.getItem(ACTIVITY_KEY)) || 0;
  } catch {
    /* yok say */
  }
  return Math.max(lastActivity, shared);
}

/** Hareketsizlikten kapanmaya kalan süre (ms); sınır yoksa null. */
export function idleRemainingMs(now = Date.now()): number | null {
  if (!session?.idleMinutes) return null;
  return session.idleMinutes * 60_000 - (now - lastActivityAt());
}

/** Oturumun en geç kapanışına kalan süre (ms); bilgi yoksa null. */
export function sessionRemainingMs(now = Date.now()): number | null {
  if (!session?.expiresAt) return null;
  const end = new Date(session.expiresAt).getTime();
  return Number.isFinite(end) ? end - now : null;
}

export function isIdle(now = Date.now()): boolean {
  const left = idleRemainingMs(now);
  return left !== null && left <= 0;
}

const EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/** Kullanıcı işlemlerini dinler; bırakmak için dönen işlevi çağır. */
export function startActivityTracking(): () => void {
  // Sekmeye geri dönmek işlem sayılmaz: saatlerce boş kalan sekme açılınca kapanmalı.
  const onActivity = () => recordActivity();
  for (const name of EVENTS) window.addEventListener(name, onActivity, { passive: true, capture: true });
  return () => {
    for (const name of EVENTS) window.removeEventListener(name, onActivity, { capture: true });
  };
}

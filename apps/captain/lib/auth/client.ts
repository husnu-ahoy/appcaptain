import type { AuthResponseDTO, AuthUserDTO, SignupCodeDTO, SignupInput, SignupVerifyInput } from "@ahoy/shared";
import { getAccessToken, setAccessToken } from "./token-store";
import { isIdle, setSessionInfo } from "./activity";
import { notifySessionIdle } from "./session-events";
import type { SocialProvider } from "./social";

let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let inflightRefresh: Promise<AuthResponseDTO | null> | null = null;

/** Reads the `exp` claim (ms epoch) from a JWT without verifying it. */
function decodeJwtExpMs(token: string): number | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const payload = JSON.parse(json) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function clearProactiveRefresh(): void {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

/**
 * Silently refresh the access token ~90s before it expires so an active
 * captain is never bounced to the login screen mid-session. Rescheduled after
 * every successful refresh.
 */
function scheduleProactiveRefresh(token: string): void {
  clearProactiveRefresh();
  const expMs = decodeJwtExpMs(token);
  if (expMs === null) return;
  const leadMs = 90_000;
  const delay = Math.max(15_000, expMs - Date.now() - leadMs);
  refreshTimer = setTimeout(() => {
    // Boşta bekleyen panel oturumu kendiliğinden uzatmaz.
    if (isIdle()) {
      notifySessionIdle();
      return;
    }
    void refreshSession();
  }, delay);
}

export class AuthError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function authFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const { method = "GET", body } = options;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "include",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // Tarayıcının kendi metni ("Failed to fetch", "Load failed") kaptana bir şey anlatmaz.
    throw new AuthError(0, "Bağlantı kurulamadı. Yazdıkların duruyor; internetini kontrol edip tekrar dene.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new AuthError(
      res.status,
      (data && (data.message as string)) || "İstek başarısız",
      data?.code
    );
  }
  return data as T;
}

/** Yanıtı gelmeyen istek: sunucu işi yapmış da olabilir, yapmamış da. */
const isUncertain = (err: unknown) => err instanceof AuthError && (err.status === 0 || err.status >= 500);

/** Kayıt, 1. adım: e-postaya 6 haneli kod gönderir. Hesap henüz açılmaz. */
export function startSignup(body: SignupInput): Promise<SignupCodeDTO> {
  return authFetch<SignupCodeDTO>("/api/auth/signup/start", { method: "POST", body });
}

/** Doğrulama isteği yanıtsız kalan kod: hesap açılmış olabilir. */
let unansweredTicket: string | null = null;

/**
 * Kayıt, 2. adım: doğru kod hesabı açar ve giriş yapar. Bağlantı bu sırada koparsa
 * kaptan yeniden dener; ilk istek hesabı aslında açtıysa yanıt "zaten kayıtlı" olur ve
 * aynı şifreyle giriş yapılır, kendi açtığı hesabın kapısında kalmaz.
 */
export async function verifySignup(email: string, body: SignupVerifyInput): Promise<AuthResponseDTO> {
  let data: AuthResponseDTO;
  try {
    data = await authFetch<AuthResponseDTO>("/api/auth/signup/verify", { method: "POST", body });
  } catch (err) {
    if (isUncertain(err)) unansweredTicket = body.ticket;
    if (err instanceof AuthError && err.status === 409 && unansweredTicket === body.ticket) {
      const session = await login({ email, password: body.password });
      unansweredTicket = null;
      return session;
    }
    throw err;
  }
  unansweredTicket = null;
  setAccessToken(data.accessToken);
  setSessionInfo(data.session);
  scheduleProactiveRefresh(data.accessToken);
  return data;
}

export async function login(body: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthResponseDTO> {
  const data = await authFetch<AuthResponseDTO>("/api/auth/login", {
    method: "POST",
    body,
  });
  setAccessToken(data.accessToken);
  setSessionInfo(data.session);
  scheduleProactiveRefresh(data.accessToken);
  return data;
}

/** "Google / Apple ile devam et": Supabase'in o girişle açtığı oturumu panelin kendi oturumuyla değiştirir. */
export async function socialLogin(provider: SocialProvider, accessToken: string): Promise<AuthResponseDTO> {
  const data = await authFetch<AuthResponseDTO>(`/api/auth/${provider}`, {
    method: "POST",
    body: { accessToken },
  });
  setAccessToken(data.accessToken);
  setSessionInfo(data.session);
  scheduleProactiveRefresh(data.accessToken);
  return data;
}

export function refreshSession(): Promise<AuthResponseDTO | null> {
  // Dedupe concurrent refreshes: each refresh rotates (revokes) the previous
  // refresh token, so parallel calls (Strict Mode double-mount, multiple 401s,
  // proactive timer + reactive retry) would otherwise invalidate each other.
  if (inflightRefresh) return inflightRefresh;
  inflightRefresh = (async () => {
    try {
      const data = await authFetch<AuthResponseDTO & { authenticated?: boolean }>(
        "/api/auth/session"
      );
      if (data.authenticated === false || !data.accessToken) {
        setAccessToken(null);
        setSessionInfo(null);
        clearProactiveRefresh();
        return null;
      }
      setAccessToken(data.accessToken);
      setSessionInfo(data.session);
      scheduleProactiveRefresh(data.accessToken);
      return data;
    } catch {
      setAccessToken(null);
      clearProactiveRefresh();
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();
  return inflightRefresh;
}

/**
 * "Şifreni değiştir": the API signs out every other device and returns a fresh
 * session for this one (the route handler stores the new refresh cookie).
 */
export async function changePassword(body: {
  currentPassword: string;
  newPassword: string;
}): Promise<AuthResponseDTO> {
  const token = getAccessToken();
  const res = await fetch("/api/auth/change-password", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new AuthError(res.status, (data && (data.message as string)) || "Şifre değiştirilemedi");
  }
  setAccessToken(data.accessToken);
  setSessionInfo(data.session);
  scheduleProactiveRefresh(data.accessToken);
  return data as AuthResponseDTO;
}

export async function logoutSession(): Promise<void> {
  try {
    await authFetch("/api/auth/logout", { method: "POST", body: {} });
  } finally {
    clearProactiveRefresh();
    setAccessToken(null);
    setSessionInfo(null);
  }
}

export async function fetchMe(accessToken: string): Promise<AuthUserDTO | null> {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
  const res = await fetch(`${base}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { user: AuthUserDTO };
  return data.user;
}

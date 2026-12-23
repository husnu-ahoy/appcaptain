import { NextResponse } from "next/server";
import { noStore, refreshCookieAge } from "./guard";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export const REFRESH_COOKIE = "gyb_refresh";

/** API bir soğuk başlangıçta birkaç saniye bekletebilir; bundan uzunu artık yanıt gelmeyecek demektir. */
const TIMEOUT_MS = 20_000;

const UNAVAILABLE = {
  message: "Şu anda sunucuya ulaşamadık. Yazdıkların duruyor, birkaç saniye sonra tekrar dene.",
  code: "UPSTREAM_UNAVAILABLE",
};

export interface UpstreamResult {
  ok: boolean;
  status: number;
  data: any;
}

/**
 * API'nin /auth uçlarına giden tek yol. Ağ hatası, zaman aşımı ya da 5xx yanıt
 * fırlatılmaz: hepsi Türkçe mesajlı 503 olur; istemci bunu "sonuç belirsiz" sayar.
 */
export async function callAuthApi(
  path: string,
  { body, authorization }: { body: string; authorization?: string }
): Promise<UpstreamResult> {
  try {
    const res = await fetch(`${API}/api/v1/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await res.json().catch(() => null);
    // "Kod gönderilemedi" kaptana olduğu gibi söylenir; öteki sunucu hataları genel mesajla.
    if ((res.status >= 500 && data?.code !== "MAIL_FAILED") || !data) {
      console.error(`captain auth: ${path} answered ${res.status}`);
      return { ok: false, status: 503, data: UNAVAILABLE };
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    console.error(`captain auth: ${path} unreachable (${err instanceof Error ? err.name : "unknown"})`);
    return { ok: false, status: 503, data: UNAVAILABLE };
  }
}

/** Oturumu tarayıcıya verir; yenileme anahtarı yalnızca httpOnly çereze yazılır. */
export function sessionResponse(data: any, extra: Record<string, unknown> = {}): NextResponse {
  const response = NextResponse.json({
    ...extra,
    accessToken: data.accessToken,
    user: data.user,
    session: data.session,
  });
  if (data.refreshToken) {
    response.cookies.set(REFRESH_COOKIE, data.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      ...refreshCookieAge(data.session),
    });
  }
  return noStore(response);
}

/** Yalnızca API oturumu gerçekten reddettiyse çerez silinir; geçici bir hata kaptanı oturumdan atmaz. */
export function sessionRefused(status: number): boolean {
  return status === 401 || status === 403;
}

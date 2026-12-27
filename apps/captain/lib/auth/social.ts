import { supabase, supabaseAnonKey, supabaseConfigured, supabaseUrl } from "../supabase";

/**
 * "Google ile devam et" ve "Apple ile devam et" (kaptan paneli).
 *
 *  1. `startSocialSignIn` kaptanı Google'a ya da Apple'a gönderir (Supabase üzerinden).
 *  2. Dönüş /login?google=1&code=… adresinedir; Supabase istemcisi kodu kendi oturumuna
 *     çevirir.
 *  3. `finishSocialSignIn` o oturumun erişim anahtarını verir; giriş sayfası bunu
 *     API'ye gönderip panelin kendi oturumunu alır. Supabase oturumu burada biter:
 *     tarayıcıdan silinir, panelde kullanılmaz.
 */

export type SocialProvider = "google" | "apple";

export const PROVIDER_NAME: Record<SocialProvider, string> = { google: "Google", apple: "Apple" };

/** Adı eski: Supabase'de izinli dönüş adresi değişmesin diye Apple da aynı adrese döner. */
const RETURN_FLAG = "google";
const REDIRECT_KEY = "ahoy_captain_google_redirect";
/** Hangi düğmeyle gidildi: dönüş adresi ikisinde de aynı olduğundan burada tutulur. */
const PROVIDER_KEY = "ahoy_captain_social_provider";

let availability: Promise<SocialProvider[]> | null = null;

/** Supabase projesinde açık olan girişler. Kapalı olanın düğmesi hiç gösterilmez. */
export function availableProviders(): Promise<SocialProvider[]> {
  if (!supabaseConfigured) return Promise.resolve([]);
  availability ??= fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { external?: Record<string, boolean> } | null) =>
      (["google", "apple"] as const).filter((provider) => data?.external?.[provider] === true)
    )
    .catch(() => []);
  return availability;
}

/** Google'a ya da Apple'a gider. `redirect`: girişten sonra açılacak panel sayfası (varsa). */
export async function startSocialSignIn(provider: SocialProvider, redirect: string | null): Promise<void> {
  try {
    window.sessionStorage.setItem(PROVIDER_KEY, provider);
    if (redirect) window.sessionStorage.setItem(REDIRECT_KEY, redirect);
    else window.sessionStorage.removeItem(REDIRECT_KEY);
  } catch {
    // Depolama kapalıysa Google girişi yine çalışır; yalnız panelin ana sayfasına döner.
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      // Supabase'de izinli dönüş adresi bu; /login, sorgusuyla birlikte /giris'e yönlenir (lib/old-paths.mjs).
      redirectTo: `${window.location.origin}/login?${RETURN_FLAG}=1`,
      // Hesap seçtirme Google'a özgüdür; Apple bu ayarı tanımaz.
      ...(provider === "google" ? { queryParams: { prompt: "select_account" } } : {}),
    },
  });
  if (error) throw new Error(`${PROVIDER_NAME[provider]} ile giriş başlatılamadı. Lütfen tekrar dene.`);
}

/** Bu sayfa yüklemesi Google'dan ya da Apple'dan dönüş mü? */
export function isSocialReturn(params: URLSearchParams): boolean {
  return params.get(RETURN_FLAG) === "1";
}

function take(key: string): string | null {
  try {
    const value = window.sessionStorage.getItem(key);
    window.sessionStorage.removeItem(key);
    return value;
  } catch {
    return null;
  }
}

/** Gitmeden önce istenen sayfa; okunduktan sonra silinir. */
export const takeSocialRedirect = (): string | null => take(REDIRECT_KEY);

/** Dönülen giriş; okunduktan sonra silinir. */
export const takeSocialProvider = (): SocialProvider => (take(PROVIDER_KEY) === "apple" ? "apple" : "google");

/**
 * Dönüşte Supabase oturumunun erişim anahtarı. Kaptan Google ya da Apple ekranında
 * vazgeçtiyse ya da bir şey ters gittiyse Türkçe bir hata fırlatır.
 */
export async function finishSocialSignIn(provider: SocialProvider, params: URLSearchParams): Promise<string> {
  if (params.get("error") || params.get("error_description")) {
    throw new Error(`${PROVIDER_NAME[provider]} ile giriş tamamlanmadı. İstersen tekrar dene.`);
  }
  // getSession, istemcinin adresteki kodu oturuma çevirmesini bekler.
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error(`${PROVIDER_NAME[provider]} ile giriş tamamlanamadı. Lütfen tekrar dene.`);
  return token;
}

/** Supabase oturumunu bu tarayıcıdan siler (panel kendi oturumunu kullanır). */
export async function dropSocialSession(): Promise<void> {
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
}

import { supabase, supabaseAnonKey, supabaseConfigured, supabaseUrl } from "../supabase";

/**
 * "Google ile devam et" (kaptan paneli).
 *
 *  1. `startGoogleSignIn` kaptanı Google'a gönderir (Supabase üzerinden).
 *  2. Google, /login?google=1&code=… adresine döner; Supabase istemcisi kodu kendi
 *     oturumuna çevirir.
 *  3. `finishGoogleSignIn` o oturumun erişim anahtarını verir; giriş sayfası bunu
 *     API'ye gönderip panelin kendi oturumunu alır. Supabase oturumu burada biter:
 *     tarayıcıdan silinir, panelde kullanılmaz.
 */

const RETURN_FLAG = "google";
const REDIRECT_KEY = "ahoy_captain_google_redirect";

let availability: Promise<boolean> | null = null;

/** Supabase projesinde Google girişi açık mı? Kapalıysa düğme hiç gösterilmez. */
export function googleSignInAvailable(): Promise<boolean> {
  if (!supabaseConfigured) return Promise.resolve(false);
  availability ??= fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { external?: Record<string, boolean> } | null) => data?.external?.google === true)
    .catch(() => false);
  return availability;
}

/** Google'a gider. `redirect`: girişten sonra açılacak panel sayfası (varsa). */
export async function startGoogleSignIn(redirect: string | null): Promise<void> {
  try {
    if (redirect) window.sessionStorage.setItem(REDIRECT_KEY, redirect);
    else window.sessionStorage.removeItem(REDIRECT_KEY);
  } catch {
    // Depolama kapalıysa giriş yine çalışır; yalnız panelin ana sayfasına döner.
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      // Supabase'de izinli dönüş adresi bu; /login, sorgusuyla birlikte /giris'e yönlenir (lib/old-paths.mjs).
      redirectTo: `${window.location.origin}/login?${RETURN_FLAG}=1`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw new Error("Google ile giriş başlatılamadı. Lütfen tekrar dene.");
}

/** Bu sayfa yüklemesi Google'dan dönüş mü? */
export function isGoogleReturn(params: URLSearchParams): boolean {
  return params.get(RETURN_FLAG) === "1";
}

/** Google'a gitmeden önce istenen sayfa; okunduktan sonra silinir. */
export function takeGoogleRedirect(): string | null {
  try {
    const value = window.sessionStorage.getItem(REDIRECT_KEY);
    window.sessionStorage.removeItem(REDIRECT_KEY);
    return value;
  } catch {
    return null;
  }
}

/**
 * Dönüşte Supabase oturumunun erişim anahtarı. Kaptan Google ekranında vazgeçtiyse
 * ya da bir şey ters gittiyse Türkçe bir hata fırlatır.
 */
export async function finishGoogleSignIn(params: URLSearchParams): Promise<string> {
  if (params.get("error") || params.get("error_description")) {
    throw new Error("Google ile giriş tamamlanmadı. İstersen tekrar dene.");
  }
  // getSession, istemcinin adresteki kodu oturuma çevirmesini bekler.
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error("Google ile giriş tamamlanamadı. Lütfen tekrar dene.");
  return token;
}

/** Supabase oturumunu bu tarayıcıdan siler (panel kendi oturumunu kullanır). */
export async function dropGoogleSession(): Promise<void> {
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
}

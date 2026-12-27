"use client";

import type { AuthUserDTO, SignupVerifyInput } from "@ahoy/shared";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "../lib/api";
import {
  socialLogin as authSocialLogin,
  login as authLogin,
  logoutSession,
  refreshSession,
  verifySignup as authVerifySignup,
} from "../lib/auth/client";
import type { SocialProvider } from "../lib/auth/social";
import { clearSignedOutReason, onSessionExpired, onSessionIdle, rememberSignedOutReason } from "../lib/auth/session-events";
import {
  idleRemainingMs,
  recordActivity,
  sessionRemainingMs,
  startActivityTracking,
} from "../lib/auth/activity";

/** Hareketsizlikten kapanmadan bu kadar önce uyarı çıkar. */
const IDLE_WARNING_MS = 2 * 60_000;
const IDLE_CHECK_MS = 15_000;

interface AuthContextValue {
  user: AuthUserDTO | null;
  loading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  /** Kaydın son adımı: e-postadaki kod hesabı açar ve giriş yapar. */
  verifySignUp: (email: string, input: SignupVerifyInput) => Promise<void>;
  /** Google ya da Apple dönüşünde: Supabase erişim anahtarını panel oturumuna çevirir. */
  signInWithProvider: (provider: SocialProvider, accessToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  redirectAfterAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  /** Hareketsizlik uyarısı: kapanmaya kalan dakika (yoksa null). */
  const [idleWarning, setIdleWarning] = useState<number | null>(null);
  const router = useRouter();

  const clearSession = useCallback(() => {
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const redirectAfterAuth = useCallback(async () => {
    try {
      const { profile } = await api.getProfile();
      if (!profile?.isComplete) {
        router.replace("/profil/bilgiler");
        return;
      }
      const { items } = await api.myBoats();
      if (items.length === 0) {
        router.replace("/teknelerim");
        return;
      }
      router.replace("/");
    } catch {
      router.replace("/teknelerim");
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    (async () => {
      const session = await refreshSession();
      if (!active) return;
      if (session) {
        // Paneli açmak bir işlemdir.
        recordActivity(true);
        clearSignedOutReason();
        setUser(session.user);
        setIsAuthenticated(true);
      } else {
        clearSession();
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [clearSession]);

  useEffect(() => {
    return onSessionExpired(() => {
      rememberSignedOutReason("expired");
      clearSession();
      router.replace("/giris?expired=1");
    });
  }, [clearSession, router]);

  // "Beni hatırla" işaretsiz oturum: işlem yapılmazsa kapanır, 2 dakika önce uyarır.
  useEffect(() => {
    if (!isAuthenticated) return;
    let closing = false;
    const close = (reason: "idle" | "1") => {
      if (closing) return;
      closing = true;
      setIdleWarning(null);
      rememberSignedOutReason(reason === "idle" ? "idle" : "expired");
      void logoutSession()
        .catch(() => {})
        .finally(() => {
          clearSession();
          router.replace(`/giris?expired=${reason}`);
        });
    };
    const check = () => {
      const left = idleRemainingMs();
      if (left !== null && left <= 0) return close("idle");
      const total = sessionRemainingMs();
      if (total !== null && total <= 0) return close("1");
      setIdleWarning(left !== null && left <= IDLE_WARNING_MS ? Math.max(1, Math.ceil(left / 60_000)) : null);
    };
    const stopTracking = startActivityTracking();
    const offIdle = onSessionIdle(() => close("idle"));
    const timer = setInterval(check, IDLE_CHECK_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    // Bir işlem olunca uyarı hemen kalksın.
    const onActivity = () => setIdleWarning((w) => (w === null ? w : null));
    window.addEventListener("pointerdown", onActivity, true);
    window.addEventListener("keydown", onActivity, true);
    check();
    return () => {
      stopTracking();
      offIdle();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", onActivity, true);
      window.removeEventListener("keydown", onActivity, true);
    };
  }, [isAuthenticated, clearSession, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated,
      async signIn(email, password, rememberMe) {
        const session = await authLogin({ email, password, rememberMe });
        recordActivity(true);
        clearSignedOutReason();
        setUser(session.user);
        setIsAuthenticated(true);
      },
      async verifySignUp(email, input) {
        const session = await authVerifySignup(email, input);
        recordActivity(true);
        clearSignedOutReason();
        setUser(session.user);
        setIsAuthenticated(true);
      },
      async signInWithProvider(provider, accessToken) {
        const session = await authSocialLogin(provider, accessToken);
        recordActivity(true);
        clearSignedOutReason();
        setUser(session.user);
        setIsAuthenticated(true);
      },
      async signOut() {
        await logoutSession().catch(() => {});
        clearSession();
        router.push("/giris");
      },
      redirectAfterAuth,
    }),
    [user, loading, isAuthenticated, router, redirectAfterAuth, clearSession]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {idleWarning !== null ? (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="cp-toast"
        >
          <p>
            Bir süredir işlem yapmadın. Güvenliğin için oturumun{" "}
            <b>{idleWarning} dakika</b> içinde kapanacak.
          </p>
          <button
            type="button"
            onClick={() => {
              recordActivity(true);
              setIdleWarning(null);
            }}
            className="cp-btn cp-btn--primary cp-btn--sm"
          >
            Devam et
          </button>
        </div>
      ) : null}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

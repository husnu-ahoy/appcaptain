"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { googleSignInAvailable, startGoogleSignIn } from "../../lib/auth/google";

/** Giriş ve kayıt sayfalarının üstündeki iki sekme: aynı kutuda iki yol. */
export function AuthTabs({ active }: { active: "login" | "signup" }) {
  const tabs = [
    { id: "login", href: "/login", label: "Giriş yap" },
    { id: "signup", href: "/signup", label: "Kayıt ol" },
  ] as const;
  return (
    <nav aria-label="Giriş ya da kayıt" className="cp-tabs cp-auth-tabs">
      {tabs.map((tab) => (
        <Link key={tab.id} href={tab.href} aria-current={tab.id === active ? "page" : undefined} className="cp-tab">
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

function GoogleMark() {
  return (
    // Google'ın kendi logosu: renkleri marka kuralı gereği sabit.
    <svg viewBox="0 0 18 18" className="cp-icon cp-icon--sm" aria-hidden focusable="false">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

/**
 * "Google ile devam et" ve altındaki "veya" çizgisi. Supabase projesinde Google
 * girişi kapalıysa hiçbir şey çizmez. Hesabı olan kaptanı içeri alır, olmayana
 * hesap açar; o yüzden giriş ve kayıt sayfalarında aynı düğmedir.
 */
export function GoogleEntry({
  redirect,
  disabled,
  onError,
}: {
  redirect?: string | null;
  disabled?: boolean;
  onError: (message: string) => void;
}) {
  const [available, setAvailable] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let active = true;
    void googleSignInAvailable().then((ok) => {
      if (active) setAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!available) return null;

  return (
    <div>
      <button
        type="button"
        disabled={disabled || leaving}
        onClick={() => {
          setLeaving(true);
          startGoogleSignIn(redirect ?? null).catch((err: unknown) => {
            setLeaving(false);
            onError(err instanceof Error ? err.message : "Google ile giriş başlatılamadı.");
          });
        }}
        className="cp-btn cp-btn--secondary cp-btn--lg cp-btn--block"
      >
        <GoogleMark />
        {leaving ? "Google'a yönlendiriliyorsun…" : "Google ile devam et"}
      </button>
      <div className="cp-or" aria-hidden>
        veya e-posta ile
      </div>
    </div>
  );
}

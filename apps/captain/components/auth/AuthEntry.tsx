"use client";

import { cn } from "@ahoy/ui";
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
    <nav aria-label="Giriş ya da kayıt" className="mb-6 grid grid-cols-2 gap-1 rounded-full bg-gray-100 p-1">
      {tabs.map((tab) => {
        const on = tab.id === active;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex h-11 items-center justify-center rounded-full text-[15px] font-semibold transition",
              on ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" className="h-[18px] w-[18px]" aria-hidden focusable="false">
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
    <div className="mb-5">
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
        className="flex h-12 w-full items-center justify-center gap-3 rounded-full border border-gray-300 bg-white text-[15px] font-semibold text-ink transition hover:border-ink hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-60"
      >
        <GoogleMark />
        {leaving ? "Google'a yönlendiriliyorsun…" : "Google ile devam et"}
      </button>
      <div className="mt-5 flex items-center gap-3 text-[13px] text-gray-400" aria-hidden>
        <span className="h-px flex-1 bg-gray-200" />
        veya e-posta ile
        <span className="h-px flex-1 bg-gray-200" />
      </div>
    </div>
  );
}

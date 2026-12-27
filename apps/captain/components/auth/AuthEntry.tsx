"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PROVIDER_NAME, availableProviders, startSocialSignIn, type SocialProvider } from "../../lib/auth/social";

/** Giriş ve kayıt sayfalarının üstündeki iki sekme: aynı kutuda iki yol. */
export function AuthTabs({ active }: { active: "login" | "signup" }) {
  const tabs = [
    { id: "login", href: "/giris", label: "Giriş yap" },
    { id: "signup", href: "/kayit", label: "Kayıt ol" },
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

function AppleMark() {
  return (
    // Apple'ın kendi logosu: tek renk, düğme yazısıyla aynı.
    <svg viewBox="0 0 24 24" className="cp-icon cp-icon--sm" fill="currentColor" aria-hidden focusable="false">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

const MARK: Record<SocialProvider, () => JSX.Element> = { google: GoogleMark, apple: AppleMark };

/**
 * "Google ile devam et", "Apple ile devam et" ve altlarındaki "veya" çizgisi. Yalnızca
 * Supabase projesinde açık olanlar görünür; hiçbiri açık değilse hiçbir şey çizmez.
 * Hesabı olan kaptanı içeri alır, olmayana hesap açar; o yüzden giriş ve kayıt
 * sayfalarında aynı düğmelerdir.
 */
export function SocialEntry({
  redirect,
  disabled,
  onError,
}: {
  redirect?: string | null;
  disabled?: boolean;
  onError: (message: string) => void;
}) {
  const [providers, setProviders] = useState<SocialProvider[]>([]);
  const [leaving, setLeaving] = useState<SocialProvider | null>(null);

  useEffect(() => {
    let active = true;
    void availableProviders().then((list) => {
      if (active) setProviders(list);
    });
    return () => {
      active = false;
    };
  }, []);

  if (providers.length === 0) return null;

  return (
    <div>
      <div className="cp-social">
        {providers.map((provider) => {
          const Mark = MARK[provider];
          return (
            <button
              key={provider}
              type="button"
              disabled={disabled || leaving !== null}
              onClick={() => {
                setLeaving(provider);
                startSocialSignIn(provider, redirect ?? null).catch((err: unknown) => {
                  setLeaving(null);
                  onError(err instanceof Error ? err.message : `${PROVIDER_NAME[provider]} ile giriş başlatılamadı.`);
                });
              }}
              className="cp-btn cp-btn--secondary cp-btn--lg cp-btn--block"
            >
              <Mark />
              {leaving === provider
                ? `${PROVIDER_NAME[provider]}'a yönlendiriliyorsun…`
                : `${PROVIDER_NAME[provider]} ile devam et`}
            </button>
          );
        })}
      </div>
      {providers.includes("apple") ? (
        // Apple adresi gizlerse mevcut hesabıyla eşleşmez, kaptan boş bir hesaba girer.
        <p className="cp-social-hint">
          Zaten hesabın varsa Apple ekranında “E-postamı Paylaş”ı seç; gizlersen yeni bir hesap açılır.
        </p>
      ) : null}
      <div className="cp-or" aria-hidden>
        veya e-posta ile
      </div>
    </div>
  );
}

"use client";

import { AuthLayout, Button } from "../../components/ds";
import { captainLoginSchema, safeRedirectPath } from "@ahoy/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuthTabs, SocialEntry } from "../../components/auth/AuthEntry";
import { useAuth } from "../../components/auth-provider";
import { Alert, Checkbox, Field, Input } from "../../components/ui";
import { PasswordInput } from "../../components/forms/PasswordField";
import {
  PROVIDER_NAME,
  dropSocialSession,
  finishSocialSignIn,
  isSocialReturn,
  takeSocialProvider,
  takeSocialRedirect,
  type SocialProvider,
} from "../../lib/auth/social";
import { peekSignedOutReason } from "../../lib/auth/session-events";

export default function LoginPage() {
  const { signIn, signInWithProvider, isAuthenticated, loading, redirectAfterAuth } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessionExpired, setSessionExpired] = useState<"expired" | "idle" | null>(null);
  const [activated, setActivated] = useState(false);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  /** Google'dan ya da Apple'dan dönüldü, giriş tamamlanıyor. */
  const [returning, setReturning] = useState<SocialProvider | null>(null);
  const returnHandled = useRef(false);

  // Google'dan ya da Apple'dan dönüş: Supabase oturumu panelin kendi oturumuna çevrilir.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!isSocialReturn(params) || returnHandled.current) return;
    returnHandled.current = true;
    const provider = takeSocialProvider();
    setReturning(provider);
    const wanted = safeRedirectPath(takeSocialRedirect(), window.location.origin);
    if (wanted) setRedirectTo(wanted);
    (async () => {
      try {
        const accessToken = await finishSocialSignIn(provider, params);
        await signInWithProvider(provider, accessToken);
      } catch (err) {
        setError(err instanceof Error ? err.message : `${PROVIDER_NAME[provider]} ile giriş tamamlanamadı.`);
      } finally {
        // Koddan arındırılmış adres: sayfa yenilenirse aynı kod ikinci kez denenmez.
        window.history.replaceState(null, "", "/giris");
        await dropSocialSession();
        setReturning(null);
      }
    })();
  }, [signInWithProvider]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (isSocialReturn(params)) return;
    const expired = params.get("expired");
    const stored = peekSignedOutReason();
    setSessionExpired(expired === "idle" ? "idle" : expired === "1" ? "expired" : stored);
    // Coming from the activation page: the account is ready, fill in its address.
    if (params.get("activated") === "1") {
      setActivated(true);
      const address = params.get("email");
      if (address && address.length <= 254) setEmail(address);
    }
    // Only honor same-origin paths; `/\evil.example` style values are rejected (SEC-19).
    setRedirectTo(safeRedirectPath(params.get("redirect"), window.location.origin));
  }, []);

  const goAfterAuth = useCallback(async () => {
    if (redirectTo) {
      router.replace(redirectTo);
      return;
    }
    await redirectAfterAuth();
  }, [redirectTo, router, redirectAfterAuth]);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      void goAfterAuth();
    }
  }, [loading, isAuthenticated, goAfterAuth]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = captainLoginSchema.safeParse({ email, password, rememberMe });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(field === "email" ? "Geçerli bir e-posta adresi yaz." : "Şifreni yaz.");
      return;
    }
    setBusy(true);
    try {
      await signIn(parsed.data.email, parsed.data.password, parsed.data.rememberMe);
      await goAfterAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş başarısız");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      tag="Kaptan"
      title="Tekrar hoş geldin, kaptan"
      subtitle="Teknelerini, rezervasyonlarını ve kazançlarını tek panelden yönet."
      imageTitle="Teknen denizde, işin bizde."
      imageText="Ahoy ile ilanlarını yayınla, rezervasyon taleplerini onayla ve misafirlerinle doğrudan iletişim kur."
      highlights={["Rezervasyon talepleri", "Müsaitlik takvimi", "Misafir mesajları"]}
      footer={<>© {new Date().getFullYear()} Ahoy Boat</>}
    >
    <AuthTabs active="login" />
    {returning ? (
      <p role="status" className="cp-notice cp-notice--info cp-auth-note">
        {PROVIDER_NAME[returning]} ile giriş yapılıyor…
      </p>
    ) : null}
    <SocialEntry redirect={redirectTo} disabled={busy || returning !== null} onError={setError} />
    <form onSubmit={handleSubmit} className="cp-form" noValidate>
      {sessionExpired ? (
        <Alert variant="warning">
          {sessionExpired === "idle"
            ? "Uzun süre işlem yapılmadığı için oturumun güvenlik amacıyla kapatıldı. Lütfen tekrar giriş yap."
            : "Oturumunuz sona erdi. Lütfen tekrar giriş yapın."}
        </Alert>
      ) : null}
      {activated ? (
        <Alert variant="success">Hesabın etkinleştirildi. Yeni şifrenle giriş yapabilirsin.</Alert>
      ) : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <Field label="E-posta">
        <Input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="kaptan@example.com"
        />
      </Field>
      <Field label="Şifre">
        <PasswordInput
          aria-label="Şifre"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <div className="cp-form-row">
        <Checkbox
          label="Beni hatırla"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
        />
        <Link href="/sifremi-unuttum" className="cp-link">
          Şifremi unuttum
        </Link>
      </div>
      <Button type="submit" size="lg" block loading={busy} disabled={returning !== null}>
        Giriş yap
      </Button>
    </form>
      <p className="cp-auth-switch">
        Hesabın yok mu?{" "}
        <Link href="/kayit" className="cp-link">
          Kaptan olarak kayıt ol
        </Link>
      </p>
    </AuthLayout>
  );
}

"use client";

import { AuthLayout, Button } from "@ahoy/ui";
import { captainLoginSchema, safeRedirectPath } from "@ahoy/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuthTabs, GoogleEntry } from "../../components/auth/AuthEntry";
import { useAuth } from "../../components/auth-provider";
import { Alert, Checkbox, Field, Input } from "../../components/ui";
import { dropGoogleSession, finishGoogleSignIn, isGoogleReturn, takeGoogleRedirect } from "../../lib/auth/google";
import { peekSignedOutReason } from "../../lib/auth/session-events";

export default function LoginPage() {
  const { signIn, signInWithGoogle, isAuthenticated, loading, redirectAfterAuth } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessionExpired, setSessionExpired] = useState<"expired" | "idle" | null>(null);
  const [activated, setActivated] = useState(false);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const googleHandled = useRef(false);

  // Google'dan dönüş: Supabase oturumu panelin kendi oturumuna çevrilir.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!isGoogleReturn(params) || googleHandled.current) return;
    googleHandled.current = true;
    setGoogleBusy(true);
    const wanted = safeRedirectPath(takeGoogleRedirect(), window.location.origin);
    if (wanted) setRedirectTo(wanted);
    (async () => {
      try {
        const accessToken = await finishGoogleSignIn(params);
        await signInWithGoogle(accessToken);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Google ile giriş tamamlanamadı.");
      } finally {
        // Koddan arındırılmış adres: sayfa yenilenirse aynı kod ikinci kez denenmez.
        window.history.replaceState(null, "", "/login");
        await dropGoogleSession();
        setGoogleBusy(false);
      }
    })();
  }, [signInWithGoogle]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (isGoogleReturn(params)) return;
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
    {googleBusy ? (
      <p role="status" className="mb-4 rounded-xl bg-gray-100 px-4 py-3 text-center text-body-sm font-medium text-gray-700">
        Google ile giriş yapılıyor…
      </p>
    ) : null}
    <GoogleEntry redirect={redirectTo} disabled={busy || googleBusy} onError={setError} />
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
        <Input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <div className="flex items-center justify-between gap-3">
        <Checkbox
          label="Beni hatırla"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
        />
        <Link href="/forgot-password" className="text-body-sm text-brand-600 hover:underline">
          Şifremi unuttum
        </Link>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={googleBusy}>
        Giriş yap
      </Button>
    </form>
      <p className="mt-6 text-center text-body-sm text-gray-500">
        Hesabın yok mu?{" "}
        <Link href="/signup" className="font-semibold text-brand-600 hover:underline">
          Kaptan olarak kayıt ol
        </Link>
      </p>
    </AuthLayout>
  );
}

"use client";

import { AuthLayout, Button } from "@ahoy/ui";
import { passwordSchema } from "@ahoy/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Field, Input } from "../../components/ui";
import { ApiError, api } from "../../lib/api";

export default function ResetPasswordPage() {
  const router = useRouter();
  // undefined: not read yet; null: the link carried no token.
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [linkInvalid, setLinkInvalid] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The e-mail puts the token after "#": the fragment never reaches a server
    // or a Referer header. Take it out of the address bar right away.
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    setToken(value);
    if (value) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Şifre uygun değil");
      return;
    }
    if (password !== confirm) {
      setError("Şifreler eşleşmiyor");
      return;
    }
    setBusy(true);
    try {
      await api.resetPassword(token!, password);
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === "RESET_LINK_INVALID") setLinkInvalid(true);
      else setError(err instanceof ApiError ? err.message : "Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  let body: React.ReactNode = null;
  if (done) {
    body = (
      <div className="space-y-4" role="status">
        <Alert variant="success">
          Şifren güncellendi. Güvenliğin için açık oturumların kapatıldı; yeni şifrenle giriş yapabilirsin.
        </Alert>
        <Button size="lg" className="w-full" onClick={() => router.push("/login")}>
          Giriş yap
        </Button>
      </div>
    );
  } else if (token === null || linkInvalid) {
    body = (
      <div className="space-y-4">
        <Alert variant="warning">
          Bu bağlantı geçersiz ya da süresi dolmuş. Bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir.
        </Alert>
        <Button size="lg" className="w-full" onClick={() => router.push("/forgot-password")}>
          Yeni bağlantı iste
        </Button>
      </div>
    );
  } else if (token) {
    body = (
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <Alert variant="danger">{error}</Alert> : null}
        <Field label="Yeni şifre" hint="En az 8 karakter, bir büyük harf ve bir rakam.">
          <Input
            type="password"
            aria-label="Yeni şifre"
            required
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <Field label="Yeni şifre (tekrar)">
          <Input
            type="password"
            aria-label="Yeni şifre (tekrar)"
            required
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Şifremi güncelle
        </Button>
      </form>
    );
  }

  return (
    <AuthLayout
      tag="Kaptan"
      title="Yeni şifreni belirle"
      subtitle="Kaptan hesabın için yeni bir şifre seç."
      imageTitle="Teknen denizde, işin bizde."
      imageText="Ahoy ile ilanlarını yayınla, rezervasyon taleplerini onayla ve misafirlerinle doğrudan iletişim kur."
      footer={<>© {new Date().getFullYear()} Ahoy Boats</>}
    >
      {body}
      <p className="mt-6 text-center text-body-sm text-gray-500">
        <Link href="/login" className="font-semibold text-brand-600 hover:underline">
          Girişe dön
        </Link>
      </p>
    </AuthLayout>
  );
}

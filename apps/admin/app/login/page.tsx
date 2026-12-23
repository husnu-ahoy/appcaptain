"use client";

import { Alert, AuthLayout, Button, Field, Input } from "@ahoy/ui/panel";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "../../lib/api";

/** Back to the page the session ended on; only addresses of this panel are followed. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next) return "/boats";
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin && url.pathname !== "/login" ? url.pathname + url.search : "/boats";
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(email, password);
      router.push(nextPath());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Giriş başarısız");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      tag="Admin"
      imageSrc="/auth-hero.webp"
      title="Yönetim paneline giriş"
      subtitle="İlan onayları, rezervasyonlar, kullanıcılar ve finans tek yerde."
      imageTitle="Ahoy Boat operasyon merkezi"
      imageText="Platformdaki ilanları denetle, kaptanları onayla ve rezervasyon akışını yönet."
      highlights={["İlan moderasyonu", "Finans raporları", "Denetim kaydı"]}
      footer={<>© {new Date().getFullYear()} Ahoy Boat · Yalnızca yetkili personel</>}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <Alert variant="danger">{error}</Alert> : null}
        <Field label="E-posta">
          <Input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ad@ahoyboat.com"
            required
          />
        </Field>
        <Field label="Şifre">
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Giriş yap
        </Button>
      </form>
    </AuthLayout>
  );
}

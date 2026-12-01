"use client";

import { AuthLayout, Button } from "@ahoy/ui";
import Link from "next/link";
import { useState } from "react";
import { Alert, Field, Input } from "../../components/ui";
import { ApiError, api } from "../../lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Geçerli bir e-posta gir");
      return;
    }
    setBusy(true);
    try {
      await api.forgotPassword(value);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      tag="Kaptan"
      title="Şifreni mi unuttun?"
      subtitle="E-posta adresini yaz, sana yeni şifre belirleme bağlantısı gönderelim."
      imageTitle="Teknen denizde, işin bizde."
      imageText="Ahoy ile ilanlarını yayınla, rezervasyon taleplerini onayla ve misafirlerinle doğrudan iletişim kur."
      footer={<>© {new Date().getFullYear()} Ahoy Boats</>}
    >
      {sent ? (
        <div className="space-y-4" role="status">
          <Alert variant="success">
            Bu e-posta adresiyle bir kaptan hesabı varsa birkaç dakika içinde sıfırlama bağlantısı gelecek. Gelen kutunu ve spam
            klasörünü kontrol et.
          </Alert>
          <p className="text-body-sm text-gray-500">
            Bağlantı 1 saat geçerli. E-posta gelmezse birkaç dakika sonra yeniden isteyebilirsin.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error ? <Alert variant="danger">{error}</Alert> : null}
          <Field label="E-posta">
            <Input
              type="email"
              aria-label="E-posta"
              required
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="kaptan@example.com"
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Sıfırlama bağlantısı gönder
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-body-sm text-gray-500">
        Şifreni hatırladın mı?{" "}
        <Link href="/login" className="font-semibold text-brand-600 hover:underline">
          Giriş yap
        </Link>
      </p>
    </AuthLayout>
  );
}

"use client";

import { Button } from "@ahoy/ui";
import { passwordSchema } from "@ahoy/shared";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "../../../components/auth-provider";
import { Protected, TopBar } from "../../../components/protected";
import { Alert, Field, Input } from "../../../components/ui";
import { AuthError, changePassword } from "../../../lib/auth/client";

function ChangePasswordForm() {
  const { user } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (!current) {
      setError("Mevcut şifreni gir.");
      return;
    }
    const parsed = passwordSchema.safeParse(next);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Şifre uygun değil");
      return;
    }
    if (next !== confirm) {
      setError("Yeni şifreler eşleşmiyor");
      return;
    }
    setBusy(true);
    try {
      await changePassword({ currentPassword: current, newPassword: next });
      setDone(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "Şifre değiştirilemedi. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[520px] px-4 py-10 sm:px-6">
      <div className="mb-8 space-y-1">
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Şifre değiştir</h1>
        <p className="text-body-sm text-gray-500">
          {user?.email ? <>Giriş e-postan: {user.email}. </> : null}
          Şifreni değiştirdiğinde diğer cihazlardaki oturumların kapanır; bu cihazda oturumun açık kalır.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {done ? (
          <Alert variant="success" role="status">
            Şifren değiştirildi. Diğer cihazlardaki oturumların kapatıldı.
          </Alert>
        ) : null}
        {error ? <Alert variant="danger">{error}</Alert> : null}
        <Field label="Mevcut şifre">
          <Input
            type="password"
            aria-label="Mevcut şifre"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field label="Yeni şifre" hint="En az 8 karakter, bir büyük harf ve bir rakam.">
          <Input
            type="password"
            aria-label="Yeni şifre"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        <Field label="Yeni şifre (tekrar)">
          <Input
            type="password"
            aria-label="Yeni şifre (tekrar)"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        <div className="flex items-center justify-between gap-3 pt-2">
          <Link href="/forgot-password" className="text-body-sm text-brand-600 hover:underline">
            Mevcut şifremi hatırlamıyorum
          </Link>
          <Button type="submit" size="lg" loading={busy}>
            Şifremi değiştir
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <Protected>
      <div className="min-h-screen bg-white">
        <TopBar />
        <ChangePasswordForm />
      </div>
    </Protected>
  );
}

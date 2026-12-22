"use client";

import { Button, PageHeader } from "../../../components/ds";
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
    <div className="cp-form-page">
      <PageHeader
        title="Şifre değiştir"
        lead={
          <>
            {user?.email ? <>Giriş e-postan: {user.email}. </> : null}
            Şifreni değiştirdiğinde diğer cihazlardaki oturumların kapanır; bu cihazda oturumun açık kalır.
          </>
        }
      />

      <form onSubmit={handleSubmit} className="cp-form" noValidate>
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
        <div className="cp-form-row cp-form-row--end">
          <Link href="/forgot-password" className="cp-link">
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
      <div className="cp-shell">
        <TopBar />
        <main className="cp-main cp-container">
          <ChangePasswordForm />
        </main>
      </div>
    </Protected>
  );
}

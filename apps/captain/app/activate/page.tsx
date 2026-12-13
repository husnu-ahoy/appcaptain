"use client";

import { AuthLayout, Button } from "@ahoy/ui";
import { passwordSchema } from "@ahoy/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Checkbox, Field, Input, Spinner } from "../../components/ui";
import { ApiError, api } from "../../lib/api";

/**
 * "Hesabını etkinleştir": the link in the e-mail the Ahoy team sends when it
 * opens a captain account. The captain sets the first password here, accepts
 * the terms, then signs in.
 */
export default function ActivateAccountPage() {
  const router = useRouter();
  // undefined: not read yet; null: the link carried no token.
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [invite, setInvite] = useState<{ email: string; fullName: string | null } | null>(null);
  const [linkInvalid, setLinkInvalid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneEmail, setDoneEmail] = useState<string | null>(null);

  useEffect(() => {
    // The token rides after "#": the fragment never reaches a server or a
    // Referer header. Take it out of the address bar right away.
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    setToken(value);
    if (value) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    api
      .inspectInvite(token)
      .then((info) => alive && setInvite(info))
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && (err.code === "INVITE_LINK_INVALID" || err.status === 400)) setLinkInvalid(true);
        else setError(err instanceof ApiError ? err.message : "Bağlantı kurulamadı. Sayfayı yenileyip tekrar dene.");
      });
    return () => {
      alive = false;
    };
  }, [token]);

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
    if (!accepted) {
      setError("Devam etmek için kullanım koşullarını ve KVKK aydınlatma metnini kabul etmelisin.");
      return;
    }
    setBusy(true);
    try {
      const res = await api.activateAccount(token!, password);
      setDoneEmail(res.email);
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVITE_LINK_INVALID") setLinkInvalid(true);
      else setError(err instanceof ApiError ? err.message : "Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  const firstName = invite?.fullName?.trim().split(/\s+/)[0];
  let body: React.ReactNode = null;
  if (doneEmail) {
    body = (
      <div className="space-y-4" role="status">
        <Alert variant="success">Hesabın etkinleştirildi. Artık yeni şifrenle giriş yapabilirsin.</Alert>
        <Button
          size="lg"
          className="w-full"
          onClick={() => router.push(`/login?activated=1&email=${encodeURIComponent(doneEmail)}`)}
        >
          Giriş yap
        </Button>
      </div>
    );
  } else if (token === null || linkInvalid) {
    body = (
      <div className="space-y-4">
        <Alert variant="warning">
          Bu bağlantı geçersiz ya da süresi dolmuş. Davet bağlantıları 7 gün geçerlidir ve yalnızca bir kez
          kullanılabilir. Giriş e-postanı yazarak yeni bir bağlantı isteyebilirsin.
        </Alert>
        <Button size="lg" className="w-full" onClick={() => router.push("/forgot-password")}>
          Yeni bağlantı iste
        </Button>
      </div>
    );
  } else if (token && !invite && !error) {
    body = (
      <div className="flex justify-center py-8">
        <Spinner className="h-6 w-6" />
      </div>
    );
  } else if (token) {
    body = (
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <Alert variant="danger">{error}</Alert> : null}
        {invite ? (
          <Field label="Giriş e-postan">
            <Input value={invite.email} disabled aria-label="Giriş e-postan" />
          </Field>
        ) : null}
        <Field label="Şifre" hint="En az 8 karakter, bir büyük harf ve bir rakam.">
          <Input
            type="password"
            aria-label="Şifre"
            required
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <Field label="Şifre (tekrar)">
          <Input
            type="password"
            aria-label="Şifre (tekrar)"
            required
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <div className="rounded-xl bg-gray-50 p-3 text-body-sm text-gray-600">
          <Checkbox
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            label="Kaptan kullanım koşullarını ve KVKK aydınlatma metnini okudum, kabul ediyorum."
          />
          <p className="mt-1.5 pl-7 text-caption text-gray-500">
            <Link href="/legal/terms" target="_blank" className="font-semibold text-brand-600 hover:underline">
              Kullanım koşulları
            </Link>
            {" · "}
            <Link href="/legal/kvkk" target="_blank" className="font-semibold text-brand-600 hover:underline">
              KVKK aydınlatma metni
            </Link>
          </p>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Şifremi belirle
        </Button>
      </form>
    );
  }

  return (
    <AuthLayout
      tag="Kaptan"
      title={firstName ? `Hoş geldin, ${firstName}` : "Hesabını etkinleştir"}
      subtitle="Ahoy ekibi senin için bir kaptan hesabı açtı. Şifreni belirle, paneline giriş yap."
      imageTitle="Teknen denizde, işin bizde."
      imageText="Ahoy ile ilanlarını yayınla, rezervasyon taleplerini onayla ve misafirlerinle doğrudan iletişim kur."
      footer={<>© {new Date().getFullYear()} Ahoy Boats</>}
    >
      {body}
      <p className="mt-6 text-center text-body-sm text-gray-500">
        Şifren var mı?{" "}
        <Link href="/login" className="font-semibold text-brand-600 hover:underline">
          Giriş yap
        </Link>
      </p>
    </AuthLayout>
  );
}

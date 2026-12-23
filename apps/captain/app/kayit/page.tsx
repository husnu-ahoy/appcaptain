"use client";

import { AuthLayout, Button } from "../../components/ds";
import { captainSignupSchema, signupFormSchema, suggestEmailCorrection } from "@ahoy/shared";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AuthTabs, GoogleEntry } from "../../components/auth/AuthEntry";
import { useAuth } from "../../components/auth-provider";
import { Alert, Field, Input } from "../../components/ui";
import { PasswordInput, PasswordRules } from "../../components/forms/PasswordField";
import { api } from "../../lib/api";
import { AuthError } from "../../lib/auth/client";

type MailStatus = "ok" | "no-mail" | "unknown";

const NO_MAIL = "Bu adrese e-posta gidemiyor gibi görünüyor. @ işaretinden sonraki kısmı kontrol et.";

/** Kutuların sırası; ilk hatalı alana bu sırayla gidilir. */
const FIELD_ORDER = ["fullName", "email", "password", "confirmPassword"];

const domainOf = (email: string) => email.trim().toLowerCase().split("@").pop() ?? "";

export default function SignupPage() {
  const { signUp, isAuthenticated, loading, redirectAfterAuth } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  // Alan adı başına bir DNS sorusu yeter; "unknown" saklanmaz, bir sonraki denemede yeniden sorulur.
  const mailChecks = useRef(new Map<string, MailStatus>());
  const latestEmail = useRef("");
  latestEmail.current = email;

  async function mailStatus(address: string): Promise<MailStatus> {
    const domain = domainOf(address);
    const known = mailChecks.current.get(domain);
    if (known) return known;
    try {
      const { status } = await api.checkEmailDomain(address.trim());
      if (status !== "unknown") mailChecks.current.set(domain, status);
      return status;
    } catch {
      // Kontrol yapılamadıysa kayıt engellenmez.
      return "unknown";
    }
  }

  /** Alandan çıkınca: yazım önerisi ve alan adının e-posta alıp almadığı. */
  async function checkEmail(value: string) {
    const address = value.trim();
    setEmailSuggestion(suggestEmailCorrection(address));
    if (!captainSignupSchema.shape.email.safeParse(address).success) return;
    const status = await mailStatus(address);
    if (status === "no-mail" && latestEmail.current.trim() === address) {
      setFieldErrors((prev) => ({ ...prev, email: NO_MAIL }));
    }
  }

  /** Yazmaya başlayınca o alanın eski hatası kalkar. */
  function clearError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  /** Hatayı alanın altında gösterir ve o kutuya götürür (telefonda ekran dışında kalabiliyor). */
  function showErrors(errors: Record<string, string>) {
    setFieldErrors(errors);
    const first = FIELD_ORDER.find((field) => errors[field]);
    if (first) formRef.current?.querySelector<HTMLInputElement>(`input[name="${first}"]`)?.focus();
  }

  function changeEmail(value: string) {
    setEmail(value);
    setEmailSuggestion(null);
    clearError("email");
  }

  useEffect(() => {
    if (!loading && isAuthenticated) {
      void redirectAfterAuth();
    }
  }, [loading, isAuthenticated, redirectAfterAuth]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAlreadyRegistered(false);
    setFieldErrors({});

    const parsed = signupFormSchema.safeParse({
      email,
      password,
      confirmPassword,
      fullName,
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]?.toString() ?? "form";
        if (!map[key]) map[key] = issue.message;
      }
      showErrors(map);
      return;
    }

    setBusy(true);
    try {
      if ((await mailStatus(parsed.data.email)) === "no-mail") {
        showErrors({ email: NO_MAIL });
        return;
      }
      await signUp(parsed.data.email, parsed.data.password, parsed.data.fullName);
      await redirectAfterAuth();
    } catch (err) {
      setAlreadyRegistered(err instanceof AuthError && err.status === 409);
      setError(err instanceof AuthError ? err.message : "Kayıt tamamlanamadı. Lütfen tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      tag="Kaptan"
      title="Ahoy kaptanı ol"
      subtitle="Ücretsiz hesabını oluştur, tekneni birkaç adımda yayına al."
      imageTitle="Tekneni denize açılmak isteyenlerle buluştur."
      imageText="İlanını oluştur, takvimini yönet ve her onaylı rezervasyonda kazancını takip et."
      highlights={["Ücretsiz kayıt", "Adım adım ilan sihirbazı", "Kazanç takibi"]}
      mascotMessage="Ahoy kaptan! İlk ilanını birlikte hazırlayalım."
      footer={<>© {new Date().getFullYear()} Ahoy Boat</>}
    >
    <AuthTabs active="signup" />
    <GoogleEntry disabled={busy} onError={setError} />
    <form ref={formRef} onSubmit={handleSubmit} className="cp-form" noValidate>
      {error && !alreadyRegistered ? <Alert variant="danger">{error}</Alert> : null}
      {alreadyRegistered ? (
        <Alert variant="warning">
          Bu e-postayla zaten bir hesap var.{" "}
          <Link href="/giris" className="cp-link">
            Giriş yap
          </Link>{" "}
          ya da{" "}
          <Link href="/sifremi-unuttum" className="cp-link">
            yeni şifre iste
          </Link>
          .
        </Alert>
      ) : null}
      <Field label="Ad Soyad" error={fieldErrors.fullName}>
        <Input
          name="fullName"
          autoComplete="name"
          error={!!fieldErrors.fullName}
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            clearError("fullName");
          }}
          placeholder="Kaptan Ahmet"
        />
      </Field>
      <Field
        label="E-posta"
        error={fieldErrors.email}
        hint={
          emailSuggestion ? (
            <>
              Bunu mu demek istedin:{" "}
              <button
                type="button"
                className="cp-link"
                onClick={() => {
                  changeEmail(emailSuggestion);
                  void checkEmail(emailSuggestion);
                }}
              >
                {emailSuggestion}
              </button>
              ?
            </>
          ) : undefined
        }
      >
        <Input
          error={!!fieldErrors.email}
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => changeEmail(e.target.value)}
          onBlur={(e) => void checkEmail(e.target.value)}
          placeholder="kaptan@example.com"
        />
      </Field>
      <Field label="Şifre" error={fieldErrors.password}>
        <PasswordInput
          name="password"
          aria-label="Şifre"
          error={!!fieldErrors.password}
          autoComplete="new-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearError("password");
          }}
          placeholder="Bir şifre belirle"
        />
        <PasswordRules value={password} />
      </Field>
      <Field label="Şifre Tekrar" error={fieldErrors.confirmPassword}>
        <PasswordInput
          name="confirmPassword"
          aria-label="Şifre tekrar"
          error={!!fieldErrors.confirmPassword}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            clearError("confirmPassword");
          }}
          placeholder="Şifreni tekrar gir"
        />
      </Field>
      <Button type="submit" size="lg" block loading={busy}>
        Kayıt ol
      </Button>
    </form>
      <p className="cp-auth-switch">
        Zaten hesabın var mı?{" "}
        <Link href="/giris" className="cp-link">
          Giriş yap
        </Link>
      </p>
    </AuthLayout>
  );
}

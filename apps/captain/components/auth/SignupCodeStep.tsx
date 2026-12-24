"use client";

import { captainSignupVerifySchema, type SignupCodeDTO, type SignupInput } from "@ahoy/shared";
import { useEffect, useState } from "react";
import { AuthError, startSignup } from "../../lib/auth/client";
import { useAuth } from "../auth-provider";
import { Button } from "../ds";
import { Alert, Field, Input } from "../ui";

/** Yeni kod bu kadar saniyede bir istenebilir (sunucunun kendi sınırı ayrıca vardır). */
const RESEND_WAIT = 60;

/** Kaydın ikinci adımı: e-postaya gelen 6 haneli kod. Doğru kod hesabı açar. */
export function SignupCodeStep({ input, first, onBack }: { input: SignupInput; first: SignupCodeDTO; onBack: () => void }) {
  const { verifySignUp, redirectAfterAuth } = useAuth();
  const [ticket, setTicket] = useState(first.ticket);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);
  const [wait, setWait] = useState(RESEND_WAIT);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const messageOf = (err: unknown) => (err instanceof AuthError ? err.message : "Bir sorun oluştu. Lütfen tekrar dene.");

  /** 6. rakam yazılınca kendiliğinden, düğmeyle de çağrılır. */
  async function verify(value: string) {
    if (busy !== null) return;
    setNotice(null);
    const parsed = captainSignupVerifySchema.safeParse({ ticket, code: value, password: input.password, fullName: input.fullName });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Kodu kontrol et");
    setError(null);
    setBusy("verify");
    try {
      await verifySignUp(input.email, parsed.data);
      await redirectAfterAuth();
    } catch (err) {
      setError(messageOf(err));
      setCode("");
      if (err instanceof AuthError && (err.code === "SIGNUP_CODE_LOCKED" || err.code === "SIGNUP_CODE_EXPIRED")) setWait(0);
    } finally {
      setBusy(null);
    }
  }

  async function resend() {
    setError(null);
    setNotice(null);
    setBusy("resend");
    try {
      setTicket((await startSignup(input)).ticket);
      setCode("");
      setNotice("Yeni kod gönderildi. Önceki e-postadaki kod artık geçmez.");
      setWait(RESEND_WAIT);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void verify(code);
      }}
      className="cp-form"
      noValidate
    >
      <p className="cp-code-lede">
        <b>{input.email}</b> adresine 6 haneli bir kod gönderdik. Kod {first.validMinutes} dakika geçerli.
      </p>
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}
      <Field label="Doğrulama kodu">
        <Input
          name="code"
          className="cp-code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          readOnly={busy !== null}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, "").slice(0, 6);
            if (next === code) return;
            setCode(next);
            if (next.length === 6) void verify(next);
          }}
          placeholder="000000"
        />
      </Field>
      <Button type="submit" size="lg" block loading={busy === "verify"} disabled={busy !== null || code.length !== 6}>
        Doğrula ve hesabını aç
      </Button>
      <p className="cp-code-help">
        Kod gelmediyse istenmeyen e-posta klasörüne bak. Bu adresle zaten hesabın varsa sana kod yerine giriş bağlantısı gönderdik.
      </p>
      <div className="cp-code-actions">
        <button type="button" className="cp-link" onClick={() => void resend()} disabled={wait > 0 || busy !== null}>
          {wait > 0 ? `Yeni kod gönder (${wait} sn)` : "Yeni kod gönder"}
        </button>
        <button type="button" className="cp-link" onClick={onBack} disabled={busy !== null}>
          Bilgilerimi değiştir
        </button>
      </div>
    </form>
  );
}

"use client";

import { calendarEmailSchema, type CalendarSettingsDTO } from "@ahoy/shared";
import { useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { Button, Section } from "../ds";
import { Alert, Field, Input } from "../ui";

const messageOf = (err: unknown) => (err instanceof ApiError ? err.message : "Bir sorun oluştu. Lütfen tekrar dene.");

/**
 * Onaylanan rezervasyonların Google Takvim daveti: aç/kapa ve davetin gideceği adres.
 * Her değişiklik hemen kaydedilir; başka bir adres, oraya giden kod girilince geçerli olur.
 */
export function CalendarInvites({ accountEmail }: { accountEmail: string }) {
  const [settings, setSettings] = useState<CalendarSettingsDTO | null>(null);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState<{ email: string; ticket: string; validMinutes: number } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"switch" | "email" | "code" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.getCalendarSettings().then(
      (s) => {
        if (!active) return;
        setSettings(s);
        setEmail(s.email ?? "");
      },
      () => undefined
    );
    return () => {
      active = false;
    };
  }, []);

  // Sunucuda Google hesabı bağlı değilse takvimden hiç söz edilmez.
  if (!settings?.available) return null;

  async function run(what: "switch" | "email" | "code", work: () => Promise<void>) {
    setError(null);
    setNotice(null);
    setBusy(what);
    try {
      await work();
    } catch (err) {
      setError(messageOf(err));
      if (what === "code") setCode("");
    } finally {
      setBusy(null);
    }
  }

  const typed = email.trim().toLowerCase();
  const wantsAccount = typed === "" || typed === accountEmail.toLowerCase();
  const changed = wantsAccount ? settings.email !== null : typed !== settings.email;

  const toggle = () => run("switch", async () => setSettings(await api.setCalendarEnabled(!settings.enabled)));

  function saveEmail(e: React.FormEvent) {
    e.preventDefault();
    if (wantsAccount) {
      void run("email", async () => {
        setSettings(await api.clearCalendarEmail());
        setEmail("");
        setNotice("Davetler hesap e-postana gelecek.");
      });
      return;
    }
    const parsed = calendarEmailSchema.safeParse({ email: typed });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "E-posta adresini kontrol et");
      return;
    }
    void run("email", async () => {
      const sent = await api.startCalendarEmail(typed);
      setPending({ email: typed, ...sent });
      setCode("");
    });
  }

  /** 6. rakam yazılınca kendiliğinden, düğmeyle de çağrılır. */
  function verify(value: string) {
    if (!pending || busy !== null) return;
    void run("code", async () => {
      const next = await api.verifyCalendarEmail(pending.ticket, value);
      setSettings(next);
      setEmail(next.email ?? "");
      setPending(null);
      setNotice("Takvim e-postan kaydedildi.");
    });
  }

  return (
    <Section
      title="Takvim daveti gönder"
      className="cp-form-extra"
      action={
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label="Takvim daveti gönder"
          disabled={busy !== null}
          onClick={() => void toggle()}
          className={settings.enabled ? "cp-disc-switch is-on" : "cp-disc-switch"}
        />
      }
    >
      <div className="cp-form">
        <p className="cp-code-lede">
          {settings.enabled
            ? "Onayladığın her rezervasyon Google Takvim daveti olarak gelir; ödeme alınınca ve iptalde kendiliğinden güncellenir."
            : "Kapalı. Yeni onayladığın rezervasyonlar için davet gönderilmez; daha önce gelenler güncellenmeye devam eder."}
        </p>
        {error ? <Alert variant="danger">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}

        {settings.enabled && !pending ? (
          <form onSubmit={saveEmail} className="cp-form" noValidate>
            <Field label="Takvim e-postası (isteğe bağlı)" hint="Boş bırakırsan davetler hesap e-postana gelir. Farklı bir adres yazarsan önce kodla doğrularız.">
              <Input
                name="calendarEmail"
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                placeholder={accountEmail}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            {changed ? (
              <div>
                <Button type="submit" variant="secondary" loading={busy === "email"} disabled={busy !== null}>
                  {wantsAccount ? "Hesap e-postamı kullan" : "Kod gönder"}
                </Button>
              </div>
            ) : null}
          </form>
        ) : null}

        {settings.enabled && pending ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verify(code);
            }}
            className="cp-form"
            noValidate
          >
            <p className="cp-code-lede">
              <b>{pending.email}</b> adresine 6 haneli bir kod gönderdik. Kod {pending.validMinutes} dakika geçerli.
            </p>
            <Field label="Doğrulama kodu">
              <Input
                name="calendarCode"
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
                  if (next.length === 6) verify(next);
                }}
                placeholder="000000"
              />
            </Field>
            <div className="cp-code-actions">
              <Button type="submit" loading={busy === "code"} disabled={busy !== null || code.length !== 6}>
                Doğrula
              </Button>
              <button
                type="button"
                className="cp-link"
                disabled={busy !== null}
                onClick={() => {
                  setPending(null);
                  setError(null);
                }}
              >
                Adresi değiştir
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </Section>
  );
}

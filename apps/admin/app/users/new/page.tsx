"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Button, Field, Input, Select } from "@ahoy/ui";
import { api, ApiError, CAPTAIN_MANAGER_ROLES, type CaptainInput } from "../../../lib/api";

const EMPTY: Required<CaptainInput> = {
  fullName: "",
  email: "",
  phone: "",
  companyName: "",
  address: "",
  language: "tr",
};

const STEPS = [
  { title: "Hesabı aç", text: "Kaptanın adı ve giriş e-postası yeterli. Şifreyi kaptan kendisi belirler." },
  { title: "Teknesini ekle", text: "Kaptan panelindeki sihirbazın aynısıyla, kaptan adına ilan oluştur." },
  {
    title: "Giriş e-postasını gönder",
    text: "Kaptan, e-postadaki bağlantıyla şifresini belirler ve paneline girer. Bağlantı 7 gün geçerlidir.",
  },
];

/** Opens a captain account on the captain's behalf (no password; see the invitation e-mail). */
export default function NewCaptainPage() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    api
      .me()
      .then(({ admin }) => setAllowed(CAPTAIN_MANAGER_ROLES.includes(admin.role)))
      .catch(() => setAllowed(false));
  }, []);

  function set<K extends keyof CaptainInput>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setExistingId(null);
    const local: Record<string, string> = {};
    if (form.fullName.trim().length < 2) local.fullName = "Ad soyad en az 2 karakter olmalı";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) local.email = "Geçerli bir e-posta gir";
    if (Object.keys(local).length > 0) {
      setFieldErrors(local);
      return;
    }
    setBusy(true);
    try {
      const { profile } = await api.createCaptain(form);
      router.push(`/users/${profile.id}?yeni=1`);
    } catch (err) {
      if (err instanceof ApiError) {
        const fields: Record<string, string> = {};
        for (const f of err.fields ?? []) fields[f.field] = f.message;
        setFieldErrors(fields);
        const details = err.details as { existingId?: string } | undefined;
        if (err.status === 409 && details?.existingId) setExistingId(details.existingId);
        setError(Object.keys(fields).length > 0 ? "Formdaki işaretli alanları düzelt." : err.message);
      } else {
        setError("Hesap oluşturulamadı.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="max-w-[980px]">
      <Link href="/users" className="mb-2 inline-block text-sm text-gray-400 hover:text-gray-600">
        ← Kaptanlar
      </Link>
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Yeni kaptan hesabı</h1>
      <p className="mt-1 max-w-[620px] text-sm text-gray-500">
        Kaptan için hesap aç, teknesini onun adına ekle, hazır olduğunda giriş e-postasını gönder.
      </p>

      {allowed === false ? (
        <div className="mt-6 max-w-[620px]">
          <Alert variant="warning">Kaptan hesabı açmak için Admin yetkisi gerekiyor.</Alert>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <form
            onSubmit={submit}
            noValidate
            className="space-y-4 rounded-card border border-gray-200/70 bg-white p-5 shadow-card sm:p-6"
          >
            {error ? (
              <Alert>
                {error}
                {existingId ? (
                  <>
                    {" "}
                    <Link href={`/users/${existingId}`} className="font-semibold underline">
                      Kaptanın sayfasını aç
                    </Link>
                  </>
                ) : null}
              </Alert>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ad soyad" required error={fieldErrors.fullName || undefined}>
                <Input
                  value={form.fullName}
                  onChange={(e) => set("fullName", e.target.value)}
                  placeholder="Kemal Reis"
                  autoComplete="off"
                  error={!!fieldErrors.fullName}
                  autoFocus
                />
              </Field>
              <Field
                label="E-posta"
                required
                hint="Kaptan bu adresle giriş yapar; giriş e-postası buraya gider."
                error={fieldErrors.email || undefined}
              >
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="kaptan@ornek.com"
                  autoComplete="off"
                  error={!!fieldErrors.email}
                />
              </Field>
              <Field label="Telefon" error={fieldErrors.phone || undefined}>
                <Input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  placeholder="0532 000 00 00"
                  error={!!fieldErrors.phone}
                />
              </Field>
              <Field label="Firma adı" error={fieldErrors.companyName || undefined}>
                <Input
                  value={form.companyName}
                  onChange={(e) => set("companyName", e.target.value)}
                  placeholder="İsteğe bağlı"
                  error={!!fieldErrors.companyName}
                />
              </Field>
              <Field label="Adres / liman" error={fieldErrors.address || undefined}>
                <Input
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  placeholder="Örn. Bodrum Marina"
                  error={!!fieldErrors.address}
                />
              </Field>
              <Field label="Dil" hint="Kaptan profilindeki dil tercihi.">
                <Select value={form.language} onChange={(e) => set("language", e.target.value)}>
                  <option value="tr">Türkçe</option>
                  <option value="en">English</option>
                </Select>
              </Field>
            </div>
            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[12.5px] text-gray-500">
                Hesap açılınca kaptana henüz e-posta gitmez; giriş e-postasını kaptan sayfasından sen gönderirsin.
              </p>
              <Button type="submit" size="lg" loading={busy} disabled={allowed === null} className="shrink-0 whitespace-nowrap">
                Hesabı oluştur
              </Button>
            </div>
          </form>

          <ol className="space-y-4 self-start rounded-card border border-gray-200/70 bg-cream-100/60 p-5">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[12px] font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <p className="text-[14px] font-bold text-ink">{step.title}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-gray-500">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

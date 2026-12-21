"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@ahoy/ui";
import { Protected, TopBar } from "../../../components/protected";
import { useAuth } from "../../../components/auth-provider";
import { Alert, Field, Input, Select, Spinner } from "../../../components/ui";
import { api, ApiError, uploadToStorage } from "../../../lib/api";
import { useProfile } from "../../../lib/hooks";
import { LoadingScreen } from "../../../components/loading-screen";

type FieldKey = "fullName" | "phone" | "companyName" | "avatarUrl" | "address";

/** Kutuların sırası; ilk hatalı alana bu sırayla gidilir. */
const FIELD_ORDER: FieldKey[] = ["fullName", "phone", "companyName", "avatarUrl", "address"];

const LANGUAGES = [
  { value: "tr", label: "Türkçe" },
  { value: "en", label: "English" },
];

function ProfileSetupForm() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: profile, loading, error, reload } = useProfile();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [address, setAddress] = useState("");
  const [language, setLanguage] = useState("tr");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});

  const clear = (key: FieldKey) =>
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  /** Eksikler sunucuya gitmeden, alanın altında söylenir (sınırlar profileSetupSchema ile aynı). */
  function findErrors(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};
    if (fullName.trim().length < 2) errors.fullName = "Adını ve soyadını yaz.";
    if (phone.trim().length < 6) errors.phone = "Telefon numaranı yaz (en az 6 hane).";
    if (companyName.trim().length < 2) errors.companyName = "Şirket ya da işletme adını yaz.";
    if (!avatarUrl.trim()) errors.avatarUrl = "Bir profil fotoğrafı ya da logo yükle.";
    if (address.trim().length < 3) errors.address = "Adresini ya da bulunduğun yeri yaz.";
    return errors;
  }

  function showErrors(errors: Partial<Record<FieldKey, string>>) {
    setFieldErrors(errors);
    const first = FIELD_ORDER.find((key) => errors[key]);
    if (first) {
      requestAnimationFrame(() => {
        const box = document.querySelector<HTMLElement>(`[data-field="${first}"]`);
        box?.scrollIntoView({ behavior: "smooth", block: "center" });
        box?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
      });
    }
  }

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName ?? "");
    setPhone(profile.phone ?? "");
    setCompanyName(profile.companyName ?? "");
    setAddress(profile.address ?? "");
    setLanguage(profile.language ?? "tr");
    setAvatarUrl(profile.avatarUrl ?? "");
  }, [profile]);

  async function onAvatar(file: File) {
    setUploading(true);
    setSaveError(null);
    try {
      const upload = await api.profileAvatarUploadUrl(file.name);
      await uploadToStorage(upload, file);
      setAvatarUrl(upload.publicUrl);
      clear("avatarUrl");
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Fotoğraf yüklenemedi");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setSaveError(null);
    const errors = findErrors();
    if (Object.keys(errors).length > 0) {
      showErrors(errors);
      return;
    }
    setFieldErrors({});
    setBusy(true);
    try {
      await api.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        companyName: companyName.trim(),
        avatarUrl: avatarUrl.trim(),
        address: address.trim(),
        language,
      });
      await reload();
      router.push("/boats");
    } catch (err) {
      // Sunucunun alan bazlı hataları da kutusunun altında gösterilir.
      const fromApi: Partial<Record<FieldKey, string>> = {};
      if (err instanceof ApiError) {
        for (const entry of err.fields ?? []) {
          if ((FIELD_ORDER as string[]).includes(entry.field)) fromApi[entry.field as FieldKey] = entry.message;
        }
      }
      if (Object.keys(fromApi).length > 0) showErrors(fromApi);
      else setSaveError(err instanceof ApiError ? err.message : "Kaydedilemedi");
    } finally {
      setBusy(false);
    }
  }

  const errorCount = Object.keys(fieldErrors).length;

  if (loading) {
    return (
      <LoadingScreen fullScreen={false} label="Profilin yükleniyor…" />
    );
  }

  return (
    <div className="mx-auto max-w-[640px] px-4 py-10 sm:px-6">
      <div className="mb-8 space-y-1">
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Profil bilgileri</h1>
        <p className="text-body-sm text-gray-500">
          Tekne eklemeye başlamadan önce iletişim bilgilerini tamamla. E-posta adresin giriş
          adresindir; şifreni{" "}
          <Link href="/profile/password" className="font-semibold text-brand-600 hover:underline">
            Şifre değiştir
          </Link>{" "}
          sayfasından değiştirebilirsin.
        </p>
      </div>

      {error || saveError ? (
        <div className="mb-4">
          <Alert>{error ?? saveError}</Alert>
        </div>
      ) : null}
      {errorCount > 0 ? (
        <div className="mb-4" role="alert">
          <Alert variant="warning">
            {errorCount === 1 ? "1 alan eksik." : `${errorCount} alan eksik.`} Aşağıda işaretli yerleri doldurup tekrar kaydet.
          </Alert>
        </div>
      ) : null}

      <div className="space-y-6">
        <Field label="E-posta">
          <Input value={user?.email ?? profile?.email ?? ""} disabled />
        </Field>

        <div data-field="fullName">
          <Field label="Ad Soyad *" error={fieldErrors.fullName}>
            <Input
              value={fullName}
              error={!!fieldErrors.fullName}
              maxLength={120}
              autoComplete="name"
              onChange={(e) => {
                setFullName(e.target.value);
                clear("fullName");
              }}
            />
          </Field>
        </div>

        <div data-field="phone">
          <Field label="Telefon *" error={fieldErrors.phone}>
            <Input
              type="tel"
              value={phone}
              error={!!fieldErrors.phone}
              maxLength={40}
              autoComplete="tel"
              placeholder="05xx xxx xx xx"
              onChange={(e) => {
                setPhone(e.target.value);
                clear("phone");
              }}
            />
          </Field>
        </div>

        <div data-field="companyName">
          <Field label="Şirket / işletme adı *" error={fieldErrors.companyName}>
            <Input
              value={companyName}
              error={!!fieldErrors.companyName}
              maxLength={160}
              autoComplete="organization"
              onChange={(e) => {
                setCompanyName(e.target.value);
                clear("companyName");
              }}
            />
          </Field>
        </div>

        <div data-field="avatarUrl">
        <Field label="Profil fotoğrafı / logo *" error={fieldErrors.avatarUrl}>
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt="Profil"
                className="h-16 w-16 rounded-full border border-gray-200 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-xs text-gray-400">
                Logo
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onAvatar(f);
                e.target.value = "";
              }}
              className="text-sm"
            />
            {uploading ? <Spinner /> : null}
          </div>
        </Field>
        </div>

        <div data-field="address">
          <Field label="Adres / konum *" error={fieldErrors.address}>
            <Input
              value={address}
              error={!!fieldErrors.address}
              maxLength={300}
              onChange={(e) => {
                setAddress(e.target.value);
                clear("address");
              }}
            />
          </Field>
        </div>

        <Field label="Dil *">
          <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="mt-8 flex justify-end">
        <Button size="lg" loading={busy} onClick={save}>
          Kaydet ve devam et
        </Button>
      </div>
    </div>
  );
}

export default function ProfileSetupPage() {
  return (
    <Protected>
      <div className="min-h-screen bg-white">
        <TopBar />
        <ProfileSetupForm />
      </div>
    </Protected>
  );
}

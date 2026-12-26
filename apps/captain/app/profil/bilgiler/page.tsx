"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Icon, PageHeader } from "../../../components/ds";
import { AddressField } from "@ahoy/ui/panel/address-field";
import { PhoneField, checkPhone, phoneFromStored, useCountryNames, type PhoneValue } from "../../../components/forms/PhoneField";
import { ProfileTabs } from "../../../components/profile/ProfileTabs";
import { CalendarInvites } from "../../../components/profile/CalendarInvites";
import { AppShell } from "../../../components/layout/AppShell";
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
  const [phone, setPhone] = useState<PhoneValue>(() => phoneFromStored(""));
  const countryName = useCountryNames();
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
    const phoneCheck = checkPhone(phone, countryName);
    if (!phoneCheck.ok) errors.phone = phoneCheck.error;
    if (companyName.trim().length < 2) errors.companyName = "Şirket ya da işletme adını yaz.";
    if (!avatarUrl.trim()) errors.avatarUrl = "Kaptan fotoğrafını yükle.";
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
    setPhone(phoneFromStored(profile.phone));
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
    const phoneCheck = checkPhone(phone, countryName);
    try {
      await api.updateProfile({
        fullName: fullName.trim(),
        // Uluslararası biçim, ör. "+90 532 123 45 67" (findErrors geçerliliği denetledi).
        phone: phoneCheck.ok ? phoneCheck.value : phone.national.trim(),
        companyName: companyName.trim(),
        avatarUrl: avatarUrl.trim(),
        address: address.trim(),
        language,
      });
      await reload();
      router.push("/teknelerim");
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
    <div className="cp-form-page">
      <ProfileTabs active="account" />
      <PageHeader
        title="Profil bilgileri"
        lead={
          <>
            Tekne eklemeye başlamadan önce iletişim bilgilerini tamamla. E-posta adresin giriş
            adresindir; şifreni{" "}
            <Link href="/profil/sifre" className="cp-link">
              Şifre değiştir
            </Link>{" "}
            sayfasından değiştirebilirsin.
          </>
        }
      />

      {error || saveError ? (
        <div className="cp-section-gap">
          <Alert>{error ?? saveError}</Alert>
        </div>
      ) : null}
      {errorCount > 0 ? (
        <div className="cp-section-gap" role="alert">
          <Alert variant="warning">
            {errorCount === 1 ? "1 alan eksik." : `${errorCount} alan eksik.`} Aşağıda işaretli yerleri doldurup tekrar kaydet.
          </Alert>
        </div>
      ) : null}

      <div className="cp-form">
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
            <PhoneField
              value={phone}
              error={!!fieldErrors.phone}
              onChange={(next) => {
                setPhone(next);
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
          <Field label="Kaptan fotoğrafı *" error={fieldErrors.avatarUrl}>
            <div className="cp-upload">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="Kaptan fotoğrafı" className="cp-upload-preview" />
              ) : (
                <span className="cp-upload-preview cp-upload-empty cp-label-micro">Foto</span>
              )}
              <label className="cp-btn cp-btn--secondary cp-btn--sm" aria-disabled={uploading || undefined}>
                <Icon name="upload" />
                Fotoğraf yükle
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void onAvatar(f);
                    e.target.value = "";
                  }}
                />
              </label>
              {uploading ? <Spinner /> : null}
            </div>
          </Field>
        </div>

        <div data-field="address">
          <Field label="Adres / konum *" error={fieldErrors.address}>
            <AddressField
              apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
              loadPlaces={api.getPublicDestinations}
              value={address}
              error={!!fieldErrors.address}
              maxLength={300}
              onChange={(text) => {
                setAddress(text);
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

      <div className="cp-form-actions">
        <Button size="lg" loading={busy} onClick={save}>
          Kaydet ve devam et
        </Button>
      </div>

      <CalendarInvites accountEmail={user?.email ?? profile?.email ?? ""} />
    </div>
  );
}

export default function ProfileSetupPage() {
  return (
    <AppShell active="profile">
      <ProfileSetupForm />
    </AppShell>
  );
}

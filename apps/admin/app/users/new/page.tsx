"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { limitPhoneText, type BoatMarket } from "@ahoy/shared";
import { Alert, Button, Field, Icon, Input, Select } from "@ahoy/ui/panel";
import type { PickedPlace } from "@ahoy/ui";
import { AddressField } from "@ahoy/ui/panel/address-field";
import { marketOf, RegionChoice } from "../../../components/AddBoatDialog";
import { api, ApiError, type CaptainInput } from "../../../lib/api";
import { captainManagerNotice, useCaptainManager } from "../../../lib/admin-role";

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
  // Which button is working: "boat" = create and open the listing wizard, "account" = create only.
  const [busy, setBusy] = useState<"boat" | "account" | null>(null);
  const [market, setMarket] = useState<BoatMarket | null>(null);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const { role, canManage } = useCaptainManager();

  function set<K extends keyof CaptainInput>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  }

  async function create(thenAddBoat: boolean) {
    setError(null);
    setExistingId(null);
    const local: Record<string, string> = {};
    if (form.fullName.trim().length < 2) local.fullName = "Ad soyad en az 2 karakter olmalı";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) local.email = "Geçerli bir e-posta gir";
    if (Object.keys(local).length > 0) {
      setFieldErrors(local);
      return;
    }
    if (thenAddBoat && !market) {
      setError("Teknenin bölgesini seç ya da yalnızca hesabı aç.");
      return;
    }
    setBusy(thenAddBoat ? "boat" : "account");
    try {
      const { profile } = await api.createCaptain(form);
      if (thenAddBoat && market) {
        try {
          const boat = await api.createBoatForCaptain(profile.id, market, place);
          router.push(`/boat-wizard/${boat.id}`);
          return;
        } catch {
          // The account exists; its page has "+ Tekne ekle" for another try.
        }
      }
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
      setBusy(null);
    }
  }

  return (
    <div className="max-w-[980px]">
      <Link href="/users" className="cp-link mb-3">
        <Icon name="arrow-left" className="cp-icon--sm" />
        Kaptanlar
      </Link>
      <h1 className="cp-title">Yeni kaptan hesabı</h1>
      <p className="mt-1 max-w-[620px] text-sm text-gray-500">
        Kaptan için hesap aç, teknesini onun adına ekle, hazır olduğunda giriş e-postasını gönder.
      </p>

      {canManage === false ? (
        <div className="mt-6 max-w-[620px]">
          <Alert variant="warning">{captainManagerNotice(role)}</Alert>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void create(true);
            }}
            noValidate
            className="space-y-4 rounded-card border border-gray-200/70 bg-white p-5 sm:p-6"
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
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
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
                  onChange={(e) => set("phone", limitPhoneText(e.target.value))}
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
              <Field label="Konum / marina" error={fieldErrors.address || undefined}>
                <AddressField
                  apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
                  loadPlaces={api.getPublicDestinations}
                  value={form.address}
                  onChange={(text) => set("address", text)}
                  onPick={(picked) => {
                    setPlace(picked);
                    if (picked) setMarket(marketOf(`${picked.address} ${picked.region ?? ""}`));
                  }}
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
            <div>
              <p className="cp-label">Teknesi hangi bölgede?</p>
              <RegionChoice value={market} onChange={setMarket} />
            </div>
            <div className="space-y-3 border-t border-gray-100 pt-4">
              <p className="text-[12.5px] text-gray-500">
                Hesap açılınca kaptana henüz e-posta gitmez; giriş e-postasını kaptan sayfasından sen gönderirsin.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  loading={busy === "account"}
                  disabled={busy !== null || canManage !== true}
                  onClick={() => void create(false)}
                  className="whitespace-nowrap"
                >
                  Sadece hesabı aç
                </Button>
                <Button
                  type="submit"
                  size="lg"
                  loading={busy === "boat"}
                  disabled={busy !== null || canManage !== true}
                  className="whitespace-nowrap"
                >
                  Oluştur ve tekne ekle
                </Button>
              </div>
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

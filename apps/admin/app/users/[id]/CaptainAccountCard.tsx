"use client";

import { useState } from "react";
import { Alert, Button, Field, Input, Textarea } from "@ahoy/ui";
import { api, ApiError, type CaptainAccount } from "../../../lib/api";

const dateTime = (value: string) =>
  new Date(value).toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const date = (value: string) => new Date(value).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

interface ProfileSummary {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  address: string | null;
  isVerified: boolean;
}

/**
 * "Kaptan hesabı ve giriş": whether the captain has set a password yet, the
 * last invitation e-mail, and the actions to send it or fix contact details.
 */
export function CaptainAccountCard({
  captainId,
  profile,
  account,
  boatCount,
  onChanged,
}: {
  captainId: string;
  profile: ProfileSummary;
  account: CaptainAccount;
  boatCount: number;
  onChanged: () => Promise<void>;
}) {
  const [panel, setPanel] = useState<"invite" | "edit" | null>(null);

  let status: { label: string; className: string; text: string };
  if (account.suspended) {
    status = {
      label: "Askıda",
      className: "bg-red-100 text-red-700",
      text: "Hesap askıda. Davet göndermeden önce askıyı kaldır.",
    };
  } else if (account.activated) {
    status = {
      label: "Hesap etkin",
      className: "bg-green-100 text-green-700",
      text: "Kaptan şifresini belirledi; kaptan panelinden e-postası ve şifresiyle giriş yapabiliyor.",
    };
  } else {
    status = {
      label: "Şifre bekleniyor",
      className: "bg-amber-100 text-amber-800",
      text: "Kaptan henüz şifresini belirlemedi. Giriş e-postasındaki bağlantıyla şifresini belirleyip paneline girer.",
    };
  }

  return (
    <div className="rounded-card border border-gray-200/70 bg-white p-5 shadow-card">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Kaptan hesabı ve giriş</h2>
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${status.className}`}>
              {status.label}
            </span>
          </div>
          <p className="mt-2 max-w-[560px] text-sm text-gray-600">{status.text}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-[auto_1fr]">
            <dt className="text-gray-400">Son giriş e-postası</dt>
            <dd className="text-gray-700">
              {account.lastInvite ? (
                <>
                  {dateTime(account.lastInvite.sentAt)} · {account.lastInvite.by}
                  {account.lastInvite.emailSent ? (
                    account.lastInvite.expiresAt && !account.activated ? (
                      <span className="text-gray-400">
                        {" "}
                        · bağlantı {date(account.lastInvite.expiresAt)} tarihine kadar geçerli
                      </span>
                    ) : null
                  ) : (
                    <span className="font-medium text-orange-600"> · gönderilemedi</span>
                  )}
                </>
              ) : (
                <span className="text-gray-400">Henüz gönderilmedi</span>
              )}
            </dd>
            <dt className="text-gray-400">Son oturum</dt>
            <dd className="text-gray-700">
              {account.lastSessionAt ? dateTime(account.lastSessionAt) : <span className="text-gray-400">Henüz giriş yapmadı</span>}
            </dd>
          </dl>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {account.canInvite ? (
            <button
              type="button"
              onClick={() => setPanel(panel === "invite" ? null : "invite")}
              className="rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
            >
              {account.lastInvite ? "Giriş e-postasını tekrar gönder" : "Giriş e-postası gönder"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setPanel(panel === "edit" ? null : "edit")}
            className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-50"
          >
            Bilgileri düzenle
          </button>
        </div>
      </div>

      {panel === "invite" ? (
        <InvitePanel
          captainId={captainId}
          email={profile.email}
          name={profile.fullName}
          boatCount={boatCount}
          onClose={() => setPanel(null)}
          onSent={onChanged}
        />
      ) : null}
      {panel === "edit" ? (
        <EditPanel
          captainId={captainId}
          profile={profile}
          emailLocked={account.activated}
          onClose={() => setPanel(null)}
          onSaved={async () => {
            await onChanged();
            setPanel(null);
          }}
        />
      ) : null}
    </div>
  );
}

function InvitePanel({
  captainId,
  email,
  name,
  boatCount,
  onClose,
  onSent,
}: {
  captainId: string;
  email: string | null;
  name: string | null;
  boatCount: number;
  onClose: () => void;
  onSent: () => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function send() {
    setBusy(true);
    setResult(null);
    try {
      const res = await api.inviteCaptain(captainId, note);
      setResult(
        res.emailSent
          ? { ok: true, text: `E-posta ${email ?? "kaptana"} adresine gönderildi. Bağlantı ${date(res.expiresAt)} tarihine kadar geçerli.` }
          : {
              ok: false,
              text: "E-posta gönderilemedi: e-posta servisi ayarlı değil ya da gönderimi reddetti. API kayıtlarında \"mail:\" satırlarına bak.",
            }
      );
      if (res.emailSent) setNote("");
      await onSent();
    } catch (err) {
      setResult({ ok: false, text: err instanceof ApiError ? err.message : "Gönderilemedi" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 grid gap-5 border-t border-gray-100 pt-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-3">
        <Field
          label="Kaptana not (isteğe bağlı)"
          hint="E-postada 'Ahoy ekibinden not' olarak görünür. Örn. ilanında neleri hazırladığınız."
        >
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} />
        </Field>
        {boatCount === 0 ? (
          <Alert variant="warning">
            Kaptanın henüz ilanı yok. İstersen önce teknesini ekle; e-postada ilanları ve durumları da listelenir.
          </Alert>
        ) : null}
        {result ? <Alert variant={result.ok ? "success" : "danger"}>{result.text}</Alert> : null}
        <div className="flex gap-2">
          <Button onClick={() => void send()} loading={busy}>
            Gönder
          </Button>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Kapat
          </Button>
        </div>
      </div>
      <div className="self-start rounded-xl bg-cream-100/70 p-4 text-[13px] leading-relaxed text-gray-600">
        <p className="font-semibold text-ink">E-postada neler var</p>
        <p className="mt-1 text-gray-500">
          Konu: &quot;Kaptan hesabın hazır – Ahoy&quot; · Alıcı: {name ? `${name}, ` : ""}
          {email ?? "—"}
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>Kaydının başarıyla oluşturulduğu</li>
          <li>&quot;Şifreni belirle ve giriş yap&quot; düğmesi (7 gün geçerli, tek kullanımlık)</li>
          <li>Giriş e-postası{boatCount > 0 ? ` ve ${boatCount} ilanın durumu` : ""}</li>
          <li>Panelden ilanlarını, rezervasyonlarını ve şifresini yönetebileceği</li>
        </ul>
        <p className="mt-2 text-gray-500">
          Süresi dolan bağlantı için kaptan giriş sayfasındaki &quot;Şifremi unuttum&quot; ile yenisini isteyebilir.
        </p>
      </div>
    </div>
  );
}

function EditPanel({
  captainId,
  profile,
  emailLocked,
  onClose,
  onSaved,
}: {
  captainId: string;
  profile: ProfileSummary;
  emailLocked: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    fullName: profile.fullName ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    companyName: profile.companyName ?? "",
    address: profile.address ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  };

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const { email, ...rest } = form;
      await api.updateCaptain(captainId, emailLocked ? rest : form.email === profile.email ? rest : { ...rest, email });
      await onSaved();
    } catch (err) {
      if (err instanceof ApiError) {
        const fields: Record<string, string> = {};
        for (const f of err.fields ?? []) fields[f.field] = f.message;
        setFieldErrors(fields);
        setError(Object.keys(fields).length > 0 ? "İşaretli alanları düzelt." : err.message);
      } else {
        setError("Kaydedilemedi");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 space-y-4 border-t border-gray-100 pt-5">
      {error ? <Alert>{error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Ad soyad" required error={fieldErrors.fullName || undefined}>
          <Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} error={!!fieldErrors.fullName} />
        </Field>
        <Field
          label="Giriş e-postası"
          required
          hint={
            emailLocked
              ? "Kaptan hesabını etkinleştirdi; giriş e-postasını artık yalnızca kaptan değiştirebilir."
              : "Düzeltirsen eski adrese giden bağlantılar geçersiz olur; daveti yeniden gönder."
          }
          error={fieldErrors.email || undefined}
        >
          <Input
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            disabled={emailLocked}
            error={!!fieldErrors.email}
          />
        </Field>
        <Field label="Telefon" error={fieldErrors.phone || undefined}>
          <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} error={!!fieldErrors.phone} />
        </Field>
        <Field label="Firma adı" error={fieldErrors.companyName || undefined}>
          <Input value={form.companyName} onChange={(e) => set("companyName", e.target.value)} error={!!fieldErrors.companyName} />
        </Field>
        <Field label="Adres / liman" error={fieldErrors.address || undefined}>
          <Input value={form.address} onChange={(e) => set("address", e.target.value)} error={!!fieldErrors.address} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => void save()} loading={busy}>
          Kaydet
        </Button>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Vazgeç
        </Button>
      </div>
    </div>
  );
}

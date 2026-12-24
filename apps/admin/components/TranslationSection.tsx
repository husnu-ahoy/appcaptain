"use client";

import { useState } from "react";
import { TRANSLATION_LOCALE_LABELS, TRANSLATION_LOCALES, type ListingTranslationView, type TranslationLocale } from "@ahoy/shared";
import { Alert, Button, Section, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError, type TranslatedType } from "../lib/api";
import { dateTr } from "../lib/labels";
import { useLoad } from "../lib/use-list";
import { confirmDialog, notify } from "./dialogs";

/** Why a translation is not complete, in the team's words (lastError in listing_translations). */
function problemText(code: string | null): string | null {
  if (!code) return null;
  if (code === "AI_DISABLED") return "Yapay zekâ anahtarı tanımlı olmadığı için çevrilemedi.";
  if (code === "DAILY_LIMIT") return "Günlük çeviri sınırı doldu; yarın kendiliğinden yeniden denenir.";
  if (code === "REQUEST_FAILED") return "Çeviri servisi yanıt vermedi; kendiliğinden yeniden denenir.";
  if (code.startsWith("CHECK:")) return "Bazı metinlerin çevirisi kontrolden geçmedi (ör. sayılar tutmadı). Boş kalanları kendin yazabilir ya da yeniden deneyebilirsin.";
  return "Çeviri tamamlanamadı.";
}

/** The listing's texts in the other languages: status, correcting by hand, translating again. */
export function TranslationSection({ version, ...props }: { type: TranslatedType; id: string; version: string; canEdit: boolean }) {
  return (
    <>
      {TRANSLATION_LOCALES.map((locale) => (
        <LocaleSection key={`${locale}-${version}`} locale={locale} {...props} />
      ))}
    </>
  );
}

function LocaleSection({ type, id, locale, canEdit }: { type: TranslatedType; id: string; locale: TranslationLocale; canEdit: boolean }) {
  const { data, error, reload } = useLoad(`${type}/${id}/${locale}`, () => api.getTranslation(type, id, locale));
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const label = TRANSLATION_LOCALE_LABELS[locale];
  const title = `${label} metinler`;

  if (!data) return <Section title={title}>{error ? <Alert>{error}</Alert> : <SkeletonRows count={2} />}</Section>;

  const waiting = data.fields.filter((f) => !f.text || (f.outdated && !f.manual)).length;
  const stale = data.fields.filter((f) => f.manual && f.outdated);
  const changes = draft ? data.fields.filter((f) => (draft[f.key] ?? "").trim() !== f.text && (draft[f.key] ?? "").trim() !== "") : [];

  async function run(work: () => Promise<string>, failed: string) {
    setBusy(true);
    try {
      notify(await work(), "success");
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : failed);
    } finally {
      setBusy(false);
    }
  }
  const translate = () =>
    run(async () => {
      const { result } = await api.runTranslation(type, id, locale);
      return result === "ready" ? "Çeviri tamam." : result === "busy" ? "Bu ilan şu anda çevriliyor." : "Çeviri tamamlanamadı; ayrıntı kartta.";
    }, "Çevrilemedi.");
  const save = () =>
    run(async () => {
      await api.saveTranslation(type, id, locale, Object.fromEntries(changes.map((f) => [f.key, (draft?.[f.key] ?? "").trim()])));
      setDraft(null);
      return "Düzeltmeler kaydedildi.";
    }, "Kaydedilemedi.");
  async function handBack(field: ListingTranslationView["fields"][number]) {
    const ok = await confirmDialog({
      title: "Otomatik çeviriye geri dön",
      text: `“${field.label}” için yazdığın metin silinir, alan yeniden otomatik çevrilir.`,
      confirmLabel: "Geri dön",
    });
    if (!ok) return;
    await run(async () => {
      await api.saveTranslation(type, id, locale, { [field.key]: null });
      const { result } = await api.runTranslation(type, id, locale);
      return result === "ready" ? "Alan yeniden çevrildi." : "Düzeltme silindi; çeviri henüz tamamlanmadı.";
    }, "Geri alınamadı.");
  }

  const tag =
    data.status === "NONE" ? (
      <StatusTag>Çevrilmedi</StatusTag>
    ) : waiting === 0 ? (
      <StatusTag tone="success">Hazır</StatusTag>
    ) : data.status === "FAILED" ? (
      <StatusTag tone="danger">Eksik</StatusTag>
    ) : (
      <StatusTag tone="warning">Çevriliyor</StatusTag>
    );

  return (
    <Section
      title={title}
      action={
        canEdit && !busy ? (
          draft ? (
            <Button variant="link" onClick={() => setDraft(null)}>
              Vazgeç
            </Button>
          ) : (
            <Button variant="link" onClick={() => setDraft(Object.fromEntries(data.fields.map((f) => [f.key, f.text])))}>
              Düzelt
            </Button>
          )
        ) : null
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {tag}
        {data.translatedAt ? <span className="cp-hint !mt-0">Son çeviri: {dateTr(data.translatedAt)}</span> : null}
        {canEdit && waiting > 0 && !draft ? (
          <Button size="sm" variant="secondary" loading={busy} onClick={() => void translate()}>
            {data.status === "NONE" ? "Şimdi çevir" : "Yeniden dene"}
          </Button>
        ) : null}
      </div>
      {waiting > 0 && problemText(data.lastError) ? <Alert className="mb-4">{problemText(data.lastError)}</Alert> : null}
      {stale.length > 0 ? (
        <Alert variant="warning" className="mb-4">
          Elle düzelttiğin şu alanların Türkçesi sonradan değişti, kontrol et: {stale.map((f) => f.label).join(", ")}.
        </Alert>
      ) : null}

      {draft ? (
        <div className="space-y-5">
          <p className="cp-hint !mt-0">Değiştirdiğin metin artık otomatik çevrilmez.</p>
          {data.fields.map((f) => {
            const Input = f.long ? "textarea" : "input";
            return (
              <label key={f.key} className="block">
                <span className="cp-label">{f.label}</span>
                {f.source ? <span className="cp-hint mb-2 block whitespace-pre-wrap">{f.source}</span> : null}
                <Input
                  {...(f.long ? { rows: Math.min(12, 2 + Math.ceil((draft[f.key] ?? "").length / 90)) } : {})}
                  lang={locale}
                  maxLength={f.max}
                  value={draft[f.key] ?? ""}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  className="cp-input"
                />
              </label>
            );
          })}
          <Button loading={busy} disabled={changes.length === 0} onClick={() => void save()}>
            Kaydet
          </Button>
        </div>
      ) : data.fields.some((f) => f.text) ? (
        <dl className="space-y-3">
          {data.fields.map((f) => (
            <div key={f.key}>
              <dt className="flex flex-wrap items-center gap-x-3 text-gray-500">
                {f.label}
                {f.manual ? (
                  <>
                    <StatusTag tone="info">Elle düzeltildi</StatusTag>
                    {canEdit ? (
                      <Button variant="link" disabled={busy} onClick={() => void handBack(f)}>
                        Otomatiğe dön
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </dt>
              <dd lang={f.text ? locale : undefined} className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                {f.text || "Henüz çevrilmedi"}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="cp-admin-text">İlan onaylanınca metinler kendiliğinden çevrilir.</p>
      )}
    </Section>
  );
}

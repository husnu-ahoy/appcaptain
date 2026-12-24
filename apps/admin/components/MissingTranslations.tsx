"use client";

import { useState } from "react";
import { TRANSLATION_LOCALE_LABELS, TRANSLATION_LOCALES, type TranslationLocale } from "@ahoy/shared";
import { Button } from "@ahoy/ui/panel";
import { api, ApiError, type TranslatedType } from "../lib/api";
import { useLoad } from "../lib/use-list";
import { confirmDialog, notify } from "./dialogs";

/** Listings published before automatic translation existed: one line with a button, gone when none is left. */
export function MissingTranslations(props: { type: TranslatedType; noun: string }) {
  return (
    <>
      {TRANSLATION_LOCALES.map((locale) => (
        <Missing key={locale} locale={locale} {...props} />
      ))}
    </>
  );
}

function Missing({ type, noun, locale }: { type: TranslatedType; noun: string; locale: TranslationLocale }) {
  const { data, reload } = useLoad(`${type}/${locale}`, () => api.countMissingTranslations(type, locale));
  const [left, setLeft] = useState<number | null>(null);
  const missing = left ?? data?.missing ?? 0;
  if (missing === 0) return null;
  const language = TRANSLATION_LOCALE_LABELS[locale];

  async function start() {
    const ok = await confirmDialog({
      title: `${missing} ${noun} metinleri çevrilsin mi?`,
      text: `Metinler yapay zekâyla ${language}ye çevrilir; Türkçeleri değişmez. Bitene kadar bu sayfayı açık tut.`,
      confirmLabel: "Çevir",
    });
    if (!ok) return;
    let failed = 0;
    let remaining = missing;
    setLeft(remaining);
    try {
      while (remaining > 0) {
        const r = await api.translateMissing(type, locale);
        failed += r.failed;
        if (r.ready + r.failed === 0) break;
        remaining = r.remaining;
        setLeft(remaining);
      }
      notify(failed ? `Bitti. ${failed} tanesi tamamlanamadı; kendiliğinden yeniden denenir.` : "Çeviriler tamam.", failed ? "info" : "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Çeviri yarıda kaldı. Yeniden başlatabilirsin.");
    } finally {
      setLeft(null);
      reload();
    }
  }

  return (
    <p className="cp-admin-text mb-5 flex flex-wrap items-center gap-3">
      {left === null ? `Yayındaki ${missing} ${noun} ${language} metni yok.` : `Çevriliyor, ${left} tane kaldı…`}
      <Button size="sm" variant="secondary" loading={left !== null} onClick={() => void start()}>
        Çevir
      </Button>
    </p>
  );
}

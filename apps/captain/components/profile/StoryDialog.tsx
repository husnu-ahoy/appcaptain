"use client";

import {
  CAPTAIN_ABOUT_MAX,
  CAPTAIN_BIRTH_DECADES,
  CAPTAIN_LANGUAGES,
  CAPTAIN_TEXT_QUESTIONS,
  captainStoryPatchSchema,
  type CaptainLanguage,
  type CaptainQuestion,
  type CaptainStory,
  type CaptainStoryInput,
} from "@ahoy/shared";
import { useCallback, useState } from "react";
import { Button } from "../ds";
import { FieldError, Input, Modal, Textarea } from "../ui";
import { ApiError } from "../../lib/api";
import { DECADE_NAMES, LANGUAGE_NAMES, QUESTIONS } from "./captain-questions";

export type StoryField = CaptainQuestion | "about";

const ABOUT = {
  question: "Kendinden bahset",
  hint: "Denize nasıl başladın, teknende bir gün nasıl geçer? Birkaç cümle yeter.",
};

/** Bir soru, bir pencere: cevap yazılır ya da seçilir, "Kaydet" o cevabı hemen kaydeder. */
export function StoryDialog({
  field,
  story,
  onSave,
  onClose,
}: {
  field: StoryField;
  story: CaptainStory;
  onSave: (patch: CaptainStoryInput) => Promise<void>;
  onClose: () => void;
}) {
  const { question, hint } = field === "about" ? ABOUT : QUESTIONS[field];
  const saved = field === "about" ? story.about : story.answers[field];
  const [text, setText] = useState(typeof saved === "string" || typeof saved === "number" ? String(saved) : "");
  const [languages, setLanguages] = useState<CaptainLanguage[]>(story.answers.languages ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  const max = field === "about" ? CAPTAIN_ABOUT_MAX : field in CAPTAIN_TEXT_QUESTIONS ? CAPTAIN_TEXT_QUESTIONS[field as keyof typeof CAPTAIN_TEXT_QUESTIONS] : null;

  function patch(): CaptainStoryInput {
    if (field === "about") return { about: text };
    if (field === "languages") return { answers: { languages } };
    if (field === "seaSince" || field === "bornDecade") return { answers: { [field]: text.trim() ? Number(text) : null } };
    return { answers: { [field]: text } };
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const next = patch();
    const checked = captainStoryPatchSchema.safeParse(next);
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? "Cevabını kontrol et");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onSave(next);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? (err.fields?.[0]?.message ?? err.message) : "Kaydedilemedi. Lütfen tekrar dene.");
      setBusy(false);
    }
  }

  const type = (value: string) => {
    setText(value);
    setError(null);
  };

  return (
    <Modal
      open
      onClose={close}
      title={question}
      footer={
        <Button type="submit" form="hikaye" loading={busy} disabled={busy}>
          Kaydet
        </Button>
      }
    >
      <form id="hikaye" onSubmit={save} noValidate className="cp-prof-dialog">
        <p className="cp-prof-hint" id="hikaye-aciklama">
          {hint}
        </p>

        {field === "languages" ? (
          <div className="cp-chips" role="group" aria-label={question}>
            {CAPTAIN_LANGUAGES.map((code) => {
              const on = languages.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  className="cp-chip"
                  aria-pressed={on}
                  onClick={() => setLanguages((old) => (on ? old.filter((c) => c !== code) : [...old, code]))}
                >
                  {LANGUAGE_NAMES[code]}
                </button>
              );
            })}
          </div>
        ) : field === "bornDecade" ? (
          <div className="cp-chips" role="group" aria-label={question}>
            {CAPTAIN_BIRTH_DECADES.map((decade) => {
              const on = text === String(decade);
              return (
                // Seçili olana tekrar basmak cevabı kaldırır.
                <button key={decade} type="button" className="cp-chip" aria-pressed={on} onClick={() => type(on ? "" : String(decade))}>
                  {DECADE_NAMES[decade]}
                </button>
              );
            })}
          </div>
        ) : field === "about" ? (
          <Textarea
            autoFocus
            rows={7}
            value={text}
            maxLength={CAPTAIN_ABOUT_MAX}
            aria-label={question}
            aria-describedby="hikaye-aciklama"
            onChange={(e) => type(e.target.value)}
          />
        ) : field === "seaSince" ? (
          <Input
            autoFocus
            inputMode="numeric"
            className="cp-prof-year"
            value={text}
            placeholder={QUESTIONS[field].placeholder}
            aria-label={question}
            aria-describedby="hikaye-aciklama"
            onChange={(e) => type(e.target.value.replace(/\D/g, "").slice(0, 4))}
          />
        ) : (
          <Input
            autoFocus
            value={text}
            maxLength={max ?? undefined}
            placeholder={QUESTIONS[field].placeholder}
            aria-label={question}
            aria-describedby="hikaye-aciklama"
            onChange={(e) => type(e.target.value)}
          />
        )}

        <div className="cp-prof-under">
          <FieldError>{error}</FieldError>
          {max ? (
            <span className="cp-prof-count">
              {text.length}/{max}
            </span>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

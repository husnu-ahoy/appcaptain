"use client";

import { MAX_PLAN_STEPS, PLAN_STEP_TEXT_MAX, PLAN_STEP_TITLE_MAX, type ExperiencePlanStep } from "@ahoy/shared";
import { useEffect, useRef, useState } from "react";
import { FieldError, Icon } from "../ds";
import { IdeaChips } from "./fields";
import { SectionTitle } from "./form-utils";

/**
 * "Neler yapacaksın?" adımları: sitedeki deneyim sayfasında aynı sırayla, çizgiyle bağlı
 * gösterilir. Her adımın kısa bir başlığı, istenirse bir cümle açıklaması vardır; fotoğrafı
 * Medya adımında seçilir (fotoğraflar orada yüklenir).
 */

const MIN_ROWS = 3;
const blank = (): ExperiencePlanStep => ({ title: "", text: null, photoUrl: null });
const fold = (text: string) => text.trim().toLocaleLowerCase("tr");

/** Kaydedilecek hâl: başlığı boş satırlar atılır, boş açıklama null olur. */
const clean = (rows: ExperiencePlanStep[]): ExperiencePlanStep[] =>
  rows
    .filter((r) => r.title.trim())
    .map((r) => ({ title: r.title.trim(), text: r.text?.trim() || null, photoUrl: r.photoUrl }));

const PLACEHOLDERS: [string, string][] = [
  ["Örn. İskelede buluşma", "Örn. Kaptanla tanışır, tekneye yerleşir, yola çıkarız."],
  ["Örn. Koyda yüzme molası", "Örn. Sakin bir koyda demirler, denize gireriz."],
  ["Örn. Gün batımında dönüş", "Örn. Dönüş yolunda gün batımını denizden izleriz."],
];

export function PlanStepsEditor({
  value,
  onChange,
  ideas = [],
  error,
}: {
  value: ExperiencePlanStep[];
  onChange: (next: ExperiencePlanStep[]) => void;
  ideas?: string[];
  error?: string;
}) {
  const [rows, setRows] = useState<ExperiencePlanStep[]>(() => [
    ...value,
    ...Array.from({ length: Math.max(0, MIN_ROWS - value.length) }, blank),
  ]);
  const listRef = useRef<HTMLOListElement>(null);
  const [focusAt, setFocusAt] = useState<number | null>(null);
  const limit = Math.max(MAX_PLAN_STEPS, value.length);

  useEffect(() => {
    if (focusAt === null) return;
    listRef.current?.querySelectorAll<HTMLInputElement>("input")[focusAt]?.focus();
    setFocusAt(null);
  }, [focusAt]);

  function update(next: ExperiencePlanStep[]) {
    setRows(next);
    onChange(clean(next));
  }

  const patch = (i: number, part: Partial<ExperiencePlanStep>) =>
    update(rows.map((r, n) => (n === i ? { ...r, ...part } : r)));

  function addRow() {
    if (rows.length >= limit) return;
    setRows([...rows, blank()]);
    setFocusAt(rows.length);
  }

  function useIdea(idea: string) {
    const empty = rows.findIndex((r) => !r.title.trim());
    if (empty >= 0) patch(empty, { title: idea });
    else if (rows.length < limit) update([...rows, { ...blank(), title: idea }]);
  }

  const free = ideas.filter((idea) => !rows.some((r) => fold(r.title) === fold(idea)));
  const full = rows.length >= limit && rows.every((r) => r.title.trim());

  return (
    <section>
      <SectionTitle hint="Misafir sırasıyla neler yapacak? 3-5 adım yaz: her adıma kısa bir başlık ver, istersen altına bir cümle ekle. Sitede bu sırayla, fotoğraflarıyla gösterilir; fotoğrafları Medya adımında seçersin.">
        Neler yapacaksın?
        <span className="cp-label-req"> *</span>
      </SectionTitle>
      <ol className="cp-exp-plan" ref={listRef}>
        {rows.map((row, i) => (
          <li key={i} className="cp-exp-plan-item">
            <span className="cp-exp-plan-no" aria-hidden>
              {i + 1}
            </span>
            <div className="cp-exp-plan-body">
              <input
                value={row.title}
                maxLength={PLAN_STEP_TITLE_MAX}
                aria-label={`${i + 1}. adımın başlığı`}
                aria-invalid={(!!error && i === 0) || undefined}
                placeholder={PLACEHOLDERS[i]?.[0] ?? "Adımın başlığı"}
                onChange={(e) => patch(i, { title: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (i + 1 < rows.length) setFocusAt(i + 1);
                  else if (row.title.trim()) addRow();
                }}
              />
              <textarea
                rows={2}
                value={row.text ?? ""}
                maxLength={PLAN_STEP_TEXT_MAX}
                aria-label={`${i + 1}. adımın açıklaması (istersen)`}
                placeholder={PLACEHOLDERS[i]?.[1] ?? "İstersen bir cümleyle anlat"}
                onChange={(e) => patch(i, { text: e.target.value })}
              />
            </div>
            {row.title || row.text || rows.length > MIN_ROWS ? (
              <button
                type="button"
                className="cp-exp-box-x"
                aria-label={`${i + 1}. adımı sil`}
                onClick={() => {
                  const next = rows.filter((_, n) => n !== i);
                  update(next.length < MIN_ROWS ? [...next, blank()] : next);
                }}
              >
                <Icon name="x" className="cp-icon--sm" />
              </button>
            ) : null}
          </li>
        ))}
      </ol>
      {rows.length < limit ? (
        <button type="button" className="cp-exp-tile cp-exp-tile--add mt-3 w-full" onClick={addRow}>
          <Icon name="plus" className="cp-icon--sm" />
          Adım ekle
        </button>
      ) : null}
      <FieldError>{error}</FieldError>
      {free.length > 0 && !full ? <IdeaChips label="Dokun, adım olarak eklensin:" ideas={free} onPick={useIdea} /> : null}
    </section>
  );
}

/** Medya adımı: her adımın yanında görünecek fotoğrafı deneyimin kendi fotoğraflarından seçtirir. */
export function PlanPhotoPicker({
  steps,
  photos,
  onPick,
}: {
  steps: ExperiencePlanStep[];
  photos: string[];
  onPick: (index: number, url: string | null) => void;
}) {
  if (steps.length === 0 || photos.length === 0) return null;
  return (
    <section className="cp-exp-divider">
      <SectionTitle
        optional
        hint="“Neler yapacaksın?” bölümünde her adımın yanında bir fotoğraf görünür. Seçmezsen fotoğrafların sırayla kullanılır."
      >
        Adımların fotoğrafları
      </SectionTitle>
      <ol className="cp-exp-shots">
        {steps.map((step, i) => (
          <li key={i} className="cp-exp-shot-row">
            <p className="cp-exp-shot-title">
              <span className="cp-exp-plan-no" aria-hidden>
                {i + 1}
              </span>
              {step.title}
            </p>
            <div className="cp-exp-shot-list" role="radiogroup" aria-label={`${i + 1}. adımın fotoğrafı`}>
              <button
                type="button"
                role="radio"
                aria-checked={!step.photoUrl}
                className={`cp-exp-shot cp-exp-shot--auto${step.photoUrl ? "" : " is-on"}`}
                onClick={() => onPick(i, null)}
              >
                Otomatik
              </button>
              {photos.map((url, n) => (
                <button
                  key={url}
                  type="button"
                  role="radio"
                  aria-checked={step.photoUrl === url}
                  aria-label={`${n + 1}. fotoğraf`}
                  className={`cp-exp-shot${step.photoUrl === url ? " is-on" : ""}`}
                  onClick={() => onPick(i, url)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" />
                  {step.photoUrl === url ? (
                    <span className="cp-exp-shot-tick" aria-hidden>
                      <Icon name="check" />
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

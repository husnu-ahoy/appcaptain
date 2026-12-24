"use client";

import { ageGroupsOverlap, ageRangeText, MAX_AGE_GROUPS, remainingAges, type ExperienceAgeGroup } from "@ahoy/shared";
import { Button, Select } from "../ds";
import { IdeaChips, MoneyInput } from "./fields";

/** Formdaki satır: fiyat yazılırken metindir ("" = henüz yazılmadı, "0" = ücretsiz). */
export type AgeRow = Omit<ExperienceAgeGroup, "price"> & { price: string };

const PRESETS: { label: string; minAge: number; maxAge: number | null; price: string }[] = [
  { label: "0–2 yaş ücretsiz", minAge: 0, maxAge: 2, price: "0" },
  { label: "3–6 yaş", minAge: 3, maxAge: 6, price: "" },
  { label: "7–12 yaş", minAge: 7, maxAge: 12, price: "" },
  { label: "13–17 yaş", minAge: 13, maxAge: 17, price: "" },
  { label: "65 yaş ve üzeri", minAge: 65, maxAge: null, price: "" },
];

const AGES = Array.from({ length: 100 }, (_, i) => i);

/** Kaydetmeyi engelleyen eksik ya da çakışma; yoksa null. */
export function ageRowsProblem(rows: AgeRow[]): string | null {
  if (rows.length === 0) return "En az bir yaş grubu ekle ya da “Herkese aynı fiyat”ı seç.";
  const noPrice = rows.find((r) => r.price === "");
  if (noPrice) return `${ageRangeText(noPrice)} yaş için fiyat yaz ya da “Ücretsiz”e dokun.`;
  if (ageGroupsOverlap(rows)) return "Yaş grupları çakışıyor: bir yaş yalnız bir grupta olabilir.";
  return null;
}

export function AgeGroupsEditor({
  rows,
  onChange,
  basePrice,
  minAge,
  seasonal,
}: {
  rows: AgeRow[];
  onChange: (rows: AgeRow[]) => void;
  basePrice: string;
  minAge: number;
  seasonal: boolean;
}) {
  const update = (i: number, change: Partial<AgeRow>) => onChange(rows.map((r, n) => (n === i ? { ...r, ...change } : r)));
  const add = (row: AgeRow) => onChange([...rows, row].sort((a, b) => a.minAge - b.minAge));

  const full = rows.length >= MAX_AGE_GROUPS;
  const presets = full ? [] : PRESETS.filter((p) => !ageGroupsOverlap([...rows, p]));
  const others = remainingAges(rows, minAge);
  const hidden = rows.filter((r) => r.maxAge !== null && r.maxAge < minAge);

  function addOwn() {
    const free = remainingAges(rows, minAge)[0];
    if (free) add({ minAge: free.minAge, maxAge: free.maxAge ?? Math.min(99, free.minAge + 5), price: "" });
  }

  return (
    <div className="cp-exp-sub mt-4">
      {rows.length > 0 ? (
        <ul className="space-y-3">
          {rows.map((r, i) => {
            const name = `${i + 1}. yaş grubu`;
            return (
              <li key={i} className="cp-exp-age">
                <Select
                  aria-label={`${name}: başlangıç yaşı`}
                  value={String(r.minAge)}
                  onChange={(e) => {
                    const from = Number(e.target.value);
                    update(i, { minAge: from, maxAge: r.maxAge !== null && r.maxAge < from ? from : r.maxAge });
                  }}
                >
                  {AGES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </Select>
                <span aria-hidden>–</span>
                <Select
                  aria-label={`${name}: bitiş yaşı`}
                  value={r.maxAge === null ? "" : String(r.maxAge)}
                  onChange={(e) => update(i, { maxAge: e.target.value === "" ? null : Number(e.target.value) })}
                >
                  {AGES.slice(r.minAge).map((a) => (
                    <option key={a} value={a}>
                      {a} yaş
                    </option>
                  ))}
                  <option value="">ve üzeri</option>
                </Select>
                <MoneyInput
                  ariaLabel={`${name}: fiyat`}
                  placeholder="Fiyat"
                  value={r.price}
                  onChange={(price) => update(i, { price })}
                />
                <button
                  type="button"
                  className="cp-chip cp-exp-age-free"
                  aria-pressed={r.price === "0"}
                  aria-label={`${name}: ücretsiz`}
                  onClick={() => update(i, { price: r.price === "0" ? "" : "0" })}
                >
                  Ücretsiz
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  icon="trash-2"
                  className="cp-exp-age-del"
                  aria-label={`${name}: sil`}
                  onClick={() => onChange(rows.filter((_, n) => n !== i))}
                />
              </li>
            );
          })}
        </ul>
      ) : null}
      <IdeaChips
        label="Dokun, grup eklensin:"
        ideas={presets.map((p) => p.label)}
        onPick={(label) => {
          const p = PRESETS.find((x) => x.label === label);
          if (p) add({ minAge: p.minAge, maxAge: p.maxAge, price: p.price });
        }}
      />
      {!full && others.length > 0 ? (
        <div>
          <Button variant="secondary" size="sm" icon="plus" onClick={addOwn}>
            Başka yaş aralığı ekle
          </Button>
        </div>
      ) : null}
      {rows.length > 0 && others.length > 0 && !ageGroupsOverlap(rows) ? (
        <p className="cp-exp-help">
          {others.map(ageRangeText).join(", ")} yaş kişi başı fiyatı öder
          {Number(basePrice) > 0 ? ` (${Number(basePrice).toLocaleString("tr-TR")} ₺)` : ""}.
          {seasonal ? " Sezon fiyatında yaş grubu fiyatları da aynı oranda değişir." : ""}
        </p>
      ) : null}
      {hidden.length > 0 ? (
        <p className="cp-error">
          {hidden.map(ageRangeText).join(", ")} yaş sitede görünmez: önceki adımda en küçük yaşı {minAge} seçtin.
        </p>
      ) : null}
    </div>
  );
}

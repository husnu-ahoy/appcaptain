"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, FieldError, Icon, Input, Select } from "../ds";
import { SectionTitle, ToggleTile } from "./form-utils";

/** Deneyim sihirbazının dokunarak doldurulan alanları: kutular, düğmeler, sayaçlar. */

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");
const fold = (text: string) => text.trim().toLocaleLowerCase("tr");
const has = (list: string[], item: string) => list.some((v) => fold(v) === fold(item));

const Required = () => <span className="cp-label-req"> *</span>;

/** Hazır seçenekler kutu kutu; listede olmayan için "Kendin ekle" kutusu. */
export function PickTiles({
  title,
  hint,
  required,
  optional,
  options,
  value,
  onChange,
  addLabel = "Kendin ekle",
  placeholder,
  custom = true,
  wide,
}: {
  title: string;
  hint?: string;
  required?: boolean;
  optional?: boolean;
  options: readonly string[];
  value: string[];
  onChange: (next: string[]) => void;
  addLabel?: string;
  placeholder?: string;
  custom?: boolean;
  /** Uzun cümleler için telefonda tek, geniş ekranda iki sütun. */
  wide?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  // Kaptanın yazdıkları, seçimi kaldırılsa da bu ekranda kutu olarak durur.
  const [own, setOwn] = useState(() => value.filter((v) => !has([...options], v)));
  const tiles = [...options, ...own];

  const toggle = (item: string) =>
    onChange(has(value, item) ? value.filter((v) => fold(v) !== fold(item)) : [...value, item]);

  function add() {
    const text = draft.trim();
    setDraft("");
    if (!text) return setAdding(false);
    const same = tiles.find((t) => fold(t) === fold(text));
    if (!same) setOwn((prev) => [...prev, text]);
    if (!has(value, text)) onChange([...value, same ?? text]);
  }

  return (
    <section>
      <SectionTitle hint={hint} optional={optional}>
        {title}
        {required ? <Required /> : null}
      </SectionTitle>
      <div className={cx("grid gap-3", wide ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
        {tiles.map((item) => (
          <ToggleTile key={item} on={has(value, item)} onToggle={() => toggle(item)} label={item} />
        ))}
        {custom && !adding ? (
          <button type="button" className="cp-exp-tile cp-exp-tile--add" onClick={() => setAdding(true)}>
            <Icon name="plus" className="cp-icon--sm" />
            {addLabel}
          </button>
        ) : null}
      </div>
      {adding ? (
        <div className="cp-exp-addrow mt-4">
          <Input
            autoFocus
            value={draft}
            maxLength={160}
            aria-label={`${title}: ${addLabel}`}
            placeholder={placeholder ?? "Yaz ve ekle"}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              } else if (e.key === "Escape") {
                setDraft("");
                setAdding(false);
              }
            }}
            // Yazıp başka yere dokunan kaptanın maddesi kaybolmasın.
            onBlur={() => add()}
          />
          <Button variant="secondary" onMouseDown={(e) => e.preventDefault()} onClick={add}>
            Ekle
          </Button>
        </div>
      ) : null}
    </section>
  );
}

/** Her madde kendi kutusunda; altında dokununca kutuya yazılan hazır cümleler. */
export function BoxList({
  title,
  hint,
  required,
  value,
  onChange,
  ideas = [],
  placeholders = [],
  minBoxes = 3,
  max = 8,
  addLabel = "Madde ekle",
  error,
}: {
  title: string;
  hint?: string;
  required?: boolean;
  value: string[];
  onChange: (next: string[]) => void;
  ideas?: string[];
  placeholders?: string[];
  minBoxes?: number;
  max?: number;
  addLabel?: string;
  error?: string;
}) {
  const [boxes, setBoxes] = useState<string[]>(() => [
    ...value,
    ...Array<string>(Math.max(0, minBoxes - value.length)).fill(""),
  ]);
  const listRef = useRef<HTMLOListElement>(null);
  const [focusAt, setFocusAt] = useState<number | null>(null);
  const limit = Math.max(max, value.length);

  useEffect(() => {
    if (focusAt === null) return;
    listRef.current?.querySelectorAll("input")[focusAt]?.focus();
    setFocusAt(null);
  }, [focusAt]);

  function update(next: string[]) {
    setBoxes(next);
    onChange(next.map((b) => b.trim()).filter(Boolean));
  }

  function addBox() {
    if (boxes.length >= limit) return;
    setBoxes([...boxes, ""]);
    setFocusAt(boxes.length);
  }

  function useIdea(idea: string) {
    const empty = boxes.findIndex((b) => !b.trim());
    if (empty >= 0) update(boxes.map((b, i) => (i === empty ? idea : b)));
    else if (boxes.length < limit) update([...boxes, idea]);
  }

  const free = ideas.filter((idea) => !has(boxes, idea));
  const full = boxes.length >= limit && boxes.every((b) => b.trim());

  return (
    <section>
      <SectionTitle hint={hint}>
        {title}
        {required ? <Required /> : null}
      </SectionTitle>
      <ol className="cp-exp-boxes" ref={listRef}>
        {boxes.map((text, i) => (
          <li key={i} className="cp-exp-box">
            <span className="cp-exp-box-no" aria-hidden>
              {i + 1}
            </span>
            <input
              value={text}
              maxLength={160}
              aria-label={`${title} ${i + 1}`}
              aria-invalid={(!!error && i === 0) || undefined}
              placeholder={placeholders[i] ?? "Bir madde yaz"}
              onChange={(e) => update(boxes.map((b, n) => (n === i ? e.target.value : b)))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (i + 1 < boxes.length) setFocusAt(i + 1);
                else if (text.trim()) addBox();
              }}
            />
            {text || boxes.length > minBoxes ? (
              <button
                type="button"
                className="cp-exp-box-x"
                aria-label={`${i + 1}. maddeyi sil`}
                onClick={() => {
                  const next = boxes.filter((_, n) => n !== i);
                  update(next.length < minBoxes ? [...next, ""] : next);
                }}
              >
                <Icon name="x" className="cp-icon--sm" />
              </button>
            ) : null}
          </li>
        ))}
        {boxes.length < limit ? (
          <li>
            <button type="button" className="cp-exp-tile cp-exp-tile--add w-full" onClick={addBox}>
              <Icon name="plus" className="cp-icon--sm" />
              {addLabel}
            </button>
          </li>
        ) : null}
      </ol>
      <FieldError>{error}</FieldError>
      {free.length > 0 && !full ? <IdeaChips label="Dokun, kutuya eklensin:" ideas={free} onPick={useIdea} /> : null}
    </section>
  );
}

export function IdeaChips({ label, ideas, onPick }: { label: string; ideas: string[]; onPick: (idea: string) => void }) {
  if (ideas.length === 0) return null;
  return (
    <div className="cp-exp-suggest mt-4">
      <p className="cp-exp-help">{label}</p>
      <div className="cp-chips">
        {ideas.map((idea) => (
          <button key={idea} type="button" className="cp-chip cp-exp-idea" onClick={() => onPick(idea)}>
            <Icon name="plus" />
            {idea}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Tek seçimli küçük düğmeler (süre, yaş, indirim). */
export function PickChips<V extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: V; label: string }[];
  value: V | null;
  onChange: (value: V) => void;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="cp-chips cp-exp-picks">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="cp-chip"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** − sayı + ; sayı elle de yazılabilir. */
export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));

  function commit() {
    if (draft !== null && draft !== "") onChange(clamp(Number(draft)));
    setDraft(null);
  }

  return (
    <div className="cp-exp-stepper">
      <label htmlFor={id}>{label}</label>
      <div className="cp-exp-stepper-ctl">
        <button
          type="button"
          aria-label={`${label}: azalt`}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - step))}
        >
          <Icon name="minus" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={draft ?? String(value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 4))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
          }}
        />
        <button
          type="button"
          aria-label={`${label}: artır`}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + step))}
        >
          <Icon name="plus" />
        </button>
        {unit ? <span className="cp-exp-inline">{unit}</span> : null}
      </div>
    </div>
  );
}

/** "1500.5" ↔ "1.500,5" */
const showMoney = (raw: string) => {
  const n = Number(raw);
  return raw && Number.isFinite(n) ? n.toLocaleString("tr-TR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) : raw;
};

/** ₺ kutusu: yazarken yalın sayı, alandan çıkınca binlik noktalı. Değer "1500.5" biçiminde metin. */
export function MoneyInput({
  value,
  onChange,
  ariaLabel,
  placeholder,
  suffix,
  error,
}: {
  value: string;
  onChange: (raw: string) => void;
  ariaLabel: string;
  placeholder?: string;
  suffix?: ReactNode;
  error?: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="cp-exp-money">
      <span aria-hidden>₺</span>
      <Input
        inputMode="decimal"
        autoComplete="off"
        aria-label={ariaLabel}
        placeholder={placeholder}
        error={error}
        value={editing ?? showMoney(value)}
        onFocus={() => setEditing(value.replace(".", ","))}
        onBlur={() => setEditing(null)}
        onChange={(e) => {
          // Nokta binlik ayracı sayılır ("1.500" = 1500), virgül kuruş.
          const [whole = "", ...rest] = e.target.value.replace(/[^\d,]/g, "").split(",");
          const cents = rest.join("").slice(0, 2);
          const lira = whole.slice(0, 8);
          setEditing(rest.length ? `${lira},${cents}` : lira);
          onChange(cents ? `${lira || "0"}.${cents}` : lira);
        }}
      />
      {suffix ? <span className="cp-exp-inline">{suffix}</span> : null}
    </div>
  );
}

const DURATIONS = [30, 60, 90, 120, 180, 240, 360, 480];
export const durationText = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m === 30) return `${h},5 saat`;
  return [h ? `${h} saat` : "", m ? `${m} dk` : ""].filter(Boolean).join(" ");
};

/** Süre: hazır düğmeler; "Başka süre" açılınca saat ve dakika sayacı. */
export function DurationPicker({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const [other, setOther] = useState(!DURATIONS.includes(value));
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  const set = (h: number, m: number) => onChange(Math.min(1440, Math.max(15, h * 60 + m)));
  return (
    <section>
      <SectionTitle>
        Süre
        <Required />
      </SectionTitle>
      <PickChips<number>
        ariaLabel="Süre"
        value={other ? -1 : value}
        onChange={(v) => {
          setOther(v === -1);
          if (v !== -1) onChange(v);
        }}
        options={[...DURATIONS.map((d) => ({ value: d, label: durationText(d) })), { value: -1, label: "Başka süre" }]}
      />
      {other ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Stepper label="Saat" value={hours} min={0} max={24} onChange={(h) => set(h, minutes)} />
          <Stepper label="Dakika" value={minutes} min={0} max={55} step={5} onChange={(m) => set(hours, m)} />
        </div>
      ) : null}
    </section>
  );
}

const HOURS = Array.from({ length: 14 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);
const QUARTERS = Array.from(
  { length: 96 },
  (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`
);
const MAX_TIMES = 12;

/** "10:00, 14:30" → ["10:00", "14:30"]; web sitesi de saatleri böyle ayırır (experienceFormat.meetingTimes). */
export function parseTimes(text: string): string[] {
  const found = [...text.matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g)].map((m) => `${m[1]!.padStart(2, "0")}:${m[2]}`);
  return [...new Set(found)].sort();
}

/** Buluşma saati: saat düğmeleri, birden çok seçilebilir. Değer "10:00, 14:30" metni. */
export function TimesPicker({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const times = parseTimes(value);
  const old = times.length === 0 ? value.trim() : "";
  const set = (next: string[]) => onChange([...new Set(next)].sort().join(", "));
  const chips = [...new Set([...HOURS, ...times])].sort();
  const full = times.length >= MAX_TIMES;
  return (
    <section>
      <SectionTitle hint="Günde birden fazla kalkışın varsa hepsini seç.">
        Buluşma saati
        <Required />
      </SectionTitle>
      {old ? <p className="cp-exp-help">Kayıtlı bilgi: “{old}”. Saat seçersen onun yerine geçer.</p> : null}
      <div role="group" aria-label="Buluşma saati" className="cp-exp-times">
        {chips.map((t) => {
          const on = times.includes(t);
          return (
            <button
              key={t}
              type="button"
              className="cp-chip"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => set(on ? times.filter((x) => x !== t) : [...times, t])}
            >
              {t}
            </button>
          );
        })}
      </div>
      {!full ? (
        <div className="cp-exp-othertime mt-4">
          <Select
            aria-label="Başka saat ekle"
            value=""
            onChange={(e) => {
              if (e.target.value) set([...times, e.target.value]);
            }}
          >
            <option value="">Başka saat ekle</option>
            {QUARTERS.filter((t) => !chips.includes(t)).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
    </section>
  );
}

/** İki kutuluk soru: evet/hayır gibi. */
export function TwoWay({
  title,
  hint,
  value,
  onChange,
  yes,
  no,
}: {
  title: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  yes: string;
  no: string;
}) {
  return (
    <section>
      <SectionTitle hint={hint}>{title}</SectionTitle>
      <div role="radiogroup" aria-label={title} className="grid grid-cols-2 gap-3">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={value === v}
            className={cx("cp-exp-tile", value === v && "is-active")}
            onClick={() => onChange(v)}
          >
            <span>{v ? yes : no}</span>
            {value === v ? <Icon name="check" className="cp-exp-tile-check" /> : null}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Boşken yalnız "+ … ekle" düğmesi; doluyken ya da dokununca alan açılır. */
export function Reveal({ label, open: initial, children }: { label: string; open: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  if (open) return <>{children}</>;
  return (
    <div>
      <button type="button" className="cp-link" onClick={() => setOpen(true)}>
        <Icon name="plus" className="cp-icon--sm" />
        {label}
      </button>
    </div>
  );
}

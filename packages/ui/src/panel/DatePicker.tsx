"use client";

/**
 * Türkçe tarih seçici. Tarayıcının kendi tarih kutusu (gg.aa / mm/dd, dile göre değişir) yerine
 * panelin takvimiyle aynı görünüm. Değerler "YYYY-MM-DD"; boş metin = tarih yok.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons";
import { addDays, dayCount, MONTHS, parts, todayYmd, WEEKDAYS, weekdayIndex, ymd } from "./dates";

const cx = (...p: (string | false | null | undefined)[]) => p.filter(Boolean).join(" ");

const SHORT_MONTHS = MONTHS.map((m) => m.slice(0, 3));
/** "2026-12-23" → "23 Ara 2026" */
export function shortDate(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  const [y, m, d] = parts(day);
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
}

function MonthPicker({
  start,
  end,
  min,
  max,
  onPick,
}: {
  start: string;
  end: string;
  min?: string;
  max?: string;
  onPick: (day: string) => void;
}) {
  const today = todayYmd();
  const [cursor, setCursor] = useState(() => {
    const [y, m] = parts(start || end || (min && min > today ? min : today));
    return { y, m: m - 1 };
  });
  const shift = (n: number) =>
    setCursor((c) => {
      const [y, m] = parts(ymd(c.y, c.m + n, 1));
      return { y, m: m - 1 };
    });
  const first = ymd(cursor.y, cursor.m, 1);
  const lead = weekdayIndex(first);
  const days = dayCount(first, ymd(cursor.y, cursor.m + 1, 0));

  return (
    <div>
      <div className="cp-dp-head">
        <button type="button" className="cp-icon-btn" aria-label="Önceki ay" onClick={() => shift(-1)}>
          <Icon name="chevron-left" />
        </button>
        <span className="cp-dp-month" aria-live="polite">
          {MONTHS[cursor.m]} {cursor.y}
        </span>
        <button type="button" className="cp-icon-btn" aria-label="Sonraki ay" onClick={() => shift(1)}>
          <Icon name="chevron-right" />
        </button>
      </div>
      <div className="cp-dp-grid">
        {WEEKDAYS.map((d) => (
          <span key={d} className="cp-dp-weekday">
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = addDays(first, i);
          const edge = day === start || day === end;
          return (
            <button
              key={day}
              type="button"
              disabled={(!!min && day < min) || (!!max && day > max)}
              aria-label={shortDate(day)}
              aria-pressed={edge}
              onClick={() => onPick(day)}
              className={cx(
                "cp-dp-day",
                day === today && "is-today",
                !!start && !!end && day > start && day < end && "is-between",
                edge && "is-edge"
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Düğme + altında açılan takvim; dışarı tıklayınca ya da Esc ile kapanır. */
function Popover({
  id,
  label,
  value,
  placeholder,
  disabled,
  onClear,
  className,
  children,
}: {
  id?: string;
  label: string;
  value: string;
  placeholder: string;
  disabled?: boolean;
  onClear?: () => void;
  className?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [toRight, setToRight] = useState(false);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    // Sağ kenara taşacaksa sağa hizala.
    const box = ref.current?.getBoundingClientRect();
    const width = panelRef.current?.offsetWidth ?? 0;
    if (box) setToRight(box.left + width > document.documentElement.clientWidth - 8 && box.right - width >= 0);
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, close]);

  return (
    <div className={cx("cp-dp", className)} ref={ref}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-label={value ? `${label}: ${value}` : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="cp-input cp-dp-trigger"
      >
        <Icon name="calendar-days" className="cp-icon--sm" />
        <span className={cx("cp-truncate", !value && "cp-dp-placeholder")}>{value || placeholder}</span>
      </button>
      {value && onClear && !disabled ? (
        <button type="button" className="cp-dp-clear" aria-label={`${label}: temizle`} onClick={onClear}>
          <Icon name="x" className="cp-icon--sm" />
        </button>
      ) : null}
      {open ? (
        <div id={panelId} ref={panelRef} role="dialog" aria-label={label} className={cx("cp-dp-panel", toRight && "is-right")}>
          {children(close)}
        </div>
      ) : null}
    </div>
  );
}

export function DateField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  placeholder = "Tarih seç",
  clearable = true,
  disabled,
  className,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (day: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Popover
      id={id}
      label={label}
      value={value ? shortDate(value) : ""}
      placeholder={placeholder}
      disabled={disabled}
      onClear={clearable ? () => onChange("") : undefined}
      className={className}
    >
      {(close) => (
        <MonthPicker
          start={value}
          end={value}
          min={min}
          max={max}
          onPick={(day) => {
            onChange(day);
            close();
          }}
        />
      )}
    </Popover>
  );
}

/** Başlangıç–bitiş: ilk tıklama başlangıç, ikincisi bitiş; iki gün de dahil. */
export function DateRangeField({
  label = "Tarih aralığı",
  from,
  to,
  onChange,
  placeholder = "Tüm tarihler",
  clearable = true,
  className,
}: {
  label?: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  placeholder?: string;
  clearable?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const value =
    from && to
      ? from === to
        ? shortDate(from)
        : `${shortDate(from)} – ${shortDate(to)}`
      : from
        ? `${shortDate(from)} sonrası`
        : to
          ? `${shortDate(to)} öncesi`
          : "";
  return (
    <Popover
      label={label}
      value={value}
      placeholder={placeholder}
      onClear={clearable ? () => onChange("", "") : undefined}
      className={cx("cp-dp--range", className)}
    >
      {(close) => {
        const today = todayYmd();
        const [y, m] = parts(today);
        const apply = (a: string, b: string) => {
          setDraft(null);
          onChange(a, b);
          close();
        };
        const presets: [string, string, string][] = [
          ["Bugün", today, today],
          ["Son 7 gün", addDays(today, -6), today],
          ["Son 30 gün", addDays(today, -29), today],
          ["Bu ay", ymd(y, m - 1, 1), ymd(y, m, 0)],
        ];
        return (
          <>
            <MonthPicker
              start={draft ?? from}
              end={draft ?? to}
              onPick={(day) => {
                if (draft === null) setDraft(day);
                else apply(day < draft ? day : draft, day < draft ? draft : day);
              }}
            />
            <p className="cp-dp-hint">{draft ? "Şimdi bitiş gününü seç." : "Başlangıç gününü seç."}</p>
            <div className="cp-dp-presets">
              {presets.map(([name, a, b]) => (
                <button key={name} type="button" className="cp-chip" onClick={() => apply(a, b)}>
                  {name}
                </button>
              ))}
            </div>
          </>
        );
      }}
    </Popover>
  );
}

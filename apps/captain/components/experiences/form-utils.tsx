"use client";

import type { ValidationFieldError } from "@ahoy/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Button, Field, Icon, Label, PageHeader, Textarea } from "../ds";
import { useWizardChrome } from "@ahoy/boat-wizard/focus";

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** Textarea where each non-empty line becomes a list item. */
export function LinesField({
  label,
  hint,
  value,
  onChange,
  rows = 4,
  required,
}: {
  label: string;
  hint?: string;
  value: string[];
  onChange: (value: string[]) => void;
  rows?: number;
  required?: boolean;
}) {
  const text = value.join("\n");
  return (
    <Field>
      <Label>
        {label}
        {required ? " *" : ""}
      </Label>
      {hint ? <p className="cp-exp-help">{hint}</p> : null}
      <Textarea
        rows={rows}
        value={text}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          const lines = e.target.value
            .split("\n")
            .map((l: string) => l.trim())
            .filter(Boolean);
          onChange(lines);
        }}
        placeholder="Her satıra bir madde yazın"
      />
    </Field>
  );
}

// ─── Sihirbaz çerçevesi (tekne sihirbazının @ahoy/boat-wizard/focus görünümünün kaptan paneli karşılığı) ───

/** Ekranın altına sabitlenen gezinme çubuğu; üst kenarında ince ilerleme çizgisi. */
function WizardFooterBar({ children }: { children: ReactNode }) {
  const { progress } = useWizardChrome();
  const pct = Math.max(0, Math.min(100, progress));
  return (
    <div className="cp-exp-footer">
      <div
        className="cp-exp-footer-track"
        role="progressbar"
        aria-label="İlerleme"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="cp-container cp-exp-footer-inner flex items-center justify-between gap-3">{children}</div>
    </div>
  );
}

/** Geri: altı çizili metin. */
function WizardBackButton({ onClick, label = "Geri dön" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="cp-link">
      <Icon name="arrow-left" className="cp-icon--sm" />
      {label}
    </button>
  );
}

export function StepShell({
  title,
  description,
  children,
  error,
  fieldErrors,
  footer,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  error?: string | null;
  fieldErrors?: ValidationFieldError[];
  /** Alt çubuğun sağ tarafı (Devam et / İncelemeye gönder). */
  footer?: ReactNode;
}) {
  const { onBack } = useWizardChrome();
  const hasFieldErrors = !!fieldErrors && fieldErrors.length > 0;
  const alertRef = useRef<HTMLDivElement>(null);

  // Alttaki butondan sonra oluşan hatayı görünür yap.
  useEffect(() => {
    if (hasFieldErrors || error) {
      alertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [hasFieldErrors, error, fieldErrors]);

  return (
    <div>
      <PageHeader title={title} lead={description} />
      {hasFieldErrors || error ? (
        <div ref={alertRef} className="mb-8">
          {hasFieldErrors ? (
            <Alert variant="danger">
              <div>
                <p className="cp-exp-strong">Lütfen aşağıdaki alanları düzeltin:</p>
                <ul>
                  {fieldErrors!.map((f) => (
                    <li key={f.field}>{f.message}</li>
                  ))}
                </ul>
              </div>
            </Alert>
          ) : (
            <Alert variant="danger">{error}</Alert>
          )}
        </div>
      ) : null}
      <div className="space-y-8">{children}</div>
      <WizardFooterBar>
        {onBack ? <WizardBackButton onClick={onBack} /> : <span />}
        {footer}
      </WizardFooterBar>
    </div>
  );
}

// ─── Seçim kartları, bölüm başlığı, yükleme alanı ───────────────────────────

/** Seçim grubunun başlığı (alan etiketiyle aynı düzeyde) ve altında kısa açıklama. */
export function SectionTitle({
  children,
  hint,
  optional,
}: {
  children: ReactNode;
  hint?: ReactNode;
  optional?: boolean;
}) {
  return (
    <div className="mb-4">
      <h2 className="cp-exp-qtitle">
        {children}
        {optional ? <span className="cp-exp-optional">(opsiyonel)</span> : null}
      </h2>
      {hint ? <p className="cp-exp-help">{hint}</p> : null}
    </div>
  );
}

export interface ChoiceOption<V extends string> {
  value: V;
  label: string;
  description?: string;
}

/** Tek seçimli kart ızgarası (select yerine): ince kenar, seçilince koyu kenar + açık zemin. */
export function ChoiceTiles<V extends string>({
  options,
  value,
  onChange,
  columns = 3,
  ariaLabel,
  error,
}: {
  options: ChoiceOption<V>[];
  value: V | "";
  onChange: (value: V) => void;
  columns?: 2 | 3;
  ariaLabel?: string;
  error?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx("grid gap-3", columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2")}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cx("cp-exp-tile", on && "is-active", error && "is-error")}
          >
            <span>{o.label}</span>
            {o.description ? <span className="cp-exp-tile-text">{o.description}</span> : null}
            {on ? <Icon name="check" className="cp-exp-tile-check" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Çok seçimli kart (ikincil kategori, erişilebilirlik …). */
export function ToggleTile({
  on,
  onToggle,
  label,
  className,
}: {
  on: boolean;
  onToggle: () => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={onToggle}
      className={cx("cp-exp-tile", on && "is-active", className)}
    >
      <span>{label}</span>
      {on ? <Icon name="check" className="cp-exp-tile-check" /> : null}
    </button>
  );
}

/** Fotoğraf sürükle-bırak alanı; `compact` hâlinde tek satır. */
export function UploadDropzone({
  onFiles,
  accept,
  multiple,
  disabled,
  busy,
  title,
  hint,
  buttonLabel = "Dosya seç",
  compact,
}: {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  busy?: boolean;
  title: string;
  hint?: string;
  buttonLabel?: string;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const blocked = disabled || busy;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!blocked) setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (blocked) return;
        const files = Array.from(e.dataTransfer.files ?? []);
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
      className={cx("cp-exp-drop", compact && "is-compact", drag && "is-drag", blocked && "is-busy")}
    >
      {busy ? <span className="cp-spinner" aria-hidden /> : <Icon name="upload" className="cp-icon--lg" />}
      <div className="cp-exp-drop-body">
        <p className="cp-exp-drop-title">{busy ? "Yükleniyor…" : title}</p>
        {hint ? <p className="cp-exp-drop-text">{hint}</p> : null}
      </div>
      <Button variant="secondary" size="sm" disabled={blocked} onClick={() => inputRef.current?.click()}>
        {buttonLabel}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={blocked}
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}

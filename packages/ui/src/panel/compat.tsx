"use client";

/**
 * @ahoy/ui (admin paneliyle ortak paket) bileşenlerinin kaptan paneline özel karşılıkları.
 * Aynı props'ları alır, görünüm packages/ui/src/panel/ds.css + packages/ui/src/panel/tokens.css'ten gelir. Ortak paket değişmez;
 * kaptan sayfaları bunları components/ui.tsx veya components/ds üzerinden kullanır.
 */

import * as React from "react";
import { AhoyLogo } from "../components/ahoy-logo";
import { Icon, type IconName } from "./icons";
import { DolphinMascot } from "./DolphinMascot";

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

// ─── Düğme ──────────────────────────────────────────────────────────────────

const BTN_VARIANT = {
  primary: "cp-btn--primary",
  secondary: "cp-btn--secondary",
  outline: "cp-btn--secondary",
  ghost: "cp-btn--ghost",
  danger: "cp-btn--danger",
  link: "cp-btn--link",
} as const;
const BTN_SIZE = { sm: "cp-btn--sm", md: "", lg: "cp-btn--lg", icon: "cp-btn--icon" } as const;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BTN_VARIANT | null;
  size?: keyof typeof BTN_SIZE | null;
  loading?: boolean;
  /** İnce çizgi ikon (yazının solunda). */
  icon?: IconName;
  /** Tam genişlik. */
  block?: boolean;
}

/** Tek dolu ana düğme `primary`; "secondary"/"outline" çerçeveli beyaz, "link" altı çizili metin. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, icon, block, children, disabled, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cx("cp-btn", BTN_VARIANT[variant ?? "primary"], BTN_SIZE[size ?? "md"], block && "cp-btn--block", className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="cp-spinner" aria-hidden /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  )
);
Button.displayName = "Button";

/** Düğme görünümünde bağlantı sınıfı (Link/a için). */
export function buttonClass(variant: keyof typeof BTN_VARIANT = "primary", size: keyof typeof BTN_SIZE = "md") {
  return cx("cp-btn", BTN_VARIANT[variant], BTN_SIZE[size]);
}

// ─── Form ───────────────────────────────────────────────────────────────────

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}
export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, error, ...props }, ref) => (
  <input ref={ref} aria-invalid={error || undefined} className={cx("cp-input", className)} {...props} />
));
Input.displayName = "Input";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, error, ...props }, ref) => (
  <textarea ref={ref} aria-invalid={error || undefined} className={cx("cp-input", className)} {...props} />
));
Textarea.displayName = "Textarea";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
  /** Eski API ile uyum için alınır; yeni görünümde alanın içinde ikon gösterilmez. */
  leftIcon?: unknown;
}
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, leftIcon: _leftIcon, children, ...props }, ref) => (
    <div className="cp-select-wrap">
      <select ref={ref} aria-invalid={error || undefined} className={cx("cp-input", className)} {...props}>
        {children}
      </select>
      <Icon name="chevron-down" />
    </div>
  )
);
Select.displayName = "Select";

export function RequiredMark() {
  return (
    <span className="cp-label-req" aria-hidden title="Zorunlu">
      *
    </span>
  );
}

export function Label({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label className={cx("cp-label", className)} {...props}>
      {children}
      {required ? <RequiredMark /> : null}
    </label>
  );
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p className="cp-error">{children}</p>;
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label?: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="cp-field">
      {label ? <Label required={required}>{label}</Label> : null}
      {children}
      {error ? <FieldError>{error}</FieldError> : hint ? <p className="cp-hint">{hint}</p> : null}
    </div>
  );
}

export function Checkbox({
  label,
  className,
  children,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: React.ReactNode }) {
  return (
    <label className={cx("cp-check", className)}>
      <input type="checkbox" {...props} />
      {label ?? children}
    </label>
  );
}

// ─── Geri bildirim ──────────────────────────────────────────────────────────

export function Spinner({ className }: { className?: string }) {
  return <span role="status" aria-label="Yükleniyor" className={cx("cp-spinner", className)} />;
}

type NoticeTone = "info" | "success" | "warning" | "danger";
const NOTICE_ICON: Record<NoticeTone, IconName> = {
  info: "info",
  success: "check",
  warning: "circle-alert",
  danger: "circle-alert",
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: NoticeTone | null;
}
/** Sade, pastel bilgi kutusu. */
export function Alert({ className, variant, children, ...props }: AlertProps) {
  const tone = variant ?? "danger";
  return (
    <div className={cx("cp-notice", `cp-notice--${tone}`, className)} {...props}>
      <Icon name={NOTICE_ICON[tone]} />
      <div>{children}</div>
    </div>
  );
}

export function FormErrorBanner({
  fieldErrors,
  fieldLabels,
  className,
}: {
  fieldErrors: Record<string, string>;
  fieldLabels?: Record<string, string>;
  className?: string;
}) {
  const entries = Object.entries(fieldErrors);
  if (entries.length === 0) return null;
  const count = entries.length;
  const title = count === 1 ? "1 alan kontrol edilmeli" : `${count} alan kontrol edilmeli`;
  return (
    <Alert variant="danger" className={className}>
      <p>{title}</p>
      <ul>
        {entries.map(([field, message]) => {
          const label = fieldLabels?.[field] ?? field.replace(/_/g, " ");
          const named = message.toLocaleLowerCase("tr").startsWith(label.toLocaleLowerCase("tr"));
          return (
            <li key={field}>
              {named ? null : <span>{label}: </span>}
              {message}
            </li>
          );
        })}
      </ul>
    </Alert>
  );
}

const BADGE_TONE = {
  neutral: "neutral",
  model: "neutral",
  brand: "info",
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
} as const;

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: keyof typeof BADGE_TONE | null;
}
/** Küçük, pastel durum etiketi. */
export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cx("cp-tag", `cp-tag--${BADGE_TONE[variant ?? "neutral"]}`, className)} {...props} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("cp-skeleton", className)} />;
}

// ─── Pencere ────────────────────────────────────────────────────────────────

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function Modal({ open, onClose, title, children, footer, className }: ModalProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="cp-modal"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className={cx("cp-modal-panel", className)}>
        <div className="cp-modal-head">
          {title ? <h2 className="cp-section-title">{title}</h2> : <span />}
          <button type="button" onClick={onClose} aria-label="Kapat" className="cp-icon-btn">
            <Icon name="x" />
          </button>
        </div>
        <div className="cp-modal-body">{children}</div>
        {footer ? <div className="cp-modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

// ─── Giriş / kayıt düzeni ───────────────────────────────────────────────────

export interface AuthLayoutProps {
  tag: string;
  title: string;
  subtitle?: string;
  imageSrc?: string;
  imageTitle?: string;
  imageText?: string;
  highlights?: string[];
  /** Fotoğrafın sol altında el sallayan maskot ve megafonun yanında kısa bir konuşma balonu. */
  mascotMessage?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Solda form, sağda (geniş ekranda) fotoğraflı kart: fotoğrafın üstüne koyu geçiş konmaz,
 * başlık ve maddeler fotoğrafın altında düz metin olarak durur; `mascotMessage` verilirse
 * fotoğrafın köşesinde maskot ve kısa balon çıkar. Telefonda yalnız form.
 */
export function AuthLayout({
  tag,
  title,
  subtitle,
  imageSrc = "/auth-istanbul.webp",
  imageTitle,
  imageText,
  highlights,
  mascotMessage,
  footer,
  children,
}: AuthLayoutProps) {
  return (
    <div className="cp-auth">
      <div className="cp-auth-main">
        <span className="cp-logo">
          <AhoyLogo size={28} />
          <span className="cp-logo-tag">{tag}</span>
        </span>
        <div className="cp-auth-body">
          <div className="cp-auth-form">
            <h1 className="cp-title">{title}</h1>
            {subtitle ? <p className="cp-lead">{subtitle}</p> : <div className="cp-lead" />}
            {children}
          </div>
        </div>
        {footer ? <div className="cp-auth-foot">{footer}</div> : null}
      </div>
      <div className="cp-auth-aside">
        <div className="cp-auth-card">
          <div className="cp-auth-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageSrc} alt="" />
            {mascotMessage ? (
              <div className="cp-auth-mascot">
                <DolphinMascot className="cp-auth-mascot-art" />
                <p className="cp-auth-bubble">{mascotMessage}</p>
              </div>
            ) : null}
          </div>
          {imageTitle || imageText || highlights?.length ? (
            <div className="cp-auth-card-text">
              {imageTitle ? <h2 className="cp-section-title">{imageTitle}</h2> : null}
              {imageText ? <p className="cp-lead">{imageText}</p> : null}
              {highlights?.length ? (
                <ul className="cp-auth-points">
                  {highlights.map((h) => (
                    <li key={h}>
                      <Icon name="check" />
                      {h}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

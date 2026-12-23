"use client";

/**
 * Kaptan paneli ortak bileşenleri. Görünüm packages/ui/src/panel/ds.css'te, değerler packages/ui/src/panel/tokens.css'te.
 * Sayfalar renk / ölçü yazmaz; bu bileşenleri ve sınıfları kullanır.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export { Icon, type IconName } from "./icons";
// @ahoy/ui ile aynı props'lu kaptan paneli karşılıkları (form, düğme, uyarı, pencere, giriş düzeni)
export {
  Alert,
  AuthLayout,
  Badge,
  Button,
  buttonClass,
  Checkbox,
  Field,
  FieldError,
  FormErrorBanner,
  Input,
  Label,
  Modal,
  RequiredMark,
  Select,
  Skeleton,
  Spinner,
  Textarea,
  type ButtonProps,
} from "./compat";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

// ─── Sayfa ──────────────────────────────────────────────────────────────────

/** Sayfa başlığı: üstte küçük satır (isteğe bağlı), büyük başlık, sağda düğmeler. */
export function PageHeader({
  eyebrow,
  eyebrowClassName,
  title,
  lead,
  actions,
}: {
  eyebrow?: ReactNode;
  eyebrowClassName?: string;
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="cp-page-head">
      <div>
        {eyebrow ? <p className={cx("cp-eyebrow", eyebrowClassName)}>{eyebrow}</p> : null}
        <h1 className="cp-title">{title}</h1>
        {lead ? <p className="cp-lead">{lead}</p> : null}
      </div>
      {actions ? <div className="cp-page-actions">{actions}</div> : null}
    </header>
  );
}

/** Bölüm: kutusuz; başlık + sağda bağlantı, altında içerik. Bölümler boşlukla ayrılır. */
export function Section({
  title,
  action,
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("cp-section", className)}>
      <div className="cp-section-head">
        <h2 className="cp-section-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// ─── Kart ───────────────────────────────────────────────────────────────────

/** Ana sayfadaki kart yapısı: beyaz, ince açık gri kenar, 16px köşe, gölgesiz. */
export function Card({ href, children, className }: { href?: string; children: ReactNode; className?: string }) {
  if (href) {
    return (
      <Link href={href} className={cx("cp-card", className)}>
        {children}
      </Link>
    );
  }
  return <div className={cx("cp-card", className)}>{children}</div>;
}

/** Kart içinde ikon + başlık + tek cümle + ok (ör. "Müsait olmadığın günler mi var?"). */
export function Callout({ href, icon, title, text }: { href: string; icon: IconName; title: ReactNode; text: ReactNode }) {
  return (
    <Card href={href} className="cp-callout">
      <Icon name={icon} className="cp-icon--lg" />
      <span className="cp-callout-body">
        <span className="cp-callout-title">{title}</span>
        <span className="cp-callout-text">{text}</span>
      </span>
      <Icon name="arrow-right" className="cp-callout-go" />
    </Card>
  );
}

// ─── Düğmeler ───────────────────────────────────────────────────────────────

type ButtonVariant = "primary" | "secondary";

/** Sayfada tek dolu (primary) düğme; diğerleri çerçeveli (secondary) ya da TextLink. */
export function ButtonLink({
  href,
  variant = "secondary",
  icon,
  size,
  block,
  external,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  icon?: IconName;
  size?: "lg";
  block?: boolean;
  external?: boolean;
  children: ReactNode;
}) {
  const className = cx("cp-btn", `cp-btn--${variant}`, size === "lg" && "cp-btn--lg", block && "cp-btn--block");
  const inner = (
    <>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </>
  );
  if (external) {
    return (
      <a href={href} className={className}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {inner}
    </Link>
  );
}

/** Altı çizili metin bağlantısı (ikincil eylem). */
export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cx("cp-link", className)}>
      {children}
    </Link>
  );
}

// ─── Sekmeler ───────────────────────────────────────────────────────────────

export function Tabs<K extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly { key: K; label: ReactNode; count?: number | null }[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="cp-tabs">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          onClick={() => onChange(item.key)}
          className="cp-tab"
        >
          {item.label}
          {item.count == null ? null : <span className="cp-tab-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ─── Durum ──────────────────────────────────────────────────────────────────

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

/** Küçük, sade, pastel durum etiketi. */
export function StatusTag({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx("cp-tag", `cp-tag--${tone}`)}>{children}</span>;
}

/** Satır içi durum noktası (ör. "● Yayında"). */
export function StatusDot({ tone = "neutral" }: { tone?: Tone }) {
  return <span className={cx("cp-dot", `cp-dot--${tone}`)} aria-hidden />;
}

/** Sayı rozeti (menü, sekme). */
/** Küçük sayı rozeti; üst menüde 9'dan büyükler "9+" (eskisi gibi), `exact` ile tam sayı. */
export function Count({ value, exact }: { value: number; exact?: boolean }) {
  if (value <= 0) return null;
  return <span className="cp-count">{!exact && value > 9 ? "9+" : value}</span>;
}

// ─── Boş durum ──────────────────────────────────────────────────────────────

/** Kısa başlık, tek cümle, en fazla tek düğme. (`description`/`icon`: eski @ahoy/ui ile uyum; ikon gösterilmez.) */
export function EmptyState({
  title,
  text,
  description,
  action,
}: {
  title: ReactNode;
  text?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: unknown;
  className?: string;
}) {
  const body = text ?? description;
  return (
    <div className="cp-empty">
      <p className="cp-empty-title">{title}</p>
      {body ? <p className="cp-empty-text">{body}</p> : null}
      {action ? <div className="cp-empty-action">{action}</div> : null}
    </div>
  );
}

// ─── Listeler ───────────────────────────────────────────────────────────────

/** Satırlar arasında ince ayraç olan liste. */
export function List({ children }: { children: ReactNode }) {
  return <ul className="cp-list">{children}</ul>;
}

/** Küçük kare görsel; görsel yoksa ince çizgi ikon. */
export function Thumb({ src, icon = "ship", onError }: { src?: string | null; icon?: IconName; onError?: () => void }) {
  return (
    <span className="cp-thumb">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" onError={onError} />
      ) : (
        <Icon name={icon} />
      )}
    </span>
  );
}

/** Tarih kutusu: gün + kısa ay. */
export function DateMark({ day, month }: { day: ReactNode; month: ReactNode }) {
  return (
    <span className="cp-date">
      <span className="cp-date-day">{day}</span>
      <span className="cp-date-mon">{month}</span>
    </span>
  );
}

/** İlerleme çubuğu (0–100). */
export function Progress({ percent }: { percent: number }) {
  return (
    <span className="cp-progress" aria-hidden>
      <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </span>
  );
}

// ─── Özet sayılar ───────────────────────────────────────────────────────────

export interface OverviewItem {
  label: ReactNode;
  value: number | null;
  href: string;
  hint: ReactNode;
  /** Sayı sıfırdan büyükse etiketin yanında küçük bir uyarı noktası. */
  attention?: boolean;
}

/** Kutusuz özet: ince ayraçlar arasında yan yana (telefonda alt alta) sayılar. */
export function Overview({ items }: { items: OverviewItem[] }) {
  return (
    <div className="cp-overview">
      {items.map((item, i) => (
        <Link key={i} href={item.href} className="cp-overview-item">
          <span className="cp-overview-label">
            {item.label}
            {item.attention && item.value ? <StatusDot tone="warning" /> : null}
          </span>
          {item.value === null ? (
            <span className="cp-skeleton cp-skeleton--num" aria-hidden />
          ) : (
            <span className="cp-overview-value">{item.value}</span>
          )}
          <span className="cp-link cp-overview-hint">{item.hint}</span>
          <Icon name="chevron-right" className="cp-overview-go" />
        </Link>
      ))}
    </div>
  );
}

// ─── Tablo ──────────────────────────────────────────────────────────────────

/**
 * Masaüstünde tablo (dikey çizgi yok, satırlar arasında ince ayraç), telefonda kart listesi.
 * `card` her satırın telefondaki kart içeriğini verir.
 */
export function DataTable<T>({
  rows,
  rowKey,
  columns,
  card,
}: {
  rows: T[];
  rowKey: (row: T) => string;
  columns: { key: string; header: ReactNode; cell: (row: T) => ReactNode; numeric?: boolean }[];
  card: (row: T) => ReactNode;
}) {
  return (
    <div className="cp-table-wrap">
      <table className="cp-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.numeric ? "is-num" : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => (
                <td key={c.key} className={c.numeric ? "is-num" : undefined}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="cp-cards">
        {rows.map((row) => (
          <li key={rowKey(row)} className="cp-card">
            {card(row)}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Yükleniyor ─────────────────────────────────────────────────────────────

export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="cp-skeleton cp-skeleton--row" />
      ))}
    </div>
  );
}

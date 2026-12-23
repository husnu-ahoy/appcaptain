import type { ReactNode } from "react";

/** Başlıklı kart içinde "etiket ........ değer" satırları. */
export function FactBox({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="cp-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="cp-admin-h">{title}</h2>
        {action}
      </div>
      <dl className="mt-4 space-y-3">{children}</dl>
    </section>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-gray-500">{label}</dt>
      <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export function LongFact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-gray-500">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

export function Stats({ items }: { items: { label: string; value: ReactNode; hint?: string }[] }) {
  return (
    <div className="cp-admin-stats mb-8">
      {items.map((s) => (
        <div key={s.label} className="cp-admin-stat">
          <div className="cp-admin-stat-label">{s.label}</div>
          <div className="cp-admin-stat-value">{s.value}</div>
          {s.hint ? <div className="cp-admin-stat-hint">{s.hint}</div> : null}
        </div>
      ))}
    </div>
  );
}

/** Tek serili çubuk grafik; her çubuğun değeri üzerine gelince ve ekran okuyucuda okunur. */
export function Bars({ title, points, format }: { title: string; points: { label: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(...points.map((p) => p.value), 1);
  return (
    <figure>
      <div role="img" aria-label={`${title}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(", ")}`} className="cp-admin-bars">
        {points.map((p, i) => (
          <div key={`${p.label}-${i}`} className="cp-admin-bar">
            <span className="cp-admin-bar-tip">
              {p.label}: {format(p.value)}
            </span>
            <i style={{ height: `${(p.value / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <figcaption className="cp-admin-stat-label mt-2 flex justify-between" aria-hidden>
        <span>{points[0]?.label}</span>
        <span>{points.length > 1 ? points[points.length - 1]?.label : null}</span>
      </figcaption>
    </figure>
  );
}

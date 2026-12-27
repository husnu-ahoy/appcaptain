import type { ReactNode } from "react";

export function LegalTitle({ title, updated }: { title: string; updated?: string }) {
  return (
    <>
      <h1 className="cp-title">{title}</h1>
      <p className="cp-legal-updated">
        Son güncelleme: {updated ?? "27 Aralık 2026"}
      </p>
    </>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cp-legal-section">
      <h2 className="cp-section-title">{title}</h2>
      <div className="cp-legal-body">{children}</div>
    </section>
  );
}

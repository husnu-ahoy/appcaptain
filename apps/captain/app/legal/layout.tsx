import Link from "next/link";
import type { ReactNode } from "react";
import { LegalHeader } from "../../components/layout/LegalHeader";

const LINKS = [
  { href: "/legal/terms", label: "Kullanım Koşulları" },
  { href: "/legal/privacy", label: "Gizlilik Politikası" },
  { href: "/legal/kvkk", label: "KVKK" },
  { href: "/legal/cookies", label: "Çerez Politikası" },
];

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="cp-shell">
      <LegalHeader />

      <main className="cp-main cp-container">
        <div className="cp-narrow">{children}</div>
      </main>

      <footer className="cp-footer">
        <div className="cp-footer-inner cp-container">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
          <span className="cp-footer-copy">
            © {new Date().getFullYear()} Ahoy Boat. Tüm hakları saklıdır.
          </span>
        </div>
      </footer>
    </div>
  );
}

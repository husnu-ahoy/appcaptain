import Link from "next/link";
import { AhoyLogo } from "@ahoy/ui";
import type { ReactNode } from "react";
import { TextLink } from "../../components/ds";

const LINKS = [
  { href: "/legal/terms", label: "Kullanım Koşulları" },
  { href: "/legal/privacy", label: "Gizlilik Politikası" },
  { href: "/legal/kvkk", label: "KVKK" },
  { href: "/legal/cookies", label: "Çerez Politikası" },
];

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="cp-shell">
      <header className="cp-header">
        <div className="cp-header-inner cp-container">
          <Link href="/" className="cp-logo">
            <AhoyLogo size={26} />
            <span className="cp-logo-tag">Kaptan</span>
          </Link>
          <div className="cp-header-actions">
            <TextLink href="/">Panele dön</TextLink>
          </div>
        </div>
      </header>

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

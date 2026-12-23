"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Protected } from "../protected";
import { CaptainTopNav, type SidebarKey } from "./CaptainNav";

const LEGAL_LINKS = [
  { href: "/yasal/kullanim-kosullari", label: "Kullanım Koşulları" },
  { href: "/yasal/gizlilik", label: "Gizlilik" },
  { href: "/yasal/kvkk", label: "KVKK" },
  { href: "/yasal/cerezler", label: "Çerezler" },
];

/**
 * Oturum açılmış panel iskeleti: üstte menü (mobilde çekmece), ortada içerik.
 * Sayfalar `<AppShell active="...">{içerik}</AppShell>` olarak render edilir.
 * Görünüm: app/ds.css (.cp-shell, .cp-container, .cp-footer).
 */
export function AppShell({
  active,
  children,
}: {
  active: SidebarKey;
  children: ReactNode;
}) {
  return (
    <Protected>
      <div className="cp-shell">
        <CaptainTopNav active={active} />
        <main className="cp-main cp-container">{children}</main>
        <footer className="cp-footer">
          <div className="cp-footer-inner cp-container">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href}>
                {l.label}
              </Link>
            ))}
            <span className="cp-footer-copy">© {new Date().getFullYear()} Ahoy Boat</span>
          </div>
        </footer>
      </div>
    </Protected>
  );
}

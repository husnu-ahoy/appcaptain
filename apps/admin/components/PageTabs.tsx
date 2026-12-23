"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminPermission } from "@ahoy/shared";
import { useAdminCan } from "../lib/admin-role";

export interface PageTab {
  href: string;
  label: string;
  exact?: boolean;
  permission?: AdminPermission;
}

/** Bir bölümün alt sayfaları (Finans, Kullanıcılar, Ayarlar …). */
export function PageTabs({ label, tabs }: { label: string; tabs: PageTab[] }) {
  const pathname = usePathname();
  const can = useAdminCan();
  const shown = tabs.filter((t) => !t.permission || can(t.permission));
  if (shown.length < 2) return null;
  return (
    <nav aria-label={label} className="cp-tabs cp-admin-tabs">
      {shown.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={(tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)) ? "page" : undefined}
          className="cp-tab"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

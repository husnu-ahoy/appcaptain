"use client";

/**
 * Admin panelinin çerçevesi, kaptan paneliyle aynı dilde: beyaz zemin, ince çizgiler, ince ikonlar.
 * Solda menü (dar ekranda çekmece), üstte bildirimler ve hesap menüsü.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AhoyLogo } from "@ahoy/ui";
import { Icon, type IconName } from "@ahoy/ui/panel";
import { adminCan, type AdminPermission } from "@ahoy/shared";
import { api } from "../lib/api";
import { ADMIN_ROLE_LABELS, useAdmin } from "../lib/admin-role";
import { useSignupFeed } from "../lib/signup-feed";
import { SignupBell } from "./SignupBell";

interface NavLinkItem {
  href: string;
  label: string;
  icon: IconName;
  exact?: boolean;
  /** Hidden from roles without it; the API refuses the page's data either way. */
  permission?: AdminPermission;
}

const NAV_GROUPS: { title: string | null; items: NavLinkItem[] }[] = [
  {
    title: null,
    items: [
      { href: "/", label: "Genel bakış", icon: "home", exact: true },
      { href: "/boats", label: "İlanlar", icon: "sailboat" },
      { href: "/calendar", label: "Takvim", icon: "calendar-days", permission: "bookings.read" },
      { href: "/reservations", label: "Rezervasyonlar", icon: "calendar-check", permission: "bookings.read" },
      { href: "/experiences", label: "Deneyimler", icon: "star" },
      { href: "/map", label: "Konumlar", icon: "map" },
    ],
  },
  {
    title: "Kişiler",
    items: [
      { href: "/signups", label: "Yeni kayıtlar", icon: "user-plus", permission: "users.read" },
      { href: "/subscribers", label: "Aboneler", icon: "mail-check", permission: "users.read" },
      { href: "/users", label: "Kullanıcılar", icon: "users", permission: "users.read" },
      { href: "/kyc", label: "Kimlik doğrulama", icon: "badge-check", permission: "kyc.read" },
      { href: "/support", label: "Destek", icon: "headphones", permission: "support.manage" },
      { href: "/reviews", label: "Yorumlar", icon: "messages-square", permission: "reviews.moderate" },
      { href: "/notifications", label: "E-posta gönder", icon: "mail", permission: "notifications.manage" },
    ],
  },
  {
    title: "Finans",
    items: [
      { href: "/finance", label: "Finans", icon: "wallet", permission: "finance.read" },
      { href: "/discounts", label: "İndirimler", icon: "percent", permission: "discounts.manage" },
    ],
  },
  {
    title: "İçerik",
    items: [
      { href: "/destinations", label: "Destinasyonlar", icon: "map-pin", permission: "content.manage" },
      { href: "/blog", label: "Blog", icon: "file-text", permission: "content.manage" },
      { href: "/brands", label: "Markalar", icon: "tags", permission: "catalogue.manage" },
      { href: "/brand-model-requests", label: "Marka talepleri", icon: "inbox", permission: "catalogue.manage" },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/settings/admins", label: "Yöneticiler", icon: "lock", permission: "admins.manage" },
      { href: "/audit-log", label: "İşlem kaydı", icon: "clipboard-list", permission: "audit.read" },
    ],
  },
];

function Logo() {
  return (
    <Link href="/" className="cp-logo" aria-label="Admin paneli ana sayfası">
      <AhoyLogo size={26} />
      <span className="cp-logo-tag">Admin</span>
    </Link>
  );
}

function Menu({ newSignups }: { newSignups: number }) {
  const pathname = usePathname();
  const role = useAdmin()?.role;
  // Until the role is known everything shows: the menu must not flicker for the usual case.
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !role || !item.permission || adminCan(role, item.permission)),
  })).filter((group) => group.items.length > 0);

  return (
    <nav aria-label="Admin menüsü" className="cp-drawer-nav">
      {groups.map((group, i) => (
        <div key={group.title ?? "main"} className="cp-admin-nav-group">
          {i > 0 ? <p className="cp-admin-nav-title">{group.title}</p> : null}
          {group.items.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={active ? "cp-drawer-link is-active" : "cp-drawer-link"}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {item.href === "/signups" && newSignups > 0 ? (
                  <span className="cp-count">
                    {newSignups > 99 ? "99+" : newSignups}
                    <span className="sr-only"> yeni</span>
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function AccountMenu() {
  const admin = useAdmin();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = admin?.fullName || admin?.email || "Yönetici";
  return (
    <div className="cp-pop" ref={ref}>
      <button type="button" aria-label="Hesap menüsü" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="cp-menu-pill">
        <Icon name="menu" className="cp-icon--sm" />
        <span className="cp-avatar">{name.charAt(0).toLocaleUpperCase("tr-TR")}</span>
      </button>
      {open ? (
        <div className="cp-menu">
          <div className="cp-menu-head">
            <p className="cp-menu-name cp-truncate">{name}</p>
            <p className="cp-menu-mail cp-truncate">
              {[admin?.email, admin ? (ADMIN_ROLE_LABELS[admin.role] ?? admin.role) : null].filter(Boolean).join(" · ")}
            </p>
          </div>
          {adminCan(admin?.role, "admins.manage") ? (
            <Link href="/settings/admins" className="cp-menu-item">
              <Icon name="lock" />
              Yöneticiler
            </Link>
          ) : null}
          <a href="https://www.ahoyboat.com" target="_blank" rel="noopener noreferrer" className="cp-menu-item">
            <Icon name="external-link" />
            Siteyi aç
          </a>
          <div className="cp-menu-sep" />
          <button type="button" onClick={() => void api.logout().finally(() => router.push("/login"))} className="cp-menu-item">
            <Icon name="log-out" />
            Çıkış yap
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const signups = useSignupFeed();

  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawer]);

  return (
    <div className="cp-shell cp-admin-shell">
      <aside className="cp-admin-side">
        <div className="cp-admin-side-head">
          <Logo />
        </div>
        <Menu newSignups={signups.newCount} />
      </aside>

      {drawer ? (
        <div className="cp-drawer" role="dialog" aria-modal="true" aria-label="Menü">
          <button type="button" aria-label="Menüyü kapat" className="cp-drawer-backdrop" onClick={() => setDrawer(false)} />
          <aside className="cp-drawer-panel">
            <div className="cp-drawer-head">
              <Logo />
              <button type="button" aria-label="Menüyü kapat" onClick={() => setDrawer(false)} className="cp-icon-btn">
                <Icon name="x" />
              </button>
            </div>
            <Menu newSignups={signups.newCount} />
          </aside>
        </div>
      ) : null}

      <div className="cp-admin-page">
        <header className="cp-header">
          <div className="cp-header-inner cp-admin-container">
            <button type="button" aria-label="Menüyü aç" onClick={() => setDrawer(true)} className="cp-icon-btn cp-admin-burger">
              <Icon name="menu" />
            </button>
            <span className="cp-admin-header-logo">
              <Logo />
            </span>
            <div className="cp-header-actions">
              <SignupBell {...signups} />
              <AccountMenu />
            </div>
          </div>
        </header>
        <main className="cp-main cp-admin-container">{children}</main>
      </div>
    </div>
  );
}

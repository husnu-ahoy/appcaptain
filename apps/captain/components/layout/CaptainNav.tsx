"use client";

/**
 * Kaptan panelinin üst menüsü: logo, ana sayfalar, "Tekne ekle", bildirimler ve
 * hesap menüsü. Mobilde menü, soldan açılan çekmecede gösterilir.
 */

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AhoyLogo, cn } from "@ahoy/ui";
import { BookingStatus } from "@ahoy/shared";
import { useAuth } from "../auth-provider";
import { Count, Icon, type IconName } from "../ds";
import { api, ApiError } from "../../lib/api";
import { useProfile } from "../../lib/hooks";
import {
  APP_LOCALES,
  persistLocale,
  readStoredLocale,
  type AppLocale,
} from "../../lib/locale";

export type SidebarKey =
  | "dashboard"
  | "messages"
  | "boats"
  | "experiences"
  | "calendar"
  | "bookings"
  | "discounts"
  | "payments"
  | "legal"
  | "profile"
  | "story"
  | "password";

interface NavLink {
  key: SidebarKey;
  label: string;
  href: string;
  icon: IconName;
}

const PRIMARY: NavLink[] = [
  { key: "dashboard", label: "Ana Sayfa", href: "/", icon: "home" },
  { key: "bookings", label: "Rezervasyonlar", href: "/rezervasyonlar", icon: "calendar-check" },
  { key: "calendar", label: "Takvim", href: "/takvim", icon: "calendar-days" },
  { key: "messages", label: "Mesajlar", href: "/mesajlar", icon: "messages-square" },
  { key: "boats", label: "Teknelerim", href: "/teknelerim", icon: "sailboat" },
  { key: "experiences", label: "Deneyimlerim", href: "/deneyimlerim", icon: "star" },
];

const SECONDARY: NavLink[] = [
  { key: "payments", label: "Ödemeler", href: "/odemeler", icon: "wallet" },
  { key: "discounts", label: "İndirimler", href: "/indirimler", icon: "percent" },
  { key: "story", label: "Misafir profilim", href: "/profil/tanitim", icon: "user-round" },
  { key: "profile", label: "Profil ayarları", href: "/profil", icon: "settings" },
  { key: "password", label: "Şifre değiştir", href: "/profil/sifre", icon: "lock" },
  { key: "legal", label: "Yasal", href: "/yasal", icon: "scale" },
];

const SUPPORT_MAIL = "mailto:destek@ahoyboat.com?subject=Ahoy%20Kaptan%20Destek";

/** Rozet sayıları; kritik değil, hatalar sessizce yok sayılır. */
function useNavCounts(enabled: boolean) {
  const { data: pendingBookings } = useQuery({
    queryKey: ["nav-pending-bookings"],
    queryFn: () =>
      api
        .listCaptainBookings({ status: BookingStatus.PENDING, limit: 1 })
        .then((r) => r.pendingCount),
    enabled,
    staleTime: 30_000,
  });
  // Başka bir sayfadayken de yeni mesaj fark edilsin: sekme açıkken yarım dakikada bir,
  // sekmeye dönünce hemen. (Mesajlar sayfası kendi hızlı yenilemesiyle bunu ayrıca tazeler.)
  const { data: unread } = useQuery({
    queryKey: ["header-guest-unread"],
    queryFn: () => api.guestUnreadCount(),
    enabled,
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  return { pendingBookings: pendingBookings ?? 0, unreadMessages: unread?.count ?? 0 };
}

function useDismiss(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return ref;
}

export function CaptainTopNav({ active }: { active: SidebarKey }) {
  const pathname = usePathname();
  const { user, isAuthenticated, signOut } = useAuth();
  const { data: profile, reload: reloadProfile } = useProfile(isAuthenticated);
  const { pendingBookings, unreadMessages } = useNavCounts(isAuthenticated);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState<"notifications" | "account" | null>(null);
  const [locale, setLocale] = useState<AppLocale>("tr");
  const [localeBusy, setLocaleBusy] = useState(false);
  const [localeError, setLocaleError] = useState<string | null>(null);

  const closeMenu = useCallback(() => setMenu(null), []);
  const notificationsRef = useDismiss(menu === "notifications", closeMenu);
  const accountRef = useDismiss(menu === "account", closeMenu);

  useEffect(() => {
    setDrawer(false);
    setMenu(null);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawer]);

  useEffect(() => {
    const initial = readStoredLocale();
    setLocale(initial);
    persistLocale(initial);
  }, []);

  useEffect(() => {
    if (profile?.language && (profile.language === "tr" || profile.language === "en")) {
      setLocale(profile.language);
      persistLocale(profile.language);
    }
  }, [profile?.language]);

  async function selectLocale(next: AppLocale) {
    setLocale(next);
    persistLocale(next);
    setLocaleError(null);

    // Profil eksikse yalnızca tarayıcıda saklanır (profil güncellemesi tüm alanları ister).
    if (
      !profile?.fullName ||
      !profile.phone ||
      !profile.companyName ||
      !profile.avatarUrl ||
      !profile.address ||
      !profile.language
    ) {
      return;
    }

    setLocaleBusy(true);
    try {
      await api.updateProfile({
        fullName: profile.fullName,
        phone: profile.phone,
        companyName: profile.companyName,
        avatarUrl: profile.avatarUrl,
        address: profile.address,
        language: next,
      });
      await reloadProfile();
    } catch (err) {
      setLocaleError(err instanceof ApiError ? err.message : "Dil kaydedilemedi");
    } finally {
      setLocaleBusy(false);
    }
  }

  const badgeFor = (key: SidebarKey) =>
    key === "bookings" ? pendingBookings : key === "messages" ? unreadMessages : 0;
  const displayName = profile?.fullName || user?.email || "Kaptan";
  const initial = displayName.charAt(0).toLocaleUpperCase("tr-TR");
  const notificationTotal = pendingBookings + unreadMessages;

  return (
    <>
      <header className="cp-header">
        <div className="cp-header-inner cp-container">
          <button
            type="button"
            aria-label="Menüyü aç"
            onClick={() => setDrawer(true)}
            className="cp-icon-btn cp-burger"
          >
            <Icon name="menu" />
          </button>

          <Link href="/" className="cp-logo" aria-label="Kaptan paneli ana sayfası">
            <AhoyLogo size={26} />
            <span className="cp-logo-tag">Kaptan</span>
          </Link>

          <nav aria-label="Ana menü" className="cp-nav">
            {PRIMARY.map((item) => {
              const on = active === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={cn("cp-nav-link", on && "is-active")}
                >
                  {item.label}
                  <Count value={badgeFor(item.key)} />
                </Link>
              );
            })}
          </nav>

          <div className="cp-header-actions">
            <Link href="/teknelerim/yeni" className="cp-btn cp-btn--secondary cp-header-add">
              <Icon name="plus" />
              Tekne ekle
            </Link>

            <div className="cp-pop" ref={notificationsRef}>
              <button
                type="button"
                aria-label="Bildirimler"
                aria-expanded={menu === "notifications"}
                onClick={() => setMenu((m) => (m === "notifications" ? null : "notifications"))}
                className="cp-icon-btn"
              >
                <Icon name="bell" />
                {notificationTotal > 0 ? (
                  <span aria-hidden className="cp-count">
                    {notificationTotal > 9 ? "9+" : notificationTotal}
                  </span>
                ) : null}
              </button>
              {menu === "notifications" ? (
                <div className="cp-menu">
                  <p className="cp-menu-title">Bildirimler</p>
                  {notificationTotal === 0 ? <p className="cp-menu-text">Yeni bildirim yok.</p> : null}
                  {pendingBookings > 0 ? (
                    <Link href="/rezervasyonlar" className="cp-menu-item">
                      <Icon name="calendar-check" />
                      <span>{pendingBookings} bekleyen rezervasyon talebi</span>
                    </Link>
                  ) : null}
                  {unreadMessages > 0 ? (
                    <Link href="/mesajlar" className="cp-menu-item">
                      <Icon name="messages-square" />
                      <span>{unreadMessages} okunmamış mesaj</span>
                    </Link>
                  ) : null}
                  <div className="cp-menu-sep" />
                  <Link href="/mesajlar" className="cp-menu-item">
                    <span className="cp-link">Mesajlara git</span>
                  </Link>
                </div>
              ) : null}
            </div>

            {isAuthenticated && user?.email ? (
              <div className="cp-pop" ref={accountRef}>
                <button
                  type="button"
                  aria-label="Hesap menüsü"
                  aria-expanded={menu === "account"}
                  onClick={() => setMenu((m) => (m === "account" ? null : "account"))}
                  className="cp-menu-pill"
                >
                  <Icon name="menu" className="cp-icon--sm" />
                  <span className="cp-avatar">{initial}</span>
                </button>
                {menu === "account" ? (
                  <div className="cp-menu">
                    <div className="cp-menu-head">
                      <p className="cp-menu-name cp-truncate">{displayName}</p>
                      <p className="cp-menu-mail cp-truncate">{user.email}</p>
                    </div>
                    {SECONDARY.map((item) => (
                      <Link key={item.key} href={item.href} className="cp-menu-item">
                        <Icon name={item.icon} />
                        {item.label}
                      </Link>
                    ))}
                    <a href={SUPPORT_MAIL} className="cp-menu-item">
                      <Icon name="circle-help" />
                      Destek ekibine yaz
                    </a>
                    <div className="cp-menu-sep" />
                    <div className="cp-menu-row">
                      <span>Dil</span>
                      <div className="cp-seg">
                        {APP_LOCALES.map((l) => (
                          <button
                            key={l.value}
                            type="button"
                            disabled={localeBusy}
                            aria-pressed={locale === l.value}
                            onClick={() => void selectLocale(l.value)}
                          >
                            {l.short}
                          </button>
                        ))}
                      </div>
                    </div>
                    {localeError ? <p className="cp-menu-error">{localeError}</p> : null}
                    <div className="cp-menu-sep" />
                    <button type="button" onClick={() => void signOut()} className="cp-menu-item">
                      <Icon name="log-out" />
                      Çıkış yap
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <Link href="/giris" className="cp-btn cp-btn--primary">
                Giriş yap
              </Link>
            )}
          </div>
        </div>
      </header>

      {drawer ? (
        <div className="cp-drawer" role="dialog" aria-modal="true" aria-label="Menü">
          <button
            type="button"
            aria-label="Menüyü kapat"
            className="cp-drawer-backdrop"
            onClick={() => setDrawer(false)}
          />
          <aside className="cp-drawer-panel">
            <div className="cp-drawer-head">
              <span className="cp-logo">
                <AhoyLogo size={26} />
                <span className="cp-logo-tag">Kaptan</span>
              </span>
              <button
                type="button"
                aria-label="Menüyü kapat"
                onClick={() => setDrawer(false)}
                className="cp-icon-btn"
              >
                <Icon name="x" />
              </button>
            </div>
            <nav aria-label="Menü" className="cp-drawer-nav">
              {PRIMARY.map((item) => (
                <DrawerLink key={item.key} item={item} active={active === item.key} badge={badgeFor(item.key)} />
              ))}
              <div className="cp-drawer-sep" />
              {SECONDARY.map((item) => (
                <DrawerLink key={item.key} item={item} active={active === item.key} />
              ))}
              <a href={SUPPORT_MAIL} className="cp-drawer-link">
                <Icon name="circle-help" />
                <span>Destek ekibine yaz</span>
              </a>
            </nav>
            <div className="cp-drawer-foot">
              <Link href="/teknelerim/yeni" className="cp-btn cp-btn--primary cp-btn--lg cp-btn--block">
                <Icon name="plus" />
                Tekne ekle
              </Link>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="cp-btn cp-btn--secondary cp-btn--lg cp-btn--block"
                >
                  <Icon name="log-out" />
                  Çıkış yap
                </button>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

function DrawerLink({ item, active, badge = 0 }: { item: NavLink; active: boolean; badge?: number }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn("cp-drawer-link", active && "is-active")}
    >
      <Icon name={item.icon} />
      <span>{item.label}</span>
      <Count value={badge} />
    </Link>
  );
}

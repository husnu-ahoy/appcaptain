"use client";

import { useEffect, useState } from "react";
import { api, CAPTAIN_MANAGER_ROLES } from "./api";

export const ADMIN_ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Süper Admin",
  ADMIN: "Admin",
  MODERATOR: "Moderatör",
  SUPPORT: "Destek",
};

export interface CaptainManagerAccess {
  /** The signed-in admin's role; null while loading or when it could not be read. */
  role: string | null;
  /** May open captain accounts and add boats on a captain's behalf; null while loading. */
  canManage: boolean | null;
}

/** Whether the signed-in admin may open captain accounts and add boats for captains. */
export function useCaptainManager(): CaptainManagerAccess {
  const [access, setAccess] = useState<CaptainManagerAccess>({ role: null, canManage: null });
  useEffect(() => {
    let alive = true;
    api
      .me()
      .then(({ admin }) => {
        if (alive) setAccess({ role: admin.role, canManage: CAPTAIN_MANAGER_ROLES.includes(admin.role) });
      })
      .catch(() => {
        if (alive) setAccess({ role: null, canManage: false });
      });
    return () => {
      alive = false;
    };
  }, []);
  return access;
}

/**
 * Shown where the captain tools would be, instead of hiding them, so an admin
 * whose role is too low (new admins start as Moderatör) sees why.
 */
export function captainManagerNotice(role: string | null): string {
  const current = role ? (ADMIN_ROLE_LABELS[role] ?? role) : null;
  return (
    "Kaptan hesabı açmak ve kaptan adına tekne eklemek için Admin veya Süper Admin yetkisi gerekiyor" +
    (current ? ` (senin yetkin: ${current})` : "") +
    ". Yetkiyi bir Süper Admin, Ayarlar → Yöneticiler sayfasından değiştirebilir."
  );
}

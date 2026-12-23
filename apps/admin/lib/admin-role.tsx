"use client";

import { createContext, useContext } from "react";
import { adminCan, type AdminPermission } from "@ahoy/shared";
import { CAPTAIN_MANAGER_ROLES } from "./api";

export const ADMIN_ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Süper Admin",
  ADMIN: "Admin",
  MODERATOR: "Moderatör",
  SUPPORT: "Destek",
};

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

/** The signed-in admin, read once per navigation by AdminAppLayout; null until known. */
export const AdminContext = createContext<AdminUser | null>(null);

export const useAdmin = () => useContext(AdminContext);

/**
 * Whether the signed-in admin's role allows something. Same table as the API, which has the last
 * word: this only keeps buttons that would be refused off the page. False until the role is known.
 */
export function useAdminCan(): (permission: AdminPermission) => boolean {
  const admin = useAdmin();
  return (permission) => adminCan(admin?.role, permission);
}

export interface CaptainManagerAccess {
  /** The signed-in admin's role; null while loading or when it could not be read. */
  role: string | null;
  /** May open captain accounts and add boats on a captain's behalf; null while loading. */
  canManage: boolean | null;
}

/** Whether the signed-in admin may open captain accounts and add boats for captains. */
export function useCaptainManager(): CaptainManagerAccess {
  const admin = useAdmin();
  return { role: admin?.role ?? null, canManage: admin ? CAPTAIN_MANAGER_ROLES.includes(admin.role) : null };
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
    ". Yetkiyi bir Süper Admin, Yöneticiler sayfasından değiştirebilir."
  );
}

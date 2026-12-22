import type { AdminRole } from "./enums";

/**
 * What each admin-panel role may do (least privilege, security audit A-06).
 * One table for both sides: the API enforces it on every /admin route
 * (`app.requireAdminPermission`), the panel only uses it to hide what would be
 * refused anyway. Hiding a menu entry is never the protection.
 *
 * SUPER_ADMIN: everything, including money movements, admin accounts and deletes.
 * ADMIN:       day-to-day management, finance reports, content, captain accounts.
 * MODERATOR:   reviews listings, experiences, guest reviews and the brand catalogue.
 * SUPPORT:     answers tickets; reads users and bookings to do so.
 */
const S: AdminRole = "SUPER_ADMIN";
const A: AdminRole = "ADMIN";
const M: AdminRole = "MODERATOR";
const H: AdminRole = "SUPPORT";

export const ADMIN_PERMISSIONS = {
  "dashboard.view": [S, A, M, H],
  "listings.read": [S, A, M, H],
  "listings.moderate": [S, A, M],
  "listings.pricing": [S, A],
  "listings.delete": [S],
  "documents.read": [S, A, M],
  "experiences.read": [S, A, M, H],
  "experiences.moderate": [S, A, M],
  "catalogue.manage": [S, A, M],
  "reviews.moderate": [S, A, M],
  "reviews.delete": [S],
  "users.read": [S, A, H],
  "users.manage": [S],
  "bookings.read": [S, A, H],
  "bookings.cancel": [S, A],
  "support.manage": [S, A, H],
  "kyc.read": [S, A],
  "kyc.manage": [S],
  "finance.read": [S, A],
  "finance.manage": [S],
  "discounts.manage": [S, A],
  "content.manage": [S, A],
  "captains.manage": [S, A],
  "notifications.manage": [S, A],
  "notifications.send": [S],
  "settings.read": [S, A],
  "settings.manage": [S],
  "audit.read": [S],
  "admins.manage": [S],
} as const satisfies Record<string, readonly AdminRole[]>;

export type AdminPermission = keyof typeof ADMIN_PERMISSIONS;

/** Unknown roles and unknown permissions are refused. */
export function adminCan(role: string | null | undefined, permission: AdminPermission): boolean {
  if (!role) return false;
  const roles: readonly string[] | undefined = Object.hasOwn(ADMIN_PERMISSIONS, permission)
    ? ADMIN_PERMISSIONS[permission]
    : undefined;
  return roles?.includes(role) ?? false;
}

import type { FastifyInstance } from "fastify";
import { adminAuthRoutes } from "./auth/admin-auth.controller.js";
import { adminBoatsRoutes } from "./boats/admin-boats.controller.js";
import { adminExperiencesRoutes } from "./experiences/admin-experiences.controller.js";
import { adminUsersRoutes } from "./users/admin-users.controller.js";
import { adminDashboardRoutes } from "./dashboard/admin-dashboard.controller.js";
import { adminReservationsRoutes } from "./reservations/admin-reservations.controller.js";
import { adminFinanceRoutes } from "./finance/admin-finance.controller.js";
import { adminNotificationsRoutes } from "./notifications/admin-notifications.controller.js";
import { adminSettingsRoutes } from "./settings/admin-settings.controller.js";
import { adminReviewsRoutes } from "./reviews/admin-reviews.controller.js";
import { adminAuditLogRoutes } from "./audit-log/admin-audit-log.controller.js";
import { adminSupportRoutes } from "./support/admin-support.controller.js";
import { adminReportsRoutes } from "./reports/admin-reports.controller.js";
import { adminAdminsRoutes } from "./admins/admin-admins.controller.js";
import { adminKycRoutes } from "./kyc/admin-kyc.controller.js";
import { adminMapRoutes } from "./map/admin-map.controller.js";
import { adminCaptainsRoutes } from "./captains/admin-captains.controller.js";
import { adminCaptainBoatRoutes } from "./captains/admin-captain-boats.controller.js";
import { adminDestinationsRoutes } from "./destinations/admin-destinations.controller.js";
import { adminBlogRoutes } from "./blog/admin-blog.controller.js";
import { adminCalendarRoutes } from "./calendar/admin-calendar.controller.js";
import { adminTranslationsRoutes } from "../translations/index.js";
import { adminSignupsRoutes } from "./signups/admin-signups.controller.js";
import { adminSubscribersRoutes } from "./subscribers/admin-subscribers.controller.js";

export async function adminModule(app: FastifyInstance) {
  await app.register(adminAuthRoutes, { prefix: "/admin" });
  await app.register(adminDashboardRoutes, { prefix: "/admin" });
  await app.register(adminBoatsRoutes, { prefix: "/admin" });
  await app.register(adminExperiencesRoutes, { prefix: "/admin" });
  await app.register(adminTranslationsRoutes, { prefix: "/admin" });
  await app.register(adminUsersRoutes, { prefix: "/admin" });
  await app.register(adminReservationsRoutes, { prefix: "/admin" });
  await app.register(adminFinanceRoutes, { prefix: "/admin" });
  await app.register(adminNotificationsRoutes, { prefix: "/admin" });
  await app.register(adminSettingsRoutes, { prefix: "/admin" });
  await app.register(adminReviewsRoutes, { prefix: "/admin" });
  await app.register(adminAuditLogRoutes, { prefix: "/admin" });
  await app.register(adminSupportRoutes, { prefix: "/admin" });
  await app.register(adminReportsRoutes, { prefix: "/admin" });
  await app.register(adminAdminsRoutes, { prefix: "/admin" });
  await app.register(adminKycRoutes, { prefix: "/admin" });
  await app.register(adminMapRoutes, { prefix: "/admin" });
  // Captain accounts opened by the team, and the boat wizard on their behalf.
  await app.register(adminCaptainsRoutes, { prefix: "/admin" });
  await app.register(adminCaptainBoatRoutes, { prefix: "/admin/onboarding" });
  // Destinations: their pages, areas and the homepage lists.
  await app.register(adminDestinationsRoutes, { prefix: "/admin" });
  // Blog posts ("Deniz Rehberi"): texts, covers, images and draft previews.
  await app.register(adminBlogRoutes, { prefix: "/admin" });
  // Boat calendars: all bookings by month, closed days and day prices of one boat.
  await app.register(adminCalendarRoutes, { prefix: "/admin" });
  // New boat owners and affiliates: the "Yeni kayıtlar" page and the bell.
  await app.register(adminSignupsRoutes, { prefix: "/admin" });
  // Newsletter and app-launch e-mail lists.
  await app.register(adminSubscribersRoutes, { prefix: "/admin" });
}

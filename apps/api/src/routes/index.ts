import type { FastifyInstance } from "fastify";
import { healthRoutes } from "./health.js";
import { captainAuthModule } from "../modules/auth-captain/index.js";
import { boatOnboardingModule } from "../modules/boat-onboarding/index.js";
import { profileModule } from "../modules/profile/index.js";
import { accountDeletionCronRoutes } from "../modules/profile/controllers/account-deletion.controller.js";
import { messagingModule } from "../modules/messaging/index.js";
import { experiencesModule } from "../modules/experiences/index.js";
import { boatBrandsModule } from "../modules/boat-brands/index.js";
import { discountsModule } from "../modules/discounts/index.js";
import { bookingsModule } from "../modules/bookings/index.js";
import { bookingCalendarModule } from "../modules/booking-calendar/index.js";
import { guestMessagingModule } from "../modules/guest-messaging/index.js";
import { pushModule } from "../modules/push/index.js";
import { paymentsModule } from "../modules/payments/index.js";
import { adminModule } from "../modules/admin/index.js";
import { publicModule } from "../modules/public/index.js";
import { chatModule } from "../modules/chat/index.js";
import { subscribeModule } from "../modules/subscribe/index.js";
import { giftCardModule } from "../modules/gift-card/index.js";
import { affiliateModule } from "../modules/affiliate/index.js";
import { translationCronRoutes } from "../modules/translations/index.js";
import { calendarCronRoutes, calendarSettingsRoutes } from "../modules/calendar-invites/index.js";
import { env } from "../config/env.js";
import { captainUrl, linksLookLocal, webUrl } from "../lib/mail/links.js";
import { logMailConfig } from "../lib/mail/send.js";

export async function registerRoutes(app: FastifyInstance) {
  await app.register(healthRoutes);
  await app.register(publicModule, { prefix: "/api/v1" });
  await app.register(chatModule, { prefix: "/api/v1" });
  await app.register(subscribeModule, { prefix: "/api/v1" });
  await app.register(giftCardModule, { prefix: "/api/v1" });
  await app.register(affiliateModule, { prefix: "/api/v1" });
  await app.register(captainAuthModule, { prefix: "/api/v1" });
  await app.register(profileModule, { prefix: "/api/v1" });
  await app.register(boatOnboardingModule, { prefix: "/api/v1" });
  await app.register(messagingModule, { prefix: "/api/v1" });
  await app.register(experiencesModule, { prefix: "/api/v1" });
  await app.register(boatBrandsModule, { prefix: "/api/v1" });
  await app.register(discountsModule, { prefix: "/api/v1" });
  await app.register(bookingsModule, { prefix: "/api/v1" });
  await app.register(bookingCalendarModule, { prefix: "/api/v1" });
  await app.register(guestMessagingModule, { prefix: "/api/v1" });
  await app.register(pushModule, { prefix: "/api/v1" });
  await app.register(paymentsModule, { prefix: "/api/v1" });
  await app.register(adminModule, { prefix: "/api/v1" });
  await app.register(calendarSettingsRoutes, { prefix: "/api/v1" });
  await app.register(translationCronRoutes, { prefix: "/api/v1" });
  await app.register(calendarCronRoutes, { prefix: "/api/v1" });
  await app.register(accountDeletionCronRoutes, { prefix: "/api/v1" });
  // TODO: reservations, reviews, payouts

  const deployed = env.NODE_ENV === "production" || process.env.VERCEL === "1";
  logMailConfig(app.log, deployed, { web: webUrl(), captain: captainUrl(), local: linksLookLocal() });
}

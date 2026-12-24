import type { FastifyInstance } from "fastify";
import { calendarEmailSchema, calendarEmailVerifySchema, calendarEnabledSchema } from "@ahoy/shared";
import { assertCron } from "../../lib/cron.js";
import { parseDetailed } from "../../lib/validate.js";
import { sweepCalendar } from "./calendar.service.js";
import { settleBookings } from "../bookings/services/lifecycle.service.js";
import * as settings from "./settings.service.js";

/** The captain's calendar settings (profile page). */
export async function calendarSettingsRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  app.get("/profile/me/calendar", async (req) => settings.getCalendarSettings(req.authUser!.id));

  app.patch("/profile/me/calendar", async (req) =>
    settings.setCalendarEnabled(req.authUser!.id, parseDetailed(calendarEnabledSchema, req.body).enabled)
  );

  app.post("/profile/me/calendar/email", async (req) =>
    settings.startCalendarEmail(req.authUser!.id, parseDetailed(calendarEmailSchema, req.body).email)
  );

  app.post("/profile/me/calendar/email/verify", async (req) => {
    const { ticket, code } = parseDetailed(calendarEmailVerifySchema, req.body);
    return settings.verifyCalendarEmail(req.authUser!.id, ticket, code);
  });

  app.delete("/profile/me/calendar/email", async (req) => settings.clearCalendarEmail(req.authUser!.id));
}

/**
 * Once a day (vercel.json crons): overdue requests and finished tours are closed,
 * then invitations that failed or never started are tried again.
 */
export async function calendarCronRoutes(app: FastifyInstance) {
  app.get("/cron/calendar", async (req) => {
    assertCron(req);
    const bookings = await settleBookings({}, 100);
    return { bookings, ...(await sweepCalendar(30, req.log)) };
  });
}

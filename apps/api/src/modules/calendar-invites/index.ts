import type { FastifyInstance } from "fastify";
import { calendarEmailSchema, calendarEmailVerifySchema, calendarEnabledSchema } from "@ahoy/shared";
import { assertCron } from "../../lib/cron.js";
import { parseDetailed } from "../../lib/validate.js";
import { sweepCalendar } from "./calendar.service.js";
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

/** Daily clean-up of invitations that failed or never started (vercel.json crons). */
export async function calendarCronRoutes(app: FastifyInstance) {
  app.get("/cron/calendar", async (req) => {
    assertCron(req);
    return sweepCalendar(30, req.log);
  });
}

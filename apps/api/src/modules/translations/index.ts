import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Prisma } from "@ahoy/database";
import { isTranslationLocale, TRANSLATION_LIMITS, type AdminPermission, type TranslationLocale } from "@ahoy/shared";
import { env } from "../../config/env.js";
import { badRequest, HttpError } from "../../lib/errors.js";
import { parseTyped } from "../../lib/validate.js";
import { createAuditLog } from "../admin/audit.js";
import * as service from "./translation.service.js";
import type { ListingKind, ListingRef } from "./translation.service.js";

const saveSchema = z.object({
  fields: z.record(z.string().max(80), z.string().trim().min(1, "Metin boş olamaz").max(TRANSLATION_LIMITS.field).nullable()),
});

function localeOf(req: FastifyRequest): TranslationLocale {
  const { locale } = req.params as { locale: string };
  if (!isTranslationLocale(locale)) throw badRequest("Bu dil desteklenmiyor.");
  return locale;
}

const TYPES: Array<{ path: string; kind: ListingKind; target: string; read: AdminPermission; write: AdminPermission }> = [
  { path: "boats", kind: "BOAT", target: "Boat", read: "listings.read", write: "listings.moderate" },
  { path: "experiences", kind: "EXPERIENCE", target: "Experience", read: "experiences.read", write: "experiences.moderate" },
];

/** The translation card of a boat or an experience in the admin panel. */
export async function adminTranslationsRoutes(app: FastifyInstance) {
  for (const { path, kind, target, read, write } of TYPES) {
    const ref = (req: FastifyRequest): ListingRef => {
      const { id } = req.params as { id: string };
      if (kind === "EXPERIENCE" && !z.string().uuid().safeParse(id).success) throw badRequest("Geçersiz deneyim.");
      return { kind, id };
    };
    const audit = (req: FastifyRequest, action: string, targetId: string, metadata: Prisma.InputJsonObject) =>
      createAuditLog({ adminId: req.adminUser!.id, action, targetType: target, targetId, metadata, ip: req.ip });

    app.get(`/${path}/:id/translations/:locale`, { onRequest: [app.requireAdminPermission(read)] }, async (req) =>
      service.getTranslationView(ref(req), localeOf(req))
    );

    app.put(`/${path}/:id/translations/:locale`, { onRequest: [app.requireAdminPermission(write)] }, async (req) => {
      const locale = localeOf(req);
      const { fields } = parseTyped(saveSchema, req.body);
      await service.saveTranslation(ref(req), locale, fields);
      await audit(req, "TRANSLATION_EDITED", ref(req).id, { locale, fields: Object.keys(fields) });
      return service.getTranslationView(ref(req), locale);
    });

    app.post(`/${path}/:id/translations/:locale/run`, { onRequest: [app.requireAdminPermission(write)] }, async (req) => {
      const locale = localeOf(req);
      const result = await service.translateNow(ref(req), locale, req.log);
      await audit(req, "TRANSLATION_REQUESTED", ref(req).id, { locale, result });
      return { result, translation: await service.getTranslationView(ref(req), locale) };
    });

    app.get(`/translations/${path}/:locale/missing`, { onRequest: [app.requireAdminPermission(read)] }, async (req) => ({
      missing: await service.countMissing(kind, localeOf(req)),
    }));

    app.post(`/translations/${path}/:locale/missing`, { onRequest: [app.requireAdminPermission(write)] }, async (req) => {
      const locale = localeOf(req);
      const result = await service.translateMissing(kind, locale, req.log);
      await audit(req, "TRANSLATION_BULK_REQUESTED", path, { locale, ...result });
      return result;
    });
  }
}

/** Daily clean-up, called by Vercel Cron with the project's CRON_SECRET (vercel.json). */
export async function translationCronRoutes(app: FastifyInstance) {
  app.get("/cron/translations", async (req) => {
    const expected = Buffer.from(`Bearer ${env.CRON_SECRET ?? ""}`);
    const given = Buffer.from(req.headers.authorization ?? "");
    if (!env.CRON_SECRET || given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new HttpError(401, "Unauthorized", "UNAUTHORIZED");
    }
    return service.sweepTranslations(6, req.log);
  });
}

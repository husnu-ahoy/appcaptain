import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { Prisma, prisma } from "@ahoy/database";
import { boatStartLocationSchema, createBoatSchema, type BoatStartLocation } from "@ahoy/shared";
import { createAuditLog } from "../audit.js";
import { badRequest, conflict, HttpError, notFound } from "../../../lib/errors.js";
import { parseDetailed } from "../../../lib/validate.js";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { sendCaptainInvite } from "../../auth-captain/services/captain-invite.service.js";
import * as onboarding from "../../boat-onboarding/services/onboarding.service.js";
import * as destinations from "../../destinations/destination.service.js";
import { requireCaptainManager } from "./access.js";

/**
 * Captain accounts opened by the Ahoy team:
 *   POST  /admin/captains                 open an account (no password yet)
 *   PATCH /admin/captains/:id             fix contact details (e-mail only before activation)
 *   GET   /admin/captains/:id/account     activation state, last invitation, last sign-in
 *   POST  /admin/captains/:id/invite      mail the "hesabın hazır, şifreni belirle" e-mail
 *   POST  /admin/captains/:id/boats       start a boat listing on the captain's behalf
 * The boat wizard itself runs on /admin/onboarding/... (admin-captain-boats.controller.ts).
 */

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

/** "" from an empty form field means "not given". */
const optionalText = (min: number, max: number, message: string) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().min(min, message).max(max).optional()
  );

const email = z.string().trim().toLowerCase().email("Geçerli bir e-posta gir").max(254);

const captainFields = {
  fullName: z.string().trim().min(2, "Ad soyad en az 2 karakter olmalı").max(120),
  email,
  phone: optionalText(6, 40, "Telefon numarası en az 6 karakter olmalı"),
  companyName: optionalText(2, 160, "Firma adı en az 2 karakter olmalı"),
  address: optionalText(3, 300, "Adres en az 3 karakter olmalı"),
  language: z.enum(["tr", "en"]).default("tr"),
};

const createCaptainSchema = z.object(captainFields);
const updateCaptainSchema = z
  .object({ ...captainFields, language: z.enum(["tr", "en"]) })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Değiştirilecek bir alan yok" });
const inviteSchema = z.object({ note: optionalText(1, 1000, "Not boş olamaz") });

// A slip of the finger should not mail a captain ten times.
const invitePerCaptain = new RateLimiter("admin-captain-invite:captain", [{ limit: 5, ms: 60 * 60 * 1000 }]);

const PROFILE_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  companyName: true,
  address: true,
  language: true,
  role: true,
  isVerified: true,
  createdAt: true,
} as const;

const createCaptainBoatSchema = createBoatSchema.extend({ location: boatStartLocationSchema.optional() });

/** The captain's saved address as a place, when it names one of our published destinations. */
async function placeOfCaptain(address: string | null): Promise<BoatStartLocation | null> {
  const found = address ? await destinations.findByAddress(address) : null;
  if (!found) return null;
  const around = (found.subtitle ?? "").replace(/\s*\([^)]*\)\s*/g, " ").split(",").map((s) => s.trim()).filter(Boolean);
  return {
    latitude: found.centerLat,
    longitude: found.centerLng,
    address: address!,
    marina: found.kind === "MARINA" ? found.name : null,
    city: around.length > 1 ? around[0] : found.kind === "MARINA" ? null : found.name,
    region: around.at(-1) ?? null,
    country: "Türkiye",
  };
}

async function loadCaptain(id: string) {
  const profile = await prisma.profile.findUnique({
    where: { id },
    select: { ...PROFILE_SELECT, passwordHash: true },
  });
  if (!profile) throw notFound("Kaptan bulunamadı");
  if (profile.role !== "OWNER") throw badRequest("Bu hesap bir kaptan hesabı değil");
  const { passwordHash, ...rest } = profile;
  return { profile: rest, activated: !!passwordHash };
}

async function assertEmailFree(address: string, exceptId?: string) {
  const existing = await prisma.profile.findUnique({ where: { email: address }, select: { id: true, role: true } });
  if (existing && existing.id !== exceptId) {
    const err = conflict(
      existing.role === "OWNER"
        ? "Bu e-posta adresiyle kayıtlı bir kaptan zaten var."
        : "Bu e-posta adresiyle kayıtlı başka bir hesap var."
    ) as HttpError & { details?: unknown };
    err.details = { existingId: existing.role === "OWNER" ? existing.id : undefined, role: existing.role };
    throw err;
  }
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

export async function adminCaptainsRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAdminAuth);
  app.addHook("onRequest", requireCaptainManager);

  app.post("/captains", async (req, reply) => {
    const body = parseDetailed(createCaptainSchema, req.body);
    await assertEmailFree(body.email);
    let created;
    try {
      created = await prisma.profile.create({
        data: {
          email: body.email,
          fullName: body.fullName,
          phone: body.phone ?? null,
          companyName: body.companyName ?? null,
          address: body.address ?? null,
          language: body.language,
          role: "OWNER",
          isVerified: true,
          // No password: the captain sets it from the invitation e-mail.
          passwordHash: null,
        },
        select: PROFILE_SELECT,
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict("Bu e-posta adresiyle kayıtlı bir hesap var.");
      throw err;
    }

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "CAPTAIN_CREATED",
      targetType: "Profile",
      targetId: created.id,
      metadata: { email: created.email, fullName: created.fullName },
      ip: req.ip,
    });
    return reply.code(201).send({ profile: created, activated: false });
  });

  app.patch("/captains/:id", async (req) => {
    const id = idParam(req);
    const body = parseDetailed(updateCaptainSchema, req.body);
    const { profile, activated } = await loadCaptain(id);

    const emailChanged = body.email !== undefined && body.email !== profile.email;
    if (emailChanged) {
      if (activated) {
        throw conflict("Kaptan hesabını etkinleştirdi; giriş e-postası artık yalnızca kaptanın isteğiyle değiştirilebilir.");
      }
      await assertEmailFree(body.email!, id);
    }

    let updated;
    try {
      updated = await prisma.profile.update({
        where: { id },
        data: {
          ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
          ...(emailChanged ? { email: body.email } : {}),
          ...("phone" in body ? { phone: body.phone ?? null } : {}),
          ...("companyName" in body ? { companyName: body.companyName ?? null } : {}),
          ...("address" in body ? { address: body.address ?? null } : {}),
          ...(body.language !== undefined ? { language: body.language } : {}),
        },
        select: PROFILE_SELECT,
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict("Bu e-posta adresiyle kayıtlı bir hesap var.");
      throw err;
    }

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "CAPTAIN_UPDATED",
      targetType: "Profile",
      targetId: id,
      metadata: {
        fields: Object.keys(body),
        ...(emailChanged ? { emailFrom: profile.email, emailTo: updated.email } : {}),
      },
      ip: req.ip,
    });
    return { profile: updated, activated };
  });

  app.get("/captains/:id/account", async (req) => {
    const id = idParam(req);
    const { profile, activated } = await loadCaptain(id);
    const [lastInvite, lastSession] = await Promise.all([
      prisma.auditLog.findFirst({
        where: { targetType: "Profile", targetId: id, action: "CAPTAIN_INVITE_SENT" },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, metadata: true, admin: { select: { fullName: true, email: true } } },
      }),
      prisma.refreshToken.findFirst({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
    ]);
    const meta = (lastInvite?.metadata ?? {}) as { emailSent?: unknown; expiresAt?: unknown };
    return {
      activated,
      suspended: !profile.isVerified,
      canInvite: !activated && profile.isVerified && !!profile.email,
      lastInvite: lastInvite
        ? {
            sentAt: lastInvite.createdAt,
            by: lastInvite.admin.fullName || lastInvite.admin.email,
            emailSent: meta.emailSent === true,
            expiresAt: typeof meta.expiresAt === "string" ? meta.expiresAt : null,
          }
        : null,
      lastSessionAt: lastSession?.createdAt ?? null,
    };
  });

  app.post("/captains/:id/invite", async (req, reply) => {
    const id = idParam(req);
    const { note } = parseDetailed(inviteSchema, req.body ?? {});
    const { profile, activated } = await loadCaptain(id);
    if (activated) throw conflict("Kaptan hesabını zaten etkinleştirmiş; şifresini kendisi belirledi.");
    if (!profile.isVerified) throw conflict("Hesap askıda. Davet göndermeden önce askıyı kaldır.");
    const verdict = await invitePerCaptain.hit(id);
    if (!verdict.ok) {
      reply.header("retry-after", String(Math.ceil(verdict.retryAfterMs / 1000)));
      throw new HttpError(429, "Bu kaptana son bir saatte çok sayıda davet gönderildi. Biraz sonra tekrar dene.", "RATE_LIMITED");
    }

    const result = await sendCaptainInvite(id, { reason: "team", note, log: req.log });
    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "CAPTAIN_INVITE_SENT",
      targetType: "Profile",
      targetId: id,
      metadata: { email: profile.email, emailSent: result.emailSent, expiresAt: result.expiresAt, withNote: !!note },
      ip: req.ip,
    });
    return result;
  });

  app.post("/captains/:id/boats", async (req, reply) => {
    const id = idParam(req);
    // Region first, as in the captain panel: it decides which listing flow opens.
    const { market, location } = parseDetailed(createCaptainBoatSchema, req.body ?? {});
    const { profile } = await loadCaptain(id);
    let boat = await onboarding.createDraft(id, market);
    // The boat starts where the captain is; the draft stands even when that cannot be filled in.
    try {
      const place = location ?? (await placeOfCaptain(profile.address));
      if (place) boat = await onboarding.prefillLocation(boat.id, place);
    } catch (err) {
      req.log.warn({ err, boatId: boat.id }, "captain boat: location not prefilled");
    }
    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "BOAT_CREATED_FOR_CAPTAIN",
      targetType: "Boat",
      targetId: boat.id,
      metadata: { ownerId: id, market: market ?? null },
      ip: req.ip,
    });
    return reply.code(201).send(boat);
  });
}

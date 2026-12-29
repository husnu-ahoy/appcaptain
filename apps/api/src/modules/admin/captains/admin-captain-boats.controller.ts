import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { BoatBrandCategory, createBrandModelRequestSchema, type CreateBrandModelRequestInput } from "@ahoy/shared";
import { boatRepository, prisma } from "@ahoy/database";
import { createAuditLog } from "../audit.js";
import { assertOwnerActive } from "../deleted-owner.js";
import { badRequest, conflict, notFound } from "../../../lib/errors.js";
import { assertPublishable } from "../../../lib/publish-gate.js";
import { parseDetailed } from "../../../lib/validate.js";
import {
  registerBoatMediaRoutes,
  registerBoatStepRoutes,
  type BoatAccess,
} from "../../boat-onboarding/controllers/boat-steps.routes.js";
import * as onboarding from "../../boat-onboarding/services/onboarding.service.js";
import * as brands from "../../boat-brands/services/boat-brand.service.js";
import { pushListing } from "../../push/push.service.js";
import { translateApproved } from "../../translations/translation.service.js";
import { requireCaptainManager } from "./access.js";

/**
 * The captain's boat wizard, for the Ahoy team: mounted under
 * /admin/onboarding, it serves the same step and media routes the captain
 * panel uses (boat-steps.routes.ts) on any captain's boat, behind the admin
 * session. Every change is written to the audit log (autosave drafts excepted).
 */

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

async function loadBoat(boatId: string) {
  const boat = await boatRepository.getOwnership(boatId);
  if (!boat) throw notFound("İlan bulunamadı.");
  return boat;
}

const adminBoatAccess: BoatAccess = {
  canRead: (_req, boatId) => loadBoat(boatId),
  canEdit: (_req, boatId) => loadBoat(boatId),
  actorId: (req) => `admin:${req.adminUser!.id}`,
  async onChanged(req, boatId, change) {
    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "BOAT_EDITED_FOR_CAPTAIN",
      targetType: "Boat",
      targetId: boatId,
      metadata: { change },
      ip: req.ip,
    });
  },
};

const finishSchema = z.object({ publish: z.boolean() });

function categoryQuery(req: FastifyRequest): BoatBrandCategory | undefined {
  const raw = (req.query as { category?: string }).category;
  return raw && (Object.values(BoatBrandCategory) as string[]).includes(raw) ? (raw as BoatBrandCategory) : undefined;
}

export async function adminCaptainBoatRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAdminAuth);
  app.addHook("onRequest", requireCaptainManager);

  registerBoatStepRoutes(app, adminBoatAccess);
  registerBoatMediaRoutes(app, adminBoatAccess);

  /**
   * End of the wizard. `publish: true` puts the listing live at once (the team
   * has checked it); `false` sends it to the moderation queue like a captain's
   * submission. Both run the captain flow's completeness checks first.
   */
  app.post("/boats/:id/finish", async (req) => {
    const boatId = idParam(req);
    const { publish } = parseDetailed(finishSchema, req.body ?? {});
    const boat = await loadBoat(boatId);

    if (boat.status === "DRAFT" || boat.status === "REJECTED") {
      await onboarding.assertReadyToSubmit(boatId);
    } else if (!(publish && boat.status === "PENDING_REVIEW")) {
      throw conflict(
        boat.status === "ACTIVE" ? "İlan zaten yayında." : `Bu ilan şu durumda gönderilemez: ${boat.status}`
      );
    }

    if (publish) await assertOwnerActive(boat.ownerId);
    // The team publishes under the same rule as everyone: no contact details in the text.
    if (publish) await assertPublishable(boatId);
    const now = new Date();
    if (publish) {
      await prisma.boat.update({
        where: { id: boatId },
        data: {
          status: "ACTIVE",
          ...(boat.status === "PENDING_REVIEW" ? {} : { submittedAt: now }),
          reviewedAt: now,
          // reviewedById points at captain profiles; admins are recorded in the audit log.
          reviewedById: null,
          rejectionReason: null,
        },
      });
    } else {
      await boatRepository.markSubmitted(boatId);
    }

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: publish ? "BOAT_PUBLISHED_FOR_CAPTAIN" : "BOAT_SUBMITTED_FOR_CAPTAIN",
      targetType: "Boat",
      targetId: boatId,
      metadata: { ownerId: boat.ownerId, previousStatus: boat.status },
      ip: req.ip,
    });
    if (publish) {
      translateApproved([{ kind: "BOAT", id: boatId }], req.log);
      pushListing(boat, "approved", req.log);
    }
    return onboarding.getBoatState(boatId);
  });

  /* Brand catalog, as the captain wizard sees it (active brands and models only). */

  app.get("/boat-brands", async (req) => {
    const items = await brands.listBrands(categoryQuery(req), true);
    return { items };
  });

  app.get("/boat-brands/:id/models", async (req) => {
    const items = await brands.listModels(idParam(req), true);
    return { items };
  });

  // "Markam listede yok" in the wizard: the request is filed under the captain.
  app.post("/captains/:id/brand-model-requests", async (req, reply) => {
    const captainId = idParam(req);
    const owner = await prisma.profile.findUnique({ where: { id: captainId }, select: { role: true } });
    if (!owner) throw notFound("Kaptan bulunamadı");
    if (owner.role !== "OWNER") throw badRequest("Bu hesap bir kaptan hesabı değil");
    const body = parseDetailed(createBrandModelRequestSchema, req.body) as CreateBrandModelRequestInput;
    const item = await brands.createBrandModelRequest(captainId, body);
    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "BRAND_MODEL_REQUEST_FOR_CAPTAIN",
      targetType: "Profile",
      targetId: captainId,
      metadata: { requestedBrand: body.requestedBrand, requestedModel: body.requestedModel ?? null },
      ip: req.ip,
    });
    return reply.code(201).send(item);
  });
}

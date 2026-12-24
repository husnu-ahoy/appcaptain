import type { FastifyInstance, FastifyRequest } from "fastify";
import {
  approvalTypeSchema,
  boatDraftPatchSchema,
  documentUploadUrlSchema,
  extraSchema,
  istanbulProfilePatchSchema,
  listingModelSchema,
  photoUploadUrlSchema,
  registerDocumentSchema,
  registerPhotoSchema,
  reorderPhotosSchema,
  setCoverSchema,
  type SerializedBoatDTO,
} from "@ahoy/shared";
import { parseDetailed } from "../../../lib/validate.js";
import * as service from "../services/onboarding.service.js";
import { translateChanged } from "../../translations/translation.service.js";
import { generateListingText } from "../services/listing-text.service.js";

/**
 * The boat wizard's step and media endpoints, written once and mounted twice:
 * for captains on their own boats (`/boats/:id/...`, see boats.controller.ts)
 * and for the Ahoy team on any captain's boat (`/admin/onboarding/boats/:id/...`,
 * see admin/captains). Only the access check differs, so both panels run the
 * exact same validation and saving logic.
 */
export interface BoatAccess {
  /** Throws (403/404) unless the caller may read this boat. */
  canRead(req: FastifyRequest, boatId: string): Promise<unknown>;
  /** Throws (403/404) unless the caller may change this boat. */
  canEdit(req: FastifyRequest, boatId: string): Promise<unknown>;
  /**
   * Who is making the request, for per-person limits: the captain or the admin.
   * The shared routes must not read `req.authUser`; it is empty in the admin panel.
   */
  actorId(req: FastifyRequest): string;
  /** Runs after a successful change; the admin mount writes the audit log here. */
  onChanged?(req: FastifyRequest, boatId: string, change: string): Promise<void>;
}

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

/** Steps that hold text the captain writes; a published listing's translation follows them. */
const TEXT_CHANGES = new Set(["description-rules", "pricing", "istanbul-profile", "extras"]);

async function changed(access: BoatAccess, req: FastifyRequest, change: string) {
  if (TEXT_CHANGES.has(change)) translateChanged({ kind: "BOAT", id: idParam(req) }, req.log);
  if (access.onChanged) await access.onChanged(req, idParam(req), change);
}

/** Reading the boat and saving each wizard step (autosave drafts included). */
export function registerBoatStepRoutes(app: FastifyInstance, access: BoatAccess) {
  app.get("/boats/:id", async (req) => {
    await access.canRead(req, idParam(req));
    return service.getBoatState(idParam(req));
  });

  app.put("/boats/:id/listing-model", async (req) => {
    await access.canEdit(req, idParam(req));
    const boat = await service.updateListingModel(idParam(req), parseDetailed(listingModelSchema, req.body));
    await changed(access, req, "listing-model");
    return boat;
  });

  app.put("/boats/:id/boat-type-features", async (req) => {
    await access.canEdit(req, idParam(req));
    const schema = await service.buildBoatTypeFeaturesSchemaForBoat(idParam(req));
    const boat = await service.updateBoatTypeFeatures(idParam(req), parseDetailed(schema, req.body));
    await changed(access, req, "boat-type-features");
    return boat;
  });

  app.put("/boats/:id/amenities", async (req) => {
    await access.canEdit(req, idParam(req));
    const schema = await service.buildAmenitiesSchemaForBoat(idParam(req));
    const boat = await service.updateAmenities(idParam(req), parseDetailed(schema, req.body));
    await changed(access, req, "amenities");
    return boat;
  });

  app.put("/boats/:id/location", async (req) => {
    await access.canEdit(req, idParam(req));
    const schema = await service.buildLocationSchemaForBoat(idParam(req));
    const boat = await service.updateLocation(idParam(req), parseDetailed(schema, req.body));
    await changed(access, req, "location");
    return boat;
  });

  app.put("/boats/:id/description-rules", async (req) => {
    await access.canEdit(req, idParam(req));
    const schema = await service.buildDescriptionRulesSchemaForBoat(idParam(req));
    const boat = await service.updateDescriptionRules(idParam(req), parseDetailed(schema, req.body));
    await changed(access, req, "description-rules");
    return boat;
  });

  app.put("/boats/:id/pricing", async (req) => {
    await access.canEdit(req, idParam(req));
    const schema = await service.buildPricingSchemaForBoat(idParam(req));
    const boat = await service.updatePricing(idParam(req), parseDetailed(schema, req.body));
    await changed(access, req, "pricing");
    return boat;
  });

  // İstanbul tekneleri: kalkış limanı, tur düzeni, koşullar, menüler, rezervasyon ve ödeme.
  app.put("/boats/:id/istanbul-profile", async (req) => {
    await access.canEdit(req, idParam(req));
    const boat = await service.updateIstanbulProfile(idParam(req), parseDetailed(istanbulProfilePatchSchema, req.body));
    await changed(access, req, "istanbul-profile");
    return boat;
  });

  // Başlık ve açıklamayı yapay zekâ yazar; yalnız metni döner, kaydetmez (kaptan düzenleyip kaydeder).
  app.post("/boats/:id/listing-text", async (req) => {
    await access.canEdit(req, idParam(req));
    const boat = (await service.getBoatState(idParam(req))) as SerializedBoatDTO;
    return generateListingText({ boat, userId: access.actorId(req), log: req.log });
  });

  // Autosave: frequent and partial, so it is not reported to onChanged.
  app.patch("/boats/:id/draft", async (req) => {
    await access.canEdit(req, idParam(req));
    const boat = await service.saveDraft(idParam(req), boatDraftPatchSchema.parse(req.body));
    translateChanged({ kind: "BOAT", id: idParam(req) }, req.log);
    return boat;
  });

  app.post("/boats/:id/extras", async (req, reply) => {
    await access.canEdit(req, idParam(req));
    const extra = await service.addExtra(idParam(req), parseDetailed(extraSchema, req.body));
    await changed(access, req, "extras");
    return reply.code(201).send(extra);
  });

  app.put("/boats/:id/extras/:extraId", async (req) => {
    await access.canEdit(req, idParam(req));
    const { extraId } = req.params as { extraId: string };
    const extra = await service.updateExtra(idParam(req), extraId, parseDetailed(extraSchema, req.body));
    await changed(access, req, "extras");
    return extra;
  });

  app.delete("/boats/:id/extras/:extraId", async (req) => {
    await access.canEdit(req, idParam(req));
    const { extraId } = req.params as { extraId: string };
    const result = await service.deleteExtra(idParam(req), extraId);
    await changed(access, req, "extras");
    return result;
  });

  app.patch("/boats/:id/approval-type", async (req) => {
    await access.canEdit(req, idParam(req));
    const { approvalType } = parseDetailed(approvalTypeSchema, req.body);
    const boat = await service.updateApprovalType(idParam(req), approvalType);
    await changed(access, req, "approval-type");
    return boat;
  });
}

/**
 * Photos, the boat plan and documents. Uploads use Supabase Storage signed
 * upload URLs: request a URL, upload the binary to Storage, then register the
 * object here.
 */
export function registerBoatMediaRoutes(app: FastifyInstance, access: BoatAccess) {
  /* ----------------------------- Photos ----------------------------- */

  app.post("/boats/:id/photos/upload-url", async (req) => {
    await access.canEdit(req, idParam(req));
    const { fileName } = parseDetailed(photoUploadUrlSchema, req.body);
    return service.createPhotoUploadUrl(idParam(req), fileName);
  });

  app.post("/boats/:id/photos", async (req, reply) => {
    await access.canEdit(req, idParam(req));
    const body = parseDetailed(registerPhotoSchema, req.body);
    const photo = await service.registerPhoto(idParam(req), body.storagePath, body.altText, body.isCover);
    await changed(access, req, "photos");
    return reply.code(201).send(photo);
  });

  app.patch("/boats/:id/photos/reorder", async (req) => {
    await access.canEdit(req, idParam(req));
    const { order } = parseDetailed(reorderPhotosSchema, req.body);
    const photos = await service.reorderPhotos(idParam(req), order);
    await changed(access, req, "photos");
    return photos;
  });

  app.patch("/boats/:id/photos/cover", async (req) => {
    await access.canEdit(req, idParam(req));
    const { photoId } = parseDetailed(setCoverSchema, req.body);
    const photos = await service.setCoverPhoto(idParam(req), photoId);
    await changed(access, req, "photos");
    return photos;
  });

  app.delete("/boats/:id/photos/:photoId", async (req) => {
    await access.canEdit(req, idParam(req));
    const { photoId } = req.params as { photoId: string };
    const result = await service.deletePhoto(idParam(req), photoId);
    await changed(access, req, "photos");
    return result;
  });

  app.post("/boats/:id/boat-plan/upload-url", async (req) => {
    await access.canEdit(req, idParam(req));
    const { fileName } = parseDetailed(photoUploadUrlSchema, req.body);
    return service.createBoatPlanUploadUrl(idParam(req), fileName);
  });

  app.post("/boats/:id/boat-plan", async (req) => {
    await access.canEdit(req, idParam(req));
    const { storagePath } = parseDetailed(registerPhotoSchema, req.body);
    const boat = await service.registerBoatPlan(idParam(req), storagePath);
    await changed(access, req, "boat-plan");
    return boat;
  });

  app.delete("/boats/:id/boat-plan", async (req) => {
    await access.canEdit(req, idParam(req));
    const boat = await service.deleteBoatPlan(idParam(req));
    await changed(access, req, "boat-plan");
    return boat;
  });

  /* ---------------------------- Documents --------------------------- */

  app.post("/boats/:id/documents/upload-url", async (req) => {
    await access.canEdit(req, idParam(req));
    const { documentTypeKey, fileName } = parseDetailed(documentUploadUrlSchema, req.body);
    return service.createDocumentUploadUrl(idParam(req), documentTypeKey, fileName);
  });

  app.post("/boats/:id/documents", async (req, reply) => {
    await access.canEdit(req, idParam(req));
    const body = parseDetailed(registerDocumentSchema, req.body);
    const doc = await service.registerDocument(idParam(req), body.documentTypeKey, body.storagePath);
    await changed(access, req, "documents");
    return reply.code(201).send(doc);
  });

  app.delete("/boats/:id/documents/:documentId", async (req) => {
    await access.canEdit(req, idParam(req));
    const { documentId } = req.params as { documentId: string };
    const result = await service.deleteDocument(idParam(req), documentId);
    await changed(access, req, "documents");
    return result;
  });
}

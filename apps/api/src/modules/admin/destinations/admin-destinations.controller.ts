import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Prisma } from "@ahoy/database";
import { z } from "zod";
import { destinationAreaSchema, destinationInputSchema } from "@ahoy/shared";
import { parseTyped } from "../../../lib/validate.js";
import { createAuditLog } from "../audit.js";
import * as destinations from "../../destinations/destination.service.js";

/**
 * Destination management (admin panel). Like opening captain accounts, it
 * changes what the public sees, so it is for Admin and Süper Admin; every
 * change is audit-logged and asks the website to refresh.
 */
const CONTENT_ROLES = new Set(["SUPER_ADMIN", "ADMIN"]);

async function requireContentManager(req: FastifyRequest, reply: FastifyReply) {
  if (!req.adminUser || !CONTENT_ROLES.has(req.adminUser.role)) {
    return reply.code(403).send({
      message: "Destinasyonları yönetmek için Admin veya Süper Admin yetkisi gerekiyor.",
      code: "FORBIDDEN",
    });
  }
}

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;
const reorderSchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(500) });
const uploadSchema = z.object({ fileName: z.string().trim().min(1).max(200) });
const coverSchema = z.object({ storagePath: z.string().trim().min(1).max(500) });

export async function adminDestinationsRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAdminAuth);
  app.addHook("onRequest", requireContentManager);

  const audit = (req: FastifyRequest, action: string, targetId: string, metadata?: Prisma.InputJsonObject) =>
    createAuditLog({ adminId: req.adminUser!.id, action, targetType: "Destination", targetId, metadata, ip: req.ip });

  /** After every visible change: refresh the website, best effort. */
  const changed = (req: FastifyRequest) => destinations.notifyWebsite(req.log);

  app.get("/destinations", async () => destinations.listForAdmin());

  app.get("/destinations/:id", async (req) => destinations.getForAdmin(idParam(req)));

  app.post("/destinations", async (req, reply) => {
    const input = parseTyped(destinationInputSchema, req.body);
    const row = await destinations.create(input, req.adminUser!.id);
    await audit(req, "DESTINATION_CREATED", row.id, { slug: row.slug });
    changed(req);
    return reply.code(201).send(row);
  });

  app.put("/destinations/:id", async (req) => {
    const input = parseTyped(destinationInputSchema, req.body);
    const row = await destinations.update(idParam(req), input, req.adminUser!.id);
    await audit(req, "DESTINATION_UPDATED", row.id, { slug: row.slug });
    changed(req);
    return row;
  });

  app.post("/destinations/:id/publish", async (req) => {
    const row = await destinations.setStatus(idParam(req), "PUBLISHED", req.adminUser!.id);
    await audit(req, "DESTINATION_PUBLISHED", row.id, { slug: row.slug });
    changed(req);
    return row;
  });

  app.post("/destinations/:id/unpublish", async (req) => {
    const row = await destinations.setStatus(idParam(req), "DRAFT", req.adminUser!.id);
    await audit(req, "DESTINATION_UNPUBLISHED", row.id, { slug: row.slug });
    changed(req);
    return row;
  });

  app.post("/destinations/reorder", async (req) => {
    const { ids } = parseTyped(reorderSchema, req.body);
    await destinations.reorder(ids);
    await audit(req, "DESTINATIONS_REORDERED", ids[0]!, { count: ids.length });
    changed(req);
    return { ok: true };
  });

  app.delete("/destinations/:id", async (req) => {
    const result = await destinations.remove(idParam(req));
    await audit(req, "DESTINATION_DELETED", result.deleted, { slug: result.slug });
    changed(req);
    return result;
  });

  /** Live preview in the editor: boats an unsaved area would match, and its outline. */
  app.post("/destinations/preview-area", async (req) => {
    const area = parseTyped(destinationAreaSchema, req.body);
    return destinations.previewArea(area);
  });

  app.post("/destinations/:id/cover/upload-url", async (req) => {
    const { fileName } = parseTyped(uploadSchema, req.body);
    return destinations.createCoverUploadUrl(idParam(req), fileName);
  });

  app.post("/destinations/:id/cover", async (req) => {
    const { storagePath } = parseTyped(coverSchema, req.body);
    const result = await destinations.registerCover(idParam(req), storagePath);
    await audit(req, "DESTINATION_COVER_UPDATED", idParam(req));
    changed(req);
    return result;
  });

  app.delete("/destinations/:id/cover", async (req) => {
    const result = await destinations.removeCover(idParam(req));
    await audit(req, "DESTINATION_COVER_REMOVED", idParam(req));
    changed(req);
    return result;
  });

  /** A one-hour link that shows the page on the website even while it is a draft. */
  app.post("/destinations/:id/preview-link", async (req) => destinations.previewLink(idParam(req)));
}

import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import { createAuditLog } from "../audit.js";
import { assertOwnerActive } from "../deleted-owner.js";
import { HttpError } from "../../../lib/errors.js";
import { translateApproved } from "../../translations/translation.service.js";
import { pageParams } from "../../../lib/query.js";

const reviewStatusSchema = z
  .object({
    status: z.enum(["APPROVED", "CHANGES_REQUESTED", "REJECTED"]),
    note: z.string().trim().min(5).max(2000).optional(),
  })
  .refine((v) => v.status === "APPROVED" || !!v.note, {
    message: "Not girilmesi gerekli",
    path: ["note"],
  });

/**
 * What the team may do from each status. A live experience can be taken down, and a rejected
 * one handed back for changes: the captain cannot edit it otherwise.
 */
const NEXT_STATUSES: Record<string, string[]> = {
  PENDING_REVIEW: ["APPROVED", "CHANGES_REQUESTED", "REJECTED"],
  APPROVED: ["CHANGES_REQUESTED", "REJECTED"],
  ACTIVE: ["CHANGES_REQUESTED", "REJECTED"],
  PAUSED: ["CHANGES_REQUESTED", "REJECTED"],
  REJECTED: ["CHANGES_REQUESTED"],
};

export async function adminExperiencesRoutes(app: FastifyInstance) {
  // List experiences with filters (review queue + general management)
  app.get("/experiences", { onRequest: [app.requireAdminPermission("experiences.read")] }, async (req) => {
    const query = req.query as {
      status?: string;
      category?: string;
      search?: string;
      page?: string;
      limit?: string;
    };

    const { page, limit, skip } = pageParams(query);

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.category) where.category = query.category;
    if (query.search) {
      where.OR = [
        { id: { contains: query.search, mode: "insensitive" } },
        { title: { contains: query.search, mode: "insensitive" } },
        { captain: { email: { contains: query.search, mode: "insensitive" } } },
        { captain: { fullName: { contains: query.search, mode: "insensitive" } } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.experience.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          title: true,
          status: true,
          category: true,
          coverPhotoUrl: true,
          createdAt: true,
          updatedAt: true,
          captain: { select: { id: true, email: true, fullName: true } },
        },
      }),
      prisma.experience.count({ where }),
    ]);

    return { items, total, page, limit };
  });

  // Get single experience detail for review
  app.get("/experiences/:id", { onRequest: [app.requireAdminPermission("experiences.read")] }, async (req) => {
    const { id } = req.params as { id: string };

    const experience = await prisma.experience.findUnique({
      where: { id },
      include: {
        captain: { select: { id: true, email: true, fullName: true, phone: true } },
      },
    });
    if (!experience) throw new HttpError(404, "Deneyim bulunamadı.", "NOT_FOUND");

    return { experience };
  });

  // Approve / request changes / reject a pending-review experience
  app.patch("/experiences/:id/status", { onRequest: [app.requireAdminPermission("experiences.moderate")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = reviewStatusSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const { status, note } = parsed.data;

    const experience = await prisma.experience.findUnique({ where: { id } });
    if (!experience) throw new HttpError(404, "Deneyim bulunamadı.", "NOT_FOUND");
    if (status === "APPROVED") await assertOwnerActive(experience.captainId);
    const allowed = NEXT_STATUSES[experience.status] ?? [];
    if (!allowed.includes(status)) {
      throw new HttpError(409, "Bu deneyimin şu anki durumunda bu işlem yapılamaz.", "BAD_STATUS");
    }

    const updated = await prisma.experience.update({
      where: { id },
      data: {
        status,
        reviewNote: status === "APPROVED" ? null : note,
        reviewedAt: new Date(),
      },
      select: { id: true, status: true, reviewNote: true, reviewedAt: true },
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: `EXPERIENCE_STATUS_CHANGED_TO_${status}`,
      targetType: "Experience",
      targetId: id,
      metadata: { previousStatus: experience.status, newStatus: status, note },
      ip: req.ip,
    });

    if (status === "APPROVED") translateApproved([{ kind: "EXPERIENCE", id }], req.log);
    return { experience: updated };
  });
}

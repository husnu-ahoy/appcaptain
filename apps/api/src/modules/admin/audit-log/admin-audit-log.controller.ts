import type { FastifyInstance } from "fastify";
import { prisma } from "@ahoy/database";
import { pageParams } from "../../../lib/query.js";

export async function adminAuditLogRoutes(app: FastifyInstance) {
  app.get("/audit-log", { onRequest: [app.requireAdminPermission("audit.read")] }, async (req) => {
    const q = req.query as {
      action?: string;
      adminId?: string;
      targetType?: string;
      page?: string;
      limit?: string;
    };
    const { page, limit, skip } = pageParams(q, { defaultLimit: 50 });

    const where: Record<string, unknown> = {};
    if (q.action) where.action = q.action;
    if (q.adminId) where.adminId = q.adminId;
    if (q.targetType) where.targetType = q.targetType;

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { admin: { select: { id: true, fullName: true, email: true, role: true } } },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { items, total, page, limit };
  });
}

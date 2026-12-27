import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import { notFound } from "../../../lib/errors.js";
import { enumParam, pageParams } from "../../../lib/query.js";
import { parseDetailed } from "../../../lib/validate.js";
import { createAuditLog } from "../audit.js";

const STATUSES = ["NEW", "REVIEWED"] as const;
const statusSchema = z.object({ status: z.enum(STATUSES) });

/** Chats that a guest or a captain reported (Destek > Sohbet şikayetleri). */
export async function adminReportsRoutes(app: FastifyInstance) {
  const guard = { onRequest: [app.requireAdminPermission("support.manage")] };

  app.get("/reports/conversations", guard, async (req) => {
    const q = req.query as { status?: string; page?: string; limit?: string };
    const { page, limit, skip } = pageParams(q, { defaultLimit: 25 });
    const status = enumParam(q.status, STATUSES, "durum");
    const [items, total, byStatus] = await Promise.all([
      prisma.conversationReport.findMany({
        where: { status },
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: limit,
        select: {
          id: true,
          reportedBy: true,
          reason: true,
          status: true,
          guestName: true,
          guestEmail: true,
          messages: true,
          reviewedAt: true,
          createdAt: true,
          captain: { select: { id: true, fullName: true, email: true } },
        },
      }),
      prisma.conversationReport.count({ where: { status } }),
      prisma.conversationReport.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return { items, total, page, limit, counts: Object.fromEntries(byStatus.map((g) => [g.status, g._count._all])) };
  });

  app.patch("/reports/conversations/:id", guard, async (req) => {
    const id = (req.params as { id: string }).id;
    const { status } = parseDetailed(statusSchema, req.body);
    const reviewed = status === "REVIEWED";
    const { count } = await prisma.conversationReport.updateMany({
      where: { id },
      data: { status, reviewedById: reviewed ? req.adminUser!.id : null, reviewedAt: reviewed ? new Date() : null },
    });
    if (count === 0) throw notFound("Şikayet bulunamadı");
    await createAuditLog({
      adminId: req.adminUser!.id,
      action: `CONVERSATION_REPORT_${status}`,
      targetType: "ConversationReport",
      targetId: id,
      ip: req.ip,
    });
    return { id, status };
  });
}

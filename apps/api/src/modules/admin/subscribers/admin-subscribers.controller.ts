import type { FastifyInstance } from "fastify";
import { prisma } from "@ahoy/database";
import { pageParams } from "../../../lib/query.js";
import { SUBSCRIBE_SOURCES, type SubscribeSource } from "../../subscribe/subscribe.controller.js";

/**
 * GET /admin/subscribers?source=newsletter|app — addresses left on the website, newest
 * first, with the size of both lists. Read only: people leave through the link in the e-mail.
 */
export async function adminSubscribersRoutes(app: FastifyInstance) {
  app.get("/subscribers", { onRequest: [app.requireAdminPermission("users.read")] }, async (req) => {
    const q = req.query as { source?: string; page?: string; limit?: string };
    const source: SubscribeSource = q.source === "app" ? "app" : "newsletter";
    const { page, limit, skip } = pageParams(q, { defaultLimit: 50 });

    const [items, ...sizes] = await Promise.all([
      prisma.emailSubscriber.findMany({
        where: { source },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take: limit,
        select: { id: true, email: true, createdAt: true },
      }),
      ...SUBSCRIBE_SOURCES.map((s) => prisma.emailSubscriber.count({ where: { source: s } })),
    ]);
    const counts = Object.fromEntries(SUBSCRIBE_SOURCES.map((s, i) => [s, sizes[i]])) as Record<SubscribeSource, number>;
    return { items, counts, total: counts[source], page, limit };
  });
}

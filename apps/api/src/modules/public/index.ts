import type { FastifyInstance } from "fastify";
import { listingStatsRoutes } from "./listing-stats.controller.js";
import { publicRoutes } from "./public.controller.js";

export async function publicModule(app: FastifyInstance) {
  await app.register(publicRoutes, { prefix: "/public" });
  await app.register(listingStatsRoutes, { prefix: "/public" });
}

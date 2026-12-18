import type { FastifyInstance } from "fastify";
import { subscribeRoutes } from "./subscribe.controller.js";

export async function subscribeModule(app: FastifyInstance) {
  await app.register(subscribeRoutes);
}

import type { FastifyInstance } from "fastify";
import { giftCardRoutes } from "./gift-card.controller.js";

export async function giftCardModule(app: FastifyInstance) {
  await app.register(giftCardRoutes);
}

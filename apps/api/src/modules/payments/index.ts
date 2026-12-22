import type { FastifyInstance } from "fastify";
import { captainPaymentRoutes } from "./controllers/payment.controller.js";

/** Captains read their own payments; every change of state is an admin action (modules/admin/finance). */
export async function paymentsModule(app: FastifyInstance) {
  await app.register(captainPaymentRoutes);
}

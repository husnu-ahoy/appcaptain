import type { FastifyInstance } from "fastify";
import { accountDeletionRoutes } from "./controllers/account-deletion.controller.js";
import { profileRoutes } from "./controllers/profile.controller.js";

export async function profileModule(app: FastifyInstance) {
  await app.register(profileRoutes);
  await app.register(accountDeletionRoutes);
}

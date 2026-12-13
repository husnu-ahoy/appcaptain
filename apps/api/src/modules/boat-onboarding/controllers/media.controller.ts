import type { FastifyInstance } from "fastify";
import { ownerBoatAccess } from "../authorization.js";
import { registerBoatMediaRoutes } from "./boat-steps.routes.js";

/**
 * Photo & document endpoints for captains. Uploads use Supabase Storage signed
 * upload URLs: request a URL, upload the binary to Storage, then register the
 * object here. The routes are shared with the admin panel (boat-steps.routes.ts).
 */
export async function boatMediaRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);
  registerBoatMediaRoutes(app, ownerBoatAccess);
}

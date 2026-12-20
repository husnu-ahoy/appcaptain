import type { FastifyInstance, FastifyRequest } from "fastify";
import { createBoatSchema } from "@ahoy/shared";
import { parseDetailed } from "../../../lib/validate.js";
import { loadOwnedBoat, ownerBoatAccess } from "../authorization.js";
import * as service from "../services/onboarding.service.js";
import { registerBoatStepRoutes } from "./boat-steps.routes.js";

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

/**
 * Owner-facing boat onboarding endpoints. Thin controllers: authorize, validate,
 * delegate to the service, return its result. No business logic or DB access.
 * The per-step routes are shared with the admin panel (boat-steps.routes.ts).
 */
export async function boatOnboardingRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  // Body is optional: older panel builds post nothing and get a plain draft.
  app.post("/boats", async (req, reply) => {
    const { market } = parseDetailed(createBoatSchema, req.body ?? {});
    const boat = await service.createDraft(req.authUser!.id, market);
    return reply.code(201).send(boat);
  });

  app.get("/boats/mine", async (req) => {
    const items = await service.listOwnerBoats(req.authUser!.id);
    return { items };
  });

  registerBoatStepRoutes(app, ownerBoatAccess);

  app.post("/boats/:id/submit", async (req) => {
    await loadOwnedBoat(idParam(req), req.authUser!);
    return service.submitForReview(idParam(req));
  });

  app.delete("/boats/:id", async (req) => {
    await loadOwnedBoat(idParam(req), req.authUser!);
    return service.deleteBoat(idParam(req));
  });
}

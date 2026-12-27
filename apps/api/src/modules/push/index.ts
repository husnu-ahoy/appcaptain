import type { FastifyInstance } from "fastify";
import { pushDeviceRemoveSchema, pushDeviceSchema, pushSettingsSchema } from "@ahoy/shared";
import { parseDetailed } from "../../lib/validate.js";
import * as push from "./push.service.js";

/** The captain app's notifications: this phone's address and what to be told about. */
export async function pushModule(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  app.post("/push/devices", async (req, reply) => {
    await push.registerDevice(req.authUser!.id, parseDetailed(pushDeviceSchema, req.body));
    return reply.code(204).send();
  });

  app.post("/push/devices/remove", async (req, reply) => {
    await push.removeDevice(req.authUser!.id, parseDetailed(pushDeviceRemoveSchema, req.body).token);
    return reply.code(204).send();
  });

  app.get("/push/settings", async (req) => push.getPushSettings(req.authUser!.id));

  app.patch("/push/settings", async (req) => push.updatePushSettings(req.authUser!.id, parseDetailed(pushSettingsSchema, req.body)));
}

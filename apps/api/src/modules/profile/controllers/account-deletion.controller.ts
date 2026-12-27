import type { FastifyInstance } from "fastify";
import { accountDeletionSchema } from "@ahoy/shared";
import { assertCron } from "../../../lib/cron.js";
import { parseDetailed } from "../../../lib/validate.js";
import { getDeletionInfo, requestDeletion } from "../services/account-deletion.service.js";
import { purgeDueAccounts, retryApple } from "../services/account-purge.service.js";

/** "Hesabımı sil" in the captain phone app. */
export async function accountDeletionRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  app.get("/profile/me/deletion", async (req) => getDeletionInfo(req.authUser!.id));

  app.post("/profile/me/deletion", async (req) =>
    requestDeletion(req.authUser!.id, parseDetailed(accountDeletionSchema, req.body ?? {}))
  );
}

/** Once a day (vercel.json crons). Apple first: a purge drops the token it needs. */
export async function accountDeletionCronRoutes(app: FastifyInstance) {
  app.get("/cron/account-deletions", async (req) => {
    assertCron(req);
    const apple = await retryApple();
    return { ...apple, ...(await purgeDueAccounts()) };
  });
}

import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import { HttpError } from "../../lib/errors.js";
import { parseDetailed } from "../../lib/validate.js";
import { assertTurnstile } from "../../lib/turnstile.js";
import { RateLimiter } from "../../lib/rate-limit.js";

/** Lists a visitor can join. The web sends the same values. */
export const SUBSCRIBE_SOURCES = ["app", "newsletter"] as const;
export type SubscribeSource = (typeof SUBSCRIBE_SOURCES)[number];

export const subscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  source: z.enum(SUBSCRIBE_SOURCES),
  turnstileToken: z.string().max(4096).optional(),
});

const MINUTE = 60_000;
/** Per visitor, shared by every API instance: a few sign-ups a minute, a handful an hour (two lists × retries). */
export const subscribeLimiter = new RateLimiter("subscribe:ip", [
  { limit: 5, ms: MINUTE },
  { limit: 20, ms: 60 * MINUTE },
]);

function tooMany(reply: FastifyReply, seconds: number): HttpError {
  reply.header("retry-after", String(seconds));
  return new HttpError(429, "Çok fazla deneme yapıldı. Biraz sonra tekrar dene.", "SUBSCRIBE_RATE_LIMITED");
}

/**
 * POST /public/subscribe — stores an e-mail for the app-launch list or Deniz Bülteni.
 * Idempotent: an address already on the list answers the same 200, so the form never
 * reveals who is subscribed and a double click does no harm.
 */
export async function subscribeRoutes(app: FastifyInstance) {
  app.post("/public/subscribe", { bodyLimit: 8 * 1024 }, async (req, reply) => {
    const body = parseDetailed(subscribeSchema, req.body) as z.infer<typeof subscribeSchema>;

    const verdict = await subscribeLimiter.hit(req.ip);
    if (!verdict.ok) throw tooMany(reply, Math.ceil(verdict.retryAfterMs / 1000));

    await assertTurnstile(req, "subscribe");

    await prisma.emailSubscriber.upsert({
      where: { email_source: { email: body.email, source: body.source } },
      update: {},
      create: { email: body.email, source: body.source },
    });
    return { ok: true };
  });
}

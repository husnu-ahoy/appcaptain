import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { Prisma, prisma } from "@ahoy/database";
import { HttpError } from "../../lib/errors.js";
import { sendMail } from "../../lib/mail/send.js";
import { newsletterWelcome } from "../../lib/mail/templates/newsletter.js";
import { readUnsubscribeCode, unsubscribePath } from "../../lib/newsletter-link.js";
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

/** Joining, leaving and joining again must not fill an inbox. */
const welcomeLimiter = new RateLimiter("subscribe:welcome", [{ limit: 2, ms: 24 * 60 * MINUTE }]);
const leaveLimiter = new RateLimiter("unsubscribe:ip", [{ limit: 20, ms: MINUTE }]);

const leaveSchema = z.object({ code: z.string().max(100) });

/** The new row's id, or null when the address is already on that list. */
async function addSubscriber(email: string, source: SubscribeSource): Promise<string | null> {
  try {
    return (await prisma.emailSubscriber.create({ data: { email, source }, select: { id: true } })).id;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return null;
    throw err;
  }
}

function tooMany(reply: FastifyReply, seconds: number): HttpError {
  reply.header("retry-after", String(seconds));
  return new HttpError(429, "Çok fazla deneme yapıldı. Biraz sonra tekrar dene.", "SUBSCRIBE_RATE_LIMITED");
}

/**
 * POST /public/subscribe — stores an e-mail for the app-launch list or Deniz Bülteni.
 * Idempotent: an address already on the list answers the same 200, so the form never
 * reveals who is subscribed and a double click does no harm. A new newsletter address
 * gets one welcome e-mail; the app list gets none.
 *
 * POST /public/unsubscribe — the link in that e-mail. The row is deleted; a code whose
 * row is already gone answers the same, a code we did not sign is a 404.
 */
export async function subscribeRoutes(app: FastifyInstance) {
  app.post("/public/subscribe", { bodyLimit: 8 * 1024 }, async (req, reply) => {
    const body = parseDetailed(subscribeSchema, req.body) as z.infer<typeof subscribeSchema>;

    const verdict = await subscribeLimiter.hit(req.ip);
    if (!verdict.ok) throw tooMany(reply, Math.ceil(verdict.retryAfterMs / 1000));

    await assertTurnstile(req, "subscribe");

    const added = await addSubscriber(body.email, body.source);
    if (added && body.source === "newsletter" && (await welcomeLimiter.hit(body.email)).ok) {
      // Awaited: a Vercel function may stop right after the response.
      await sendMail(
        {
          to: body.email,
          tag: "newsletter-welcome",
          idempotencyKey: `newsletter-welcome:${added}`,
          ...newsletterWelcome({ unsubscribePath: unsubscribePath(added) }),
        },
        req.log,
      );
    }
    return { ok: true };
  });

  app.post("/public/unsubscribe", { bodyLimit: 1024 }, async (req, reply) => {
    const { code } = parseDetailed(leaveSchema, req.body) as z.infer<typeof leaveSchema>;
    const verdict = await leaveLimiter.hit(req.ip);
    if (!verdict.ok) throw tooMany(reply, Math.ceil(verdict.retryAfterMs / 1000));

    const id = readUnsubscribeCode(code);
    if (!id) throw new HttpError(404, "Bu bağlantı geçerli değil.", "UNSUBSCRIBE_LINK_INVALID");
    await prisma.emailSubscriber.deleteMany({ where: { id, source: "newsletter" } });
    return { ok: true };
  });
}

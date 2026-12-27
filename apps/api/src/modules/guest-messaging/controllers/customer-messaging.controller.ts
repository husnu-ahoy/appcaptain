import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { conversationReportSchema, sendGuestMessageSchema } from "@ahoy/shared";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { assertTurnstile } from "../../../lib/turnstile.js";
import { parseDetailed } from "../../../lib/validate.js";
import * as safety from "../services/conversation-safety.service.js";
import * as service from "../services/customer-messaging.service.js";

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** Per customer (account e-mail), shared by every API instance (audit A-17). */
const customerMessageLimiter = new RateLimiter("guest-message:customer", [
  { limit: 10, ms: MINUTE },
  { limit: 200, ms: DAY },
]);
const TOO_MANY_MESSAGES = "Çok hızlı mesaj gönderiyorsun. Biraz sonra tekrar dene.";

async function assertMessageLimit(req: FastifyRequest, reply: FastifyReply) {
  const subject = (req.customer!.email ?? req.customer!.id).toLowerCase();
  try {
    await customerMessageLimiter.assert(subject, TOO_MANY_MESSAGES);
  } catch (err) {
    const seconds = (err as { retryAfterSeconds?: number }).retryAfterSeconds;
    if (seconds) reply.header("retry-after", String(seconds));
    throw err;
  }
}

/**
 * Müşteri (web) mesajlaşma uç noktaları — Supabase oturumu ile.
 * Kaptan tarafı aynı konuşmaları /guest-conversations altından görür ve yanıtlar.
 */
export async function customerMessagingRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireCustomer);

  app.get("/customer/conversations", async (req) => {
    const conversations = await service.listConversations(req.customer!);
    return { conversations };
  });

  // Asked every few seconds by the open messages page: one aggregate, nothing personal in it.
  app.get("/customer/conversations/pulse", async (req) => {
    return service.pulse(req.customer!);
  });

  app.get("/customer/conversations/:id", async (req) => {
    return service.getThread(idParam(req), req.customer!);
  });

  app.post("/customer/conversations/:id/messages", async (req, reply) => {
    // Markup-only bodies are refused here, so they do not count against the limit.
    const content = service.cleanContent(parseDetailed(sendGuestMessageSchema, req.body).content);
    await assertMessageLimit(req, reply);
    const message = await service.sendMessage(idParam(req), req.customer!, content);
    return reply.code(201).send({ message });
  });

  app.post("/customer/conversations/:id/report", async (req, reply) => {
    const { reason } = parseDetailed(conversationReportSchema, req.body);
    await safety.report(await service.loadOwned(idParam(req), req.customer!), "GUEST", reason);
    return reply.code(204).send();
  });

  app.post("/customer/conversations/:id/block", async (req, reply) => {
    await safety.block(await service.loadOwned(idParam(req), req.customer!), "GUEST");
    return reply.code(204).send();
  });

  app.delete("/customer/conversations/:id/block", async (req, reply) => {
    await safety.unblock(await service.loadOwned(idParam(req), req.customer!), "GUEST");
    return reply.code(204).send();
  });

  // First message to a captain (a new conversation). Replies in an existing
  // conversation above stay unchecked: one challenge per chat message is too much.
  app.post("/customer/boats/:id/messages", async (req, reply) => {
    await assertTurnstile(req, "captain_message");
    const content = service.cleanContent(parseDetailed(sendGuestMessageSchema, req.body).content);
    await assertMessageLimit(req, reply);
    const result = await service.startInquiry(idParam(req), req.customer!, content);
    return reply.code(201).send(result);
  });
}

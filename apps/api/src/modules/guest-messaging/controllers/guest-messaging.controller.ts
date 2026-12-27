import type { FastifyInstance, FastifyRequest } from "fastify";
import { conversationForCaptain, conversationReportSchema, sendGuestMessageSchema } from "@ahoy/shared";
import { prisma } from "@ahoy/database";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { parseDetailed } from "../../../lib/validate.js";
import * as safety from "../services/conversation-safety.service.js";
import * as service from "../services/guest-messaging.service.js";
import { cleanContent } from "../services/customer-messaging.service.js";

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** Per captain, shared by every API instance (audit A-17). */
const captainMessageLimiter = new RateLimiter("guest-message:captain", [
  { limit: 30, ms: MINUTE },
  { limit: 500, ms: DAY },
]);
const TOO_MANY_MESSAGES = "Çok hızlı mesaj gönderiyorsun. Biraz sonra tekrar dene.";
/** Misafire görünen kaptan adı: profildeki ilk ad (ilan sayfasıyla aynı), yoksa e-posta öneki. */
async function captainName(req: FastifyRequest): Promise<string> {
  const profile = await prisma.profile.findUnique({
    where: { id: req.authUser!.id },
    select: { fullName: true },
  });
  const first = profile?.fullName?.trim().split(/\s+/)[0];
  if (first) return first.charAt(0).toLocaleUpperCase("tr") + first.slice(1);
  return req.authUser!.email?.split("@")[0] ?? "Kaptan";
}

/**
 * Kaptanın misafir konuşmaları. Misafirin e-postası yalnızca rezervasyon
 * kesinleşince verilir: buradan çıkan her konuşma conversationForCaptain'den geçer.
 */
export async function guestMessagingRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  app.get("/guest-conversations", async (req) => {
    const conversations = await service.listConversations(req.authUser!.id);
    return { conversations: conversations.map(conversationForCaptain) };
  });

  // Asked every few seconds by the open messages page: one aggregate, nothing personal in it.
  app.get("/guest-conversations/pulse", async (req) => {
    return service.pulse(req.authUser!.id);
  });

  app.get("/guest-conversations/unread-count", async (req) => {
    const count = await service.unreadCount(req.authUser!.id);
    return { count };
  });

  app.get("/guest-conversations/:id", async (req) => {
    const conversation = await service.getConversation(
      idParam(req),
      req.authUser!.id
    );
    return { conversation: conversationForCaptain(conversation) };
  });

  app.get("/guest-conversations/:id/messages", async (req) => {
    const messages = await service.getMessages(idParam(req), req.authUser!.id);
    return { messages };
  });

  app.post("/guest-conversations/:id/messages", async (req, reply) => {
    // Markup-only bodies are refused here, so they do not count against the limit.
    const content = cleanContent(parseDetailed(sendGuestMessageSchema, req.body).content);
    try {
      await captainMessageLimiter.assert(req.authUser!.id, TOO_MANY_MESSAGES);
    } catch (err) {
      const seconds = (err as { retryAfterSeconds?: number }).retryAfterSeconds;
      if (seconds) reply.header("retry-after", String(seconds));
      throw err;
    }
    const message = await service.sendCaptainMessage(
      idParam(req),
      req.authUser!.id,
      content,
      await captainName(req)
    );
    return reply.code(201).send({ message });
  });

  app.post("/guest-conversations/:id/report", async (req, reply) => {
    const { reason } = parseDetailed(conversationReportSchema, req.body);
    await safety.report(await service.getConversation(idParam(req), req.authUser!.id), "CAPTAIN", reason);
    return reply.code(204).send();
  });

  app.post("/guest-conversations/:id/block", async (req, reply) => {
    await safety.block(await service.getConversation(idParam(req), req.authUser!.id), "CAPTAIN");
    return reply.code(204).send();
  });

  app.delete("/guest-conversations/:id/block", async (req, reply) => {
    await safety.unblock(await service.getConversation(idParam(req), req.authUser!.id), "CAPTAIN");
    return reply.code(204).send();
  });
}

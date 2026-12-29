import { conversationRepository } from "@ahoy/database";
import { blockedLeak, LEAK_BLOCK_TEXT, MessageSenderType } from "@ahoy/shared";
import { forbidden, notFound, badRequest, HttpError } from "../../../lib/errors.js";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { sanitizeMessageBody } from "../../../lib/sanitize.js";

const sendLimiter = new RateLimiter("captain-reservation-message:user", [{ limit: 30, ms: 60_000 }]);

function mapRepoError(err: unknown): never {
  const msg = err instanceof Error ? err.message : "";
  if (msg === "FORBIDDEN") throw forbidden();
  if (msg === "RESERVATION_NOT_FOUND") throw notFound("Rezervasyon bulunamadı");
  throw err;
}

export async function listConversations(captainId: string) {
  const items = await conversationRepository.listForCaptain(captainId);
  return { items };
}

export async function getConversation(captainId: string, id: string) {
  const conversation = await conversationRepository.findByIdForCaptain(id, captainId);
  if (!conversation) throw notFound("Sohbet bulunamadı");
  return { conversation };
}

export async function getByReservation(captainId: string, reservationId: string) {
  try {
    const conversation = await conversationRepository.getOrCreateForReservation(
      reservationId,
      captainId
    );
    return { conversation };
  } catch (err) {
    mapRepoError(err);
  }
}

export async function getMessages(
  captainId: string,
  conversationId: string,
  cursor?: string,
  limit?: number
) {
  try {
    return await conversationRepository.getMessages(
      conversationId,
      captainId,
      cursor,
      limit
    );
  } catch (err) {
    mapRepoError(err);
  }
}

export async function sendMessage(
  captainId: string,
  conversationId: string,
  body: string,
  attachmentUrl?: string | null
) {
  await sendLimiter.assert(captainId, "Çok fazla mesaj gönderdin. Biraz sonra tekrar dene.");
  const clean = sanitizeMessageBody(body);
  if (!clean) throw badRequest("Mesaj boş olamaz");
  // These chats exist only for a standing reservation: contact is shared and payment is settled there; going around AhoyBoat stays refused.
  const blocked = blockedLeak(clean, { contactShared: true });
  if (blocked) throw new HttpError(422, LEAK_BLOCK_TEXT[blocked.code], blocked.code);

  const allowed = await conversationRepository.isCaptainOfConversation(
    conversationId,
    captainId
  );
  if (!allowed) throw forbidden();

  return conversationRepository.createMessage({
    conversationId,
    senderId: captainId,
    senderType: MessageSenderType.CAPTAIN,
    body: clean,
    attachmentUrl,
  });
}

export async function markRead(
  captainId: string,
  conversationId: string,
  messageId: string
) {
  try {
    const count = await conversationRepository.markMessagesRead(
      conversationId,
      captainId,
      messageId
    );
    return { count };
  } catch (err) {
    mapRepoError(err);
  }
}

export async function assertConversationAccess(captainId: string, conversationId: string) {
  const ok = await conversationRepository.isCaptainOfConversation(conversationId, captainId);
  if (!ok) throw forbidden();
}

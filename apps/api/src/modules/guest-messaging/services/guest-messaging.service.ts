import { GuestSenderType } from "@ahoy/shared";
import { guestConversationRepository } from "@ahoy/database";
import { notFound } from "../../../lib/errors.js";
import { notifyCaptainMessage } from "../../../lib/mail/notify.js";
import { assertNotBlocked } from "./conversation-safety.service.js";
import { cleanContent } from "./customer-messaging.service.js";

export function listConversations(captainId: string) {
  return guestConversationRepository.listForCaptain(captainId);
}

export function pulse(captainId: string) {
  return guestConversationRepository.pulseForCaptain(captainId);
}

export function unreadCount(captainId: string) {
  return guestConversationRepository.unreadCountForCaptain(captainId);
}

async function loadOwned(id: string, captainId: string) {
  const conversation = await guestConversationRepository.getByIdForCaptain(
    id,
    captainId
  );
  if (!conversation) throw notFound("Konuşma bulunamadı");
  return conversation;
}

export async function getConversation(id: string, captainId: string) {
  return loadOwned(id, captainId);
}

export async function getMessages(id: string, captainId: string) {
  await loadOwned(id, captainId);
  await guestConversationRepository.markRead(id);
  return guestConversationRepository.getMessages(id);
}

export async function sendCaptainMessage(
  id: string,
  captainId: string,
  content: string,
  senderName: string
) {
  const clean = cleanContent(content);
  await assertNotBlocked(await loadOwned(id, captainId));
  const message = await guestConversationRepository.createMessage({
    conversationId: id,
    senderType: GuestSenderType.CAPTAIN,
    senderName: senderName || "Kaptan",
    content: clean,
  });
  await notifyCaptainMessage(id, message.id);
  return message;
}

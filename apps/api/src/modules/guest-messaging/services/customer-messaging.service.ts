import { GuestSenderType, isSampleListing, safeDisplayName } from "@ahoy/shared";
import { guestConversationRepository, prisma } from "@ahoy/database";
import type { CustomerUser } from "../../../plugins/customer-auth.js";
import { badRequest, HttpError, notFound } from "../../../lib/errors.js";
import { notifyGuestMessage } from "../../../lib/mail/notify.js";
import { assertAcceptable } from "../../../lib/objectionable.js";
import { sanitizeMessageBody } from "../../../lib/sanitize.js";
import { assertNoLeak, assertNotBlocked, assertStaysOnPlatform } from "./conversation-safety.service.js";

/** Tags stripped; a message that was nothing but markup, or is abusive, is refused. */
export function cleanContent(content: string): string {
  const clean = sanitizeMessageBody(content);
  if (!clean) throw badRequest("Mesaj boş olamaz");
  assertAcceptable(clean);
  return clean;
}

/** Misafirin görünen adı: hesap adı → e-postanın @ öncesi → "Misafir". */
function displayName(customer: CustomerUser) {
  // A name like "Ali 0532…" would hand the captain a number before any booking.
  return safeDisplayName(customer.name || customer.email?.split("@")[0] || "Misafir", "Misafir");
}

function requireEmail(customer: CustomerUser): string {
  if (!customer.email) throw badRequest("Hesabına bağlı bir e-posta adresi bulunamadı");
  return customer.email;
}

export function listConversations(customer: CustomerUser) {
  return guestConversationRepository.listForGuest(requireEmail(customer));
}

export function pulse(customer: CustomerUser) {
  return guestConversationRepository.pulseForGuest(requireEmail(customer));
}

export async function loadOwned(id: string, customer: CustomerUser) {
  const conversation = await guestConversationRepository.getByIdForGuest(id, requireEmail(customer));
  if (!conversation) throw notFound("Konuşma bulunamadı");
  return conversation;
}

export async function getThread(id: string, customer: CustomerUser) {
  const conversation = await loadOwned(id, customer);
  const messages = await guestConversationRepository.getMessages(id);
  return { conversation, messages };
}

export async function sendMessage(id: string, customer: CustomerUser, content: string) {
  const clean = cleanContent(content);
  const conversation = await loadOwned(id, customer);
  await assertNotBlocked(conversation);
  await assertStaysOnPlatform(conversation, "GUEST", clean);
  const message = await guestConversationRepository.createMessage({
    conversationId: id,
    senderType: GuestSenderType.GUEST,
    senderName: displayName(customer),
    content: clean,
  });
  await notifyGuestMessage(id, message.id);
  return message;
}

/** İlan sayfasından kaptana ilk mesaj: aynı tekne için açık konuşma varsa ona eklenir. */
export async function startInquiry(boatId: string, customer: CustomerUser, content: string) {
  const clean = cleanContent(content);
  assertNoLeak(clean);
  const email = requireEmail(customer);
  const boat = await prisma.boat.findFirst({
    where: { id: boatId, status: "ACTIVE" },
    select: { ownerId: true, structuredRules: true },
  });
  if (!boat) throw notFound("Tekne bulunamadı");
  if (isSampleListing(boat.structuredRules)) {
    throw new HttpError(400, "Bu bir örnek ilan; mesaj kabul etmez.", "SAMPLE_LISTING");
  }

  await assertNotBlocked({ captainId: boat.ownerId, guestEmail: email, blockedByMe: false });

  const conversation = await guestConversationRepository.getOrCreateForInquiry({
    boatId,
    captainId: boat.ownerId,
    guestEmail: email,
    guestName: displayName(customer),
  });
  const message = await guestConversationRepository.createMessage({
    conversationId: conversation.id,
    senderType: GuestSenderType.GUEST,
    senderName: displayName(customer),
    content: clean,
  });
  await notifyGuestMessage(conversation.id, message.id);
  return { conversationId: conversation.id, message };
}

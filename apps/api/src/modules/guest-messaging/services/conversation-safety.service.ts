import {
  CONVERSATION_REPORT_LABELS,
  type ConversationReportReason,
  type ConversationSide,
  type GuestConversationDTO,
} from "@ahoy/shared";
import { guestConversationRepository, prisma } from "@ahoy/database";
import { env } from "../../../config/env.js";
import { HttpError } from "../../../lib/errors.js";
import { sendMail } from "../../../lib/mail/send.js";
import { conversationReportForTeam } from "../../../lib/mail/templates/signups.js";
import { RateLimiter } from "../../../lib/rate-limit.js";

/**
 * Reporting and blocking in the chat between a guest and a captain; the same
 * rules for both sides. Callers hand in a conversation they have already
 * checked to be the person's own.
 */

const HOUR = 60 * 60 * 1000;
/** Per person who reports; each report mails the team. */
const reportLimiter = new RateLimiter("conversation-report", [
  { limit: 5, ms: HOUR },
  { limit: 20, ms: 24 * HOUR },
]);
const TOO_MANY_REPORTS = "Çok fazla şikayet gönderdin. Biraz sonra tekrar dene.";

/** What the team reads next to the report, kept even if the chat goes away. */
const REPORTED_MESSAGES = 50;

export async function assertNotBlocked(conversation: Pick<GuestConversationDTO, "captainId" | "guestEmail" | "blockedByMe">): Promise<void> {
  if (!(await guestConversationRepository.isBlocked(conversation.captainId, conversation.guestEmail))) return;
  throw new HttpError(
    403,
    // The other side is not told who blocked whom.
    conversation.blockedByMe ? "Bu kişiyi engelledin. Yazmak için önce engeli kaldır." : "Bu sohbete şu anda mesaj gönderilemiyor.",
    "CONVERSATION_BLOCKED"
  );
}

export async function report(conversation: GuestConversationDTO, by: ConversationSide, reason: ConversationReportReason): Promise<void> {
  await reportLimiter.assert(by === "CAPTAIN" ? conversation.captainId : conversation.guestEmail.toLowerCase(), TOO_MANY_REPORTS);
  const messages = await prisma.guestMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "desc" },
    take: REPORTED_MESSAGES,
    select: { senderType: true, senderName: true, content: true, createdAt: true },
  });
  const saved = await prisma.conversationReport.create({
    data: {
      conversationId: conversation.id,
      captainId: conversation.captainId,
      guestEmail: conversation.guestEmail.toLowerCase(),
      guestName: conversation.guestName,
      reportedBy: by,
      reason,
      messages: messages.reverse().map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
    },
    select: { id: true },
  });
  await sendMail({
    to: env.MAIL_REPLY_TO,
    tag: "conversation-report-team",
    idempotencyKey: `conversation-report:${saved.id}`,
    ...conversationReportForTeam({ id: saved.id, by, reason: CONVERSATION_REPORT_LABELS[reason] }),
  });
}

export function block(conversation: GuestConversationDTO, by: ConversationSide): Promise<void> {
  return guestConversationRepository.block(conversation.captainId, conversation.guestEmail, by);
}

export function unblock(conversation: GuestConversationDTO, by: ConversationSide): Promise<void> {
  return guestConversationRepository.unblock(conversation.captainId, conversation.guestEmail, by);
}

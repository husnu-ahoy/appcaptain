import {
  blockedLeak,
  CONVERSATION_REPORT_LABELS,
  findContactLeaks,
  guestContactVisible,
  LEAK_BLOCK_TEXT,
  SYSTEM_REPORT_LABELS,
  type ContactLeakKind,
  type ConversationReportReason,
  type ConversationSide,
  type GuestConversationDTO,
  type LeakBlockCode,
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

/* ------------------- Staying on AhoyBoat (shared contact-guard.ts) ------------------- */

/** Blocked tries of one side in one chat; the third one within a day goes to the team. */
const leakAttempts = new RateLimiter("leak-attempt", [{ limit: 1_000_000, ms: 24 * HOUR }]);
const REPORT_AT_ATTEMPT = 3;
/** A number sent in pieces ("0532", "123", "45 67"): the sender's last messages are read together. */
const PIECES = { messages: 5, withinMs: 30 * 60 * 1000 };
const HAS_NUMBER = /\d|s[ıi]f[ıi]r|\bbir\b|\biki\b|\b[üu][çc]\b|d[öo]rt|be[şs]|alt[ıi]|yedi|sekiz|dokuz|zero|one|two|three|four|five|six|seven|eight|nine/i;

export function refuseLeak(code: LeakBlockCode): never {
  throw new HttpError(422, LEAK_BLOCK_TEXT[code], code);
}

/** For a text that belongs to no conversation yet: a first question, the note of a booking request. */
export function assertNoLeak(text: string): void {
  const blocked = blockedLeak(text, { contactShared: false });
  if (blocked) refuseLeak(blocked.code);
}

/**
 * Refuses a message that carries a phone, an address, an account, a link or a
 * way to pay outside AhoyBoat. Once the conversation's booking stands both
 * sides already hold each other's contact card, so only the payment rules stay.
 */
export async function assertStaysOnPlatform(conversation: GuestConversationDTO, by: ConversationSide, content: string): Promise<void> {
  const contactShared = guestContactVisible(conversation.booking?.status);
  let blocked: { code: LeakBlockCode; kinds: ContactLeakKind[] } | null = blockedLeak(content, { contactShared });

  if (!blocked && !contactShared && HAS_NUMBER.test(content)) {
    const recent = await prisma.guestMessage.findMany({
      where: { conversationId: conversation.id, senderType: by, createdAt: { gte: new Date(Date.now() - PIECES.withinMs) } },
      orderBy: { createdAt: "desc" },
      take: PIECES.messages,
      select: { content: true },
    });
    const together = [...recent.reverse().map((m) => m.content), content].join("\n");
    if (recent.length > 0 && findContactLeaks(together).includes("PHONE")) blocked = { code: "CONTACT_BLOCKED", kinds: ["PHONE"] };
  }
  if (!blocked) return;

  // Counting and reporting must never turn the refusal into a server error.
  await noteAttempt(conversation, by, content).catch((err) => console.error("leak attempt: could not be recorded", err));
  refuseLeak(blocked.code);
}

async function noteAttempt(conversation: GuestConversationDTO, by: ConversationSide, content: string): Promise<void> {
  const { count } = await leakAttempts.hit(`${conversation.id}:${by}`);
  if (count !== REPORT_AT_ATTEMPT) return;
  const reason = by === "GUEST" ? "OFF_PLATFORM_GUEST" : "OFF_PLATFORM_CAPTAIN";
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
      reportedBy: "SYSTEM",
      reason,
      messages: [
        ...messages.reverse().map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
        // The refused text itself: it never reached the other side, the team reads it here.
        { senderType: by, senderName: "Engellenen mesaj", content, createdAt: new Date().toISOString() },
      ],
    },
    select: { id: true },
  });
  await sendMail({
    to: env.MAIL_REPLY_TO,
    tag: "conversation-report-team",
    idempotencyKey: `conversation-report:${saved.id}`,
    ...conversationReportForTeam({ id: saved.id, by: "SYSTEM", reason: SYSTEM_REPORT_LABELS[reason] }),
  });
}

export function block(conversation: GuestConversationDTO, by: ConversationSide): Promise<void> {
  return guestConversationRepository.block(conversation.captainId, conversation.guestEmail, by);
}

export function unblock(conversation: GuestConversationDTO, by: ConversationSide): Promise<void> {
  return guestConversationRepository.unblock(conversation.captainId, conversation.guestEmail, by);
}

import { z } from "zod";
import { guestContactVisible } from "../booking";

export const GuestSenderType = {
  CAPTAIN: "CAPTAIN",
  GUEST: "GUEST",
  SYSTEM: "SYSTEM",
} as const;
export type GuestSenderType = (typeof GuestSenderType)[keyof typeof GuestSenderType];

export interface GuestConversationBookingRef {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
}

export interface GuestConversationDTO {
  id: string;
  boatId: string | null;
  bookingId: string | null;
  captainId: string;
  guestEmail: string;
  guestName: string;
  lastMessage: string | null;
  lastAt: string;
  unreadCount: number;
  createdAt: string;
  boat: { id: string; name: string } | null;
  booking: GuestConversationBookingRef | null;
  /** The reader blocked the other side. Whether the other side blocked the reader is never told. */
  blockedByMe: boolean;
}

/** Who acts in a chat: reports and blocks work the same way for both. */
export type ConversationSide = "CAPTAIN" | "GUEST";

export const CONVERSATION_REPORT_REASONS = ["SPAM", "HARASSMENT", "OFFENSIVE", "FRAUD", "OTHER"] as const;
export type ConversationReportReason = (typeof CONVERSATION_REPORT_REASONS)[number];

/** For the team (admin panel, e-mail); the apps have their own texts. */
export const CONVERSATION_REPORT_LABELS: Record<ConversationReportReason, string> = {
  SPAM: "İstenmeyen mesaj ya da reklam",
  HARASSMENT: "Taciz ya da tehdit",
  OFFENSIVE: "Hakaret ya da uygunsuz içerik",
  FRAUD: "Dolandırıcılık şüphesi",
  OTHER: "Başka bir neden",
};

/**
 * Reports the system files by itself: someone kept trying to move a chat off
 * AhoyBoat (contact-guard.ts). `reportedBy` is "SYSTEM" on these.
 */
export const SYSTEM_REPORT_LABELS = {
  OFF_PLATFORM_GUEST: "Misafir iletişim ya da ödemeyi platform dışına taşımayı denedi",
  OFF_PLATFORM_CAPTAIN: "Kaptan iletişim ya da ödemeyi platform dışına taşımayı denedi",
} as const;
export type SystemReportReason = keyof typeof SYSTEM_REPORT_LABELS;

/** The reason of any report, filed by a person or by the system. */
export function conversationReportLabel(reason: string): string {
  return (
    CONVERSATION_REPORT_LABELS[reason as ConversationReportReason] ?? SYSTEM_REPORT_LABELS[reason as SystemReportReason] ?? reason
  );
}

export const conversationReportSchema = z.object({ reason: z.enum(CONVERSATION_REPORT_REASONS) });

/** A conversation as the captain sees it. */
export interface CaptainGuestConversationDTO extends Omit<GuestConversationDTO, "guestEmail"> {
  /** Null until the conversation's booking stands (see guestContactVisible); a question without a booking never shows it. */
  guestEmail: string | null;
}

/** Strips what the captain may not see yet. Every conversation the API hands to a captain goes through this. */
export function conversationForCaptain(conversation: GuestConversationDTO): CaptainGuestConversationDTO {
  return {
    ...conversation,
    guestEmail: guestContactVisible(conversation.booking?.status) ? conversation.guestEmail : null,
  };
}

/**
 * The state of one side's inbox in three numbers. The messages page asks for it
 * every few seconds and loads conversations and messages only when it changed.
 */
export interface GuestInboxPulse {
  /** Time of the newest message in any conversation; null without conversations. */
  at: string | null;
  count: number;
  /** Messages the captain has not opened yet; always 0 for the guest's side. */
  unread: number;
}

export interface GuestMessageDTO {
  id: string;
  conversationId: string;
  senderType: GuestSenderType;
  senderName: string;
  content: string;
  attachmentUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export const sendGuestMessageSchema = z.object({
  content: z.string().trim().min(1, "Mesaj boş olamaz").max(2000, "Mesaj çok uzun"),
});
export type SendGuestMessageInput = z.infer<typeof sendGuestMessageSchema>;

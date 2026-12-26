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
}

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

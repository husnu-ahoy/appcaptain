import type {
  ConversationSide,
  GuestConversationDTO,
  GuestInboxPulse,
  GuestMessageDTO,
  GuestSenderType,
} from "@ahoy/shared";

export interface CreateGuestMessageData {
  conversationId: string;
  senderType: GuestSenderType;
  senderName: string;
  content: string;
  attachmentUrl?: string | null;
}

export interface GetOrCreateConversationData {
  bookingId: string;
  captainId: string;
  guestName: string;
  guestEmail: string;
  boatId?: string | null;
  initialMessage?: string | null;
}

/** Rezervasyon öncesi ilan sayfasından başlatılan konuşma. */
export interface GetOrCreateInquiryData {
  boatId: string;
  captainId: string;
  guestName: string;
  guestEmail: string;
}

export interface GuestConversationRepository {
  listForCaptain(captainId: string): Promise<GuestConversationDTO[]>;
  getByIdForCaptain(
    id: string,
    captainId: string
  ): Promise<GuestConversationDTO | null>;
  getMessages(conversationId: string): Promise<GuestMessageDTO[]>;
  /** Marks non-captain messages read and resets the conversation unread counter. */
  markRead(conversationId: string): Promise<void>;
  createMessage(data: CreateGuestMessageData): Promise<GuestMessageDTO>;
  unreadCountForCaptain(captainId: string): Promise<number>;
  getOrCreateForBooking(
    data: GetOrCreateConversationData
  ): Promise<GuestConversationDTO>;
  /** Aynı misafir + tekne için açık (rezervasyonsuz) konuşmayı döner, yoksa oluşturur. */
  getOrCreateForInquiry(data: GetOrCreateInquiryData): Promise<GuestConversationDTO>;
  /** Misafirin (e-posta ile) tüm konuşmaları — rezervasyonlu ve rezervasyonsuz. */
  /** One cheap query: has anything changed in this captain's / guest's conversations? */
  pulseForCaptain(captainId: string): Promise<GuestInboxPulse>;
  pulseForGuest(guestEmail: string): Promise<GuestInboxPulse>;
  listForGuest(guestEmail: string): Promise<GuestConversationDTO[]>;
  getByIdForGuest(id: string, guestEmail: string): Promise<GuestConversationDTO | null>;
  /** Either side blocked the other. A block covers every conversation of the two, not one chat. */
  isBlocked(captainId: string, guestEmail: string): Promise<boolean>;
  block(captainId: string, guestEmail: string, by: ConversationSide): Promise<void>;
  /** Lifts only the side's own block. */
  unblock(captainId: string, guestEmail: string, by: ConversationSide): Promise<void>;
}

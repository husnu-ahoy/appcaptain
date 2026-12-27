import {
  GuestSenderType,
  type ConversationSide,
  type GuestConversationDTO,
  type GuestInboxPulse,
  type GuestMessageDTO,
} from "@ahoy/shared";
import { Prisma, prisma } from "../../client.js";
import type {
  CreateGuestMessageData,
  GetOrCreateConversationData,
  GetOrCreateInquiryData,
  GuestConversationRepository,
} from "../guest-conversation.repository.js";

const includeRefs = {
  boat: { select: { id: true, title: true } },
  booking: { select: { id: true, status: true, startDate: true, endDate: true } },
} satisfies Prisma.GuestConversationInclude;

type ConversationRow = Prisma.GuestConversationGetPayload<{ include: typeof includeRefs }>;
type MessageRow = Prisma.GuestMessageGetPayload<object>;

function toConversationDTO(row: ConversationRow, blockedByMe = false): GuestConversationDTO {
  return {
    id: row.id,
    boatId: row.boatId,
    bookingId: row.bookingId,
    captainId: row.captainId,
    guestEmail: row.guestEmail,
    guestName: row.guestName,
    lastMessage: row.lastMessage,
    lastAt: row.lastAt.toISOString(),
    unreadCount: row.unreadCount,
    createdAt: row.createdAt.toISOString(),
    boat: row.boat
      ? { id: row.boat.id, name: row.boat.title?.trim() || "İsimsiz tekne" }
      : null,
    booking: row.booking
      ? {
          id: row.booking.id,
          status: row.booking.status,
          startDate: row.booking.startDate.toISOString(),
          endDate: row.booking.endDate.toISOString(),
        }
      : null,
    blockedByMe,
  };
}

/** Conversations with the reader's own blocks marked (one query for the whole list). */
async function withBlocks(rows: ConversationRow[], reader: ConversationSide, who: { captainId: string } | { guestEmail: string }) {
  if (rows.length === 0) return [];
  const blocks = await prisma.conversationBlock.findMany({
    where: { ...who, blockedBy: reader },
    select: { captainId: true, guestEmail: true },
  });
  const blocked = new Set(blocks.map((b) => `${b.captainId} ${b.guestEmail}`));
  return rows.map((row) => toConversationDTO(row, blocked.has(`${row.captainId} ${row.guestEmail.toLowerCase()}`)));
}

function toMessageDTO(row: MessageRow): GuestMessageDTO {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderType: row.senderType as GuestSenderType,
    senderName: row.senderName,
    content: row.content,
    attachmentUrl: row.attachmentUrl,
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  };
}

async function pulse(where: Prisma.GuestConversationWhereInput): Promise<GuestInboxPulse> {
  const result = await prisma.guestConversation.aggregate({
    where,
    _max: { lastAt: true },
    _sum: { unreadCount: true },
    _count: { _all: true },
  });
  return {
    at: result._max.lastAt ? result._max.lastAt.toISOString() : null,
    count: result._count._all,
    unread: result._sum.unreadCount ?? 0,
  };
}

export class PrismaGuestConversationRepository
  implements GuestConversationRepository
{
  async listForCaptain(captainId: string) {
    const rows = await prisma.guestConversation.findMany({
      where: { captainId },
      orderBy: { lastAt: "desc" },
      include: includeRefs,
    });
    return withBlocks(rows, "CAPTAIN", { captainId });
  }

  async getByIdForCaptain(id: string, captainId: string) {
    const row = await prisma.guestConversation.findFirst({
      where: { id, captainId },
      include: includeRefs,
    });
    return row ? (await withBlocks([row], "CAPTAIN", { captainId }))[0]! : null;
  }

  async getMessages(conversationId: string) {
    const rows = await prisma.guestMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(toMessageDTO);
  }

  async markRead(conversationId: string) {
    await prisma.$transaction([
      prisma.guestMessage.updateMany({
        where: {
          conversationId,
          senderType: { not: GuestSenderType.CAPTAIN },
          isRead: false,
        },
        data: { isRead: true },
      }),
      prisma.guestConversation.update({
        where: { id: conversationId },
        data: { unreadCount: 0 },
      }),
    ]);
  }

  async createMessage(data: CreateGuestMessageData) {
    const [message] = await prisma.$transaction([
      prisma.guestMessage.create({
        data: {
          conversationId: data.conversationId,
          senderType: data.senderType,
          senderName: data.senderName,
          content: data.content,
          attachmentUrl: data.attachmentUrl ?? null,
          isRead: data.senderType === GuestSenderType.CAPTAIN,
        },
      }),
      prisma.guestConversation.update({
        where: { id: data.conversationId },
        data: {
          lastMessage: data.content,
          lastAt: new Date(),
          ...(data.senderType === GuestSenderType.GUEST
            ? { unreadCount: { increment: 1 } }
            : {}),
        },
      }),
    ]);
    return toMessageDTO(message);
  }

  async unreadCountForCaptain(captainId: string) {
    const result = await prisma.guestConversation.aggregate({
      where: { captainId },
      _sum: { unreadCount: true },
    });
    return result._sum.unreadCount ?? 0;
  }

  async getOrCreateForBooking(data: GetOrCreateConversationData) {
    const existing = await prisma.guestConversation.findUnique({
      where: { bookingId: data.bookingId },
      include: includeRefs,
    });
    if (existing) return toConversationDTO(existing);

    const created = await prisma.guestConversation.create({
      data: {
        bookingId: data.bookingId,
        captainId: data.captainId,
        guestName: data.guestName,
        guestEmail: data.guestEmail,
        boatId: data.boatId ?? null,
        lastMessage: data.initialMessage ?? null,
        unreadCount: data.initialMessage ? 1 : 0,
        ...(data.initialMessage
          ? {
              messages: {
                create: {
                  senderType: GuestSenderType.GUEST,
                  senderName: data.guestName,
                  content: data.initialMessage,
                },
              },
            }
          : {}),
      },
      include: includeRefs,
    });
    return toConversationDTO(created);
  }

  async getOrCreateForInquiry(data: GetOrCreateInquiryData) {
    const existing = await prisma.guestConversation.findFirst({
      where: {
        boatId: data.boatId,
        bookingId: null,
        guestEmail: { equals: data.guestEmail, mode: "insensitive" },
      },
      orderBy: { lastAt: "desc" },
      include: includeRefs,
    });
    if (existing) return toConversationDTO(existing);

    const created = await prisma.guestConversation.create({
      data: {
        boatId: data.boatId,
        captainId: data.captainId,
        guestName: data.guestName,
        guestEmail: data.guestEmail,
      },
      include: includeRefs,
    });
    return toConversationDTO(created);
  }

  pulseForCaptain(captainId: string) {
    return pulse({ captainId });
  }

  async pulseForGuest(guestEmail: string) {
    // unreadCount counts what the captain has not opened; it says nothing about the guest's side.
    return { ...(await pulse({ guestEmail: { equals: guestEmail, mode: "insensitive" } })), unread: 0 };
  }

  async listForGuest(guestEmail: string) {
    const rows = await prisma.guestConversation.findMany({
      where: { guestEmail: { equals: guestEmail, mode: "insensitive" } },
      orderBy: { lastAt: "desc" },
      include: includeRefs,
    });
    return withBlocks(rows, "GUEST", { guestEmail: guestEmail.toLowerCase() });
  }

  async getByIdForGuest(id: string, guestEmail: string) {
    const row = await prisma.guestConversation.findFirst({
      where: { id, guestEmail: { equals: guestEmail, mode: "insensitive" } },
      include: includeRefs,
    });
    return row ? (await withBlocks([row], "GUEST", { guestEmail: guestEmail.toLowerCase() }))[0]! : null;
  }

  async isBlocked(captainId: string, guestEmail: string) {
    return (await prisma.conversationBlock.count({ where: { captainId, guestEmail: guestEmail.toLowerCase() } })) > 0;
  }

  async block(captainId: string, guestEmail: string, by: ConversationSide) {
    // Skipping a row that is already there makes a double tap harmless.
    await prisma.conversationBlock.createMany({
      data: [{ captainId, guestEmail: guestEmail.toLowerCase(), blockedBy: by }],
      skipDuplicates: true,
    });
  }

  async unblock(captainId: string, guestEmail: string, by: ConversationSide) {
    await prisma.conversationBlock.deleteMany({ where: { captainId, guestEmail: guestEmail.toLowerCase(), blockedBy: by } });
  }
}

import { prisma } from "@ahoy/database";
import { consoleMailLogger, mailProvider, sendMails, type MailLogger, type OutgoingMail } from "./send.js";
import type { RenderedEmail } from "./layout.js";
import * as bookingMail from "./templates/booking.js";
import type { BookingMailData } from "./templates/booking.js";
import { guestCalendarUrls } from "../../modules/calendar-invites/booking-event.js";
import { env } from "../../config/env.js";
import { bookingPath } from "../booking-link.js";
import { webUrl } from "./links.js";
import * as messageMail from "./templates/messages.js";

/**
 * Booking and message e-mails. Each function loads what it needs, sends, and
 * never throws: the booking or message it reports on is already saved, and a
 * failed e-mail must not turn that into an error for the person who acted.
 * With no mail provider configured they return at once, without a query.
 */

/** A second message from the same side within this window gets no e-mail of its own. */
export const MESSAGE_QUIET_MS = 30 * 60 * 1000;

async function loadBooking(id: string) {
  const row = await prisma.booking.findUnique({
    where: { id },
    select: {
      id: true,
      guestName: true,
      guestEmail: true,
      guestCount: true,
      rentalType: true,
      startDate: true,
      endDate: true,
      startTime: true,
      endTime: true,
      totalPrice: true,
      estimatedPrice: true,
      respondBy: true,
      closedBy: true,
      currency: true,
      message: true,
      rejectionNote: true,
      boat: {
        select: {
          title: true,
          owner: { select: { email: true, fullName: true } },
          photos: { select: { publicUrl: true }, orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 1 },
        },
      },
    },
  });
  if (!row) return null;
  const data: BookingMailData = {
    id: row.id,
    boatTitle: row.boat.title?.trim() || "İsimsiz tekne",
    guestName: row.guestName,
    guestCount: row.guestCount,
    rentalType: row.rentalType,
    startDate: row.startDate,
    endDate: row.endDate,
    startTime: row.startTime,
    endTime: row.endTime,
    totalPrice: row.totalPrice,
    estimatedPrice: row.estimatedPrice,
    respondBy: row.respondBy,
    closedBy: row.closedBy,
    trackingUrl: webUrl(bookingPath(row.id)),
    currency: row.currency,
    message: row.message?.trim() || null,
    rejectionNote: row.rejectionNote?.trim() || null,
    captainName: row.boat.owner.fullName,
    photoUrl: row.boat.photos?.[0]?.publicUrl ?? null,
  };
  return { data, guestEmail: row.guestEmail, captainEmail: row.boat.owner.email };
}

async function run(what: string, log: MailLogger, work: () => Promise<OutgoingMail[]>): Promise<void> {
  if (!mailProvider()) return;
  try {
    const mails = await work();
    if (mails.length) await sendMails(mails, log);
  } catch (err) {
    log.warn({ what, error: err instanceof Error ? err.name : "unknown" }, "mail: could not prepare the e-mail");
  }
}

/** New request: the guest gets a receipt, the captain the request. */
export function notifyBookingRequested(bookingId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("booking-requested", log, async () => {
    const booking = await loadBooking(bookingId);
    if (!booking) return [];
    const mails: OutgoingMail[] = [
      {
        to: booking.guestEmail,
        tag: "booking-requested",
        idempotencyKey: `booking-requested:${bookingId}:guest`,
        ...bookingMail.guestRequestReceived(booking.data),
      },
    ];
    if (booking.captainEmail) {
      mails.push({
        to: booking.captainEmail,
        tag: "booking-request-captain",
        idempotencyKey: `booking-requested:${bookingId}:captain`,
        ...bookingMail.captainNewRequest(booking.data),
      });
    }
    return mails;
  });
}

type LoadedBooking = NonNullable<Awaited<ReturnType<typeof loadBooking>>>;

const toGuest = (b: LoadedBooking, tag: string, mail: RenderedEmail): OutgoingMail[] => [
  { to: b.guestEmail, tag, idempotencyKey: `${tag}:${b.data.id}:guest`, ...mail },
];
const toCaptain = (b: LoadedBooking, tag: string, mail: RenderedEmail): OutgoingMail[] =>
  b.captainEmail ? [{ to: b.captainEmail, tag: `${tag}-captain`, idempotencyKey: `${tag}:${b.data.id}:captain`, ...mail }] : [];

/** The booking stands. The captain hears about it only when the guest had the last word. */
export function notifyBookingApproved(bookingId: string, by: "CAPTAIN" | "GUEST" = "CAPTAIN", log: MailLogger = consoleMailLogger): Promise<void> {
  return run("booking-approved", log, async () => {
    const booking = await loadBooking(bookingId);
    if (!booking) return [];
    // The link is a convenience: without it the e-mail still goes out.
    const calendarUrl = await guestCalendarUrls([bookingId]).then((urls) => urls.get(bookingId), () => null);
    booking.data.calendarUrl = calendarUrl;
    return [
      ...toGuest(booking, "booking-approved", bookingMail.guestApproved(booking.data, by)),
      ...(by === "GUEST" ? toCaptain(booking, "booking-offer-accepted", bookingMail.captainOfferAccepted(booking.data)) : []),
    ];
  });
}

/** The captain asked another price than the estimate: the guest decides. */
export function notifyPriceOffered(bookingId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("booking-offer", log, async () => {
    const booking = await loadBooking(bookingId);
    return booking ? toGuest(booking, "booking-offer", bookingMail.guestOffer(booking.data)) : [];
  });
}

/** The guest gave it up. `paid`: money was collected, so the team has a refund to make. */
export function notifyGuestCancelled(
  bookingId: string,
  { from, paid }: { from: string; paid: boolean },
  log: MailLogger = consoleMailLogger
): Promise<void> {
  return run("booking-cancelled-by-guest", log, async () => {
    const booking = await loadBooking(bookingId);
    if (!booking) return [];
    const mails = toCaptain(
      booking,
      "booking-cancelled-by-guest",
      from === "APPROVED" ? bookingMail.captainCancelled(booking.data) : bookingMail.captainRequestWithdrawn(booking.data, from === "OFFERED")
    );
    if (from === "APPROVED") mails.push(...toGuest(booking, "booking-cancelled-by-guest", bookingMail.guestCancelledOwn(booking.data, paid)));
    if (paid) {
      mails.push({
        to: env.MAIL_REPLY_TO,
        tag: "booking-refund-team",
        idempotencyKey: `booking-refund-team:${bookingId}`,
        ...bookingMail.refundNeededForTeam(booking.data),
      });
    }
    return mails;
  });
}

/** Nobody answered before the deadline: both sides hear that the request is closed. */
export function notifyBookingExpired(bookingId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("booking-expired", log, async () => {
    const booking = await loadBooking(bookingId);
    if (!booking) return [];
    return [
      ...toGuest(booking, "booking-expired", bookingMail.guestExpired(booking.data)),
      ...toCaptain(booking, "booking-expired", bookingMail.captainExpired(booking.data)),
    ];
  });
}

/** The tour is over: both sides are asked for a rating. */
export function notifyReviewWanted(bookingId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("booking-review", log, async () => {
    const booking = await loadBooking(bookingId);
    if (!booking) return [];
    return [
      ...toGuest(booking, "booking-review", bookingMail.guestReviewWanted(booking.data)),
      ...toCaptain(booking, "booking-review", bookingMail.captainReviewWanted(booking.data)),
    ];
  });
}

export function notifyBookingRejected(bookingId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("booking-rejected", log, async () => {
    const booking = await loadBooking(bookingId);
    if (!booking) return [];
    return [
      { to: booking.guestEmail, tag: "booking-rejected", idempotencyKey: `booking-rejected:${bookingId}`, ...bookingMail.guestRejected(booking.data) },
    ];
  });
}

/** Cancelled by Ahoy (admin): both sides hear about it. */
export function notifyBookingCancelled(bookingId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("booking-cancelled", log, async () => {
    const booking = await loadBooking(bookingId);
    if (!booking) return [];
    const mails: OutgoingMail[] = [
      {
        to: booking.guestEmail,
        tag: "booking-cancelled",
        idempotencyKey: `booking-cancelled:${bookingId}:guest`,
        ...bookingMail.guestCancelled(booking.data),
      },
    ];
    if (booking.captainEmail) {
      mails.push({
        to: booking.captainEmail,
        tag: "booking-cancelled-captain",
        idempotencyKey: `booking-cancelled:${bookingId}:captain`,
        ...bookingMail.captainCancelled(booking.data),
      });
    }
    return mails;
  });
}

/**
 * Whether a new message deserves an e-mail: the first message of a
 * conversation, an answer to the other side, or the same side writing again
 * after a quiet spell. A burst of messages becomes one e-mail.
 */
export async function messageNeedsEmail(conversationId: string, messageId: string): Promise<boolean> {
  const latest = await prisma.guestMessage.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 3,
    select: { id: true, senderType: true, createdAt: true },
  });
  const index = latest.findIndex((m) => m.id === messageId);
  if (index === -1) return false; // an older message: never e-mail late
  if (index > 0) return false; // newer messages exist already; the newest one decides
  const current = latest[0]!;
  const previous = latest[1];
  if (!previous) return true;
  if (previous.senderType !== current.senderType) return true;
  return current.createdAt.getTime() - previous.createdAt.getTime() >= MESSAGE_QUIET_MS;
}

async function loadConversation(conversationId: string) {
  return prisma.guestConversation.findUnique({
    where: { id: conversationId },
    select: { guestEmail: true, guestName: true, captainId: true, boat: { select: { title: true } } },
  });
}

/** A guest (web customer) wrote: tell the captain. */
export function notifyGuestMessage(conversationId: string, messageId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("message-to-captain", log, async () => {
    if (!(await messageNeedsEmail(conversationId, messageId))) return [];
    const [conversation, message] = await Promise.all([
      loadConversation(conversationId),
      prisma.guestMessage.findUnique({ where: { id: messageId }, select: { content: true, senderName: true } }),
    ]);
    if (!conversation || !message) return [];
    const captain = await prisma.profile.findUnique({ where: { id: conversation.captainId }, select: { email: true, fullName: true } });
    if (!captain?.email) return [];
    return [
      {
        to: captain.email,
        tag: "message-to-captain",
        idempotencyKey: `message:${messageId}`,
        ...messageMail.newMessageForCaptain({
          boatTitle: conversation.boat?.title?.trim() || null,
          senderName: message.senderName || conversation.guestName,
          recipientName: captain.fullName,
          content: message.content,
        }),
      },
    ];
  });
}

/** The captain wrote: tell the guest. */
export function notifyCaptainMessage(conversationId: string, messageId: string, log: MailLogger = consoleMailLogger): Promise<void> {
  return run("message-to-guest", log, async () => {
    if (!(await messageNeedsEmail(conversationId, messageId))) return [];
    const [conversation, message] = await Promise.all([
      loadConversation(conversationId),
      prisma.guestMessage.findUnique({ where: { id: messageId }, select: { content: true, senderName: true } }),
    ]);
    if (!conversation || !message) return [];
    return [
      {
        to: conversation.guestEmail,
        tag: "message-to-guest",
        idempotencyKey: `message:${messageId}`,
        ...messageMail.newMessageForGuest({
          boatTitle: conversation.boat?.title?.trim() || null,
          senderName: message.senderName || "Kaptan",
          recipientName: conversation.guestName,
          content: message.content,
        }),
      },
    ];
  });
}

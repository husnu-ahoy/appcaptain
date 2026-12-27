import type { PushSettingsDTO } from "@ahoy/shared";
import { prisma } from "@ahoy/database";
import { runInBackground } from "../../lib/background.js";
import { bookingWhenShort, excerpt, firstName } from "../../lib/mail/templates/format.js";
import { consoleMailLogger, type MailLogger } from "../../lib/mail/send.js";
import { expoPush } from "./expo-push.js";

/**
 * Notifications on the captain's phone. They show on a locked screen, so they
 * never carry a phone number, an e-mail address or the text of a message.
 * Everything here runs after the answer and never fails the thing it reports on.
 */

const ALL_ON: PushSettingsDTO = { bookings: true, messages: true, listings: true };
const SETTINGS = { bookings: true, messages: true, listings: true } as const;
/** The phones used last; Expo takes at most 100 messages per call. */
const MAX_DEVICES = 20;

/** A phone belongs to whoever signed in on it last. */
export async function registerDevice(captainId: string, { token, platform }: { token: string; platform: string }): Promise<void> {
  const now = { captainId, platform, lastSeenAt: new Date() };
  await prisma.pushDevice.upsert({ where: { token }, create: { token, ...now }, update: now });
}

/** Only the captain's own phone; an unknown one is no error (signing out twice). */
export async function removeDevice(captainId: string, token: string): Promise<void> {
  await prisma.pushDevice.deleteMany({ where: { token, captainId } });
}

export async function getPushSettings(captainId: string): Promise<PushSettingsDTO> {
  return (await prisma.pushSettings.findUnique({ where: { captainId }, select: SETTINGS })) ?? ALL_ON;
}

export async function updatePushSettings(captainId: string, changes: Partial<PushSettingsDTO>): Promise<PushSettingsDTO> {
  return prisma.pushSettings.upsert({ where: { captainId }, create: { captainId, ...changes }, update: changes, select: SETTINGS });
}

interface Notice {
  title: string;
  body: string;
  url: string;
}

/** To every phone of the captain, unless this kind is switched off or the account is closed. */
export async function sendToCaptain(captainId: string, kind: keyof PushSettingsDTO, notice: Notice): Promise<void> {
  const devices = await prisma.pushDevice.findMany({
    where: { captainId, captain: { suspendedAt: null, deletedAt: null } },
    orderBy: { lastSeenAt: "desc" },
    take: MAX_DEVICES,
    select: { token: true },
  });
  if (devices.length === 0 || !(await getPushSettings(captainId))[kind]) return;

  const { title, body, url } = notice;
  const tickets = await expoPush.send(
    devices.map(({ token }) => ({ to: token, title, body, data: { url }, sound: "default", channelId: "default" }))
  );
  // The app was removed from these phones.
  const gone = devices.filter((_, i) => {
    const ticket = tickets[i];
    return ticket?.status === "error" && ticket.details?.error === "DeviceNotRegistered";
  });
  if (gone.length) await prisma.pushDevice.deleteMany({ where: { token: { in: gone.map((d) => d.token) } } });
}

function later(what: string, log: MailLogger, work: () => Promise<void>): void {
  runInBackground(
    what,
    async () => {
      try {
        await work();
      } catch (err) {
        log.warn({ what, error: err instanceof Error ? err.name : "unknown" }, "push: could not send the notification");
      }
    },
    { error: () => {} }
  );
}

export type BookingNews = "requested" | "accepted" | "cancelled" | "withdrawn" | "expired";

const BOOKING_TEXT: Record<BookingNews, { title: string; what: string }> = {
  requested: { title: "Yeni rezervasyon talebi", what: "Yanıtını bekliyor." },
  accepted: { title: "Teklifin kabul edildi", what: "Rezervasyon onaylandı." },
  cancelled: { title: "Rezervasyon iptal edildi", what: "Bu tarih yeniden açıldı." },
  withdrawn: { title: "Talep geri çekildi", what: "Misafir vazgeçti." },
  expired: { title: "Talebin süresi doldu", what: "Yanıt verilmediği için kapandı." },
};

export function pushBooking(news: BookingNews, bookingId: string, log: MailLogger = consoleMailLogger): void {
  later(`push-booking-${news}`, log, async () => {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: { startDate: true, endDate: true, guestCount: true, boat: { select: { ownerId: true } } },
    });
    if (!booking) return;
    const { title, what } = BOOKING_TEXT[news];
    await sendToCaptain(booking.boat.ownerId, "bookings", {
      title,
      body: `${bookingWhenShort(booking)}, ${booking.guestCount} kişi. ${what}`,
      url: `/booking/${bookingId}`,
    });
  });
}

export function pushGuestMessage(conversationId: string, log: MailLogger = consoleMailLogger): void {
  later("push-message", log, async () => {
    const conversation = await prisma.guestConversation.findUnique({
      where: { id: conversationId },
      select: { captainId: true, guestName: true, boat: { select: { title: true } } },
    });
    if (!conversation) return;
    const boat = conversation.boat?.title?.trim();
    await sendToCaptain(conversation.captainId, "messages", {
      title: "Yeni mesaj",
      // A name typed as an address or a number stays off the screen.
      body: `${safeName(conversation.guestName)} sana yazdı${boat ? ` (${excerpt(boat, 60)})` : ""}.`,
      url: `/conversation/${conversationId}`,
    });
  });
}

const safeName = (name: string) => {
  const first = firstName(name);
  return first && !/[@\d]/.test(first) ? first : "Misafir";
};

export function pushListing(boat: { id: string; ownerId: string }, decision: "approved" | "rejected", log: MailLogger = consoleMailLogger): void {
  later("push-listing", log, async () => {
    const row = await prisma.boat.findUnique({ where: { id: boat.id }, select: { title: true } });
    const name = excerpt(row?.title?.trim() || "Teknen", 60);
    await sendToCaptain(boat.ownerId, "listings", {
      title: decision === "approved" ? "İlanın yayında" : "İlanın için düzeltme gerekiyor",
      body: decision === "approved" ? `${name}: Misafirler artık görebilir.` : `${name}: Nedenini görmek için dokun.`,
      url: `/boat/${boat.id}`,
    });
  });
}

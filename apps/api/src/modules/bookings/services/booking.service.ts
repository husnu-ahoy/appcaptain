import type {
  BookingListQuery,
  CreateBookingInput,
} from "@ahoy/shared";
import {
  BoatStatus,
  ISTANBUL_OFFER_KIND_LABELS,
  ISTANBUL_OFFER_UNIT_LABELS,
  PLATFORM_COMMISSION_RATE,
  istanbulBookableOffers,
  isIstanbulBoat,
  isSampleListing,
  minRentalHours,
  readIstanbulProfile,
} from "@ahoy/shared";
import {
  bookingPaymentRepository,
  bookingRepository,
  guestConversationRepository,
} from "@ahoy/database";
import { badRequest, conflict, forbidden, HttpError, notFound } from "../../../lib/errors.js";
import { guestCalendarUrls } from "../../calendar-invites/booking-event.js";
import { syncBookingCalendar } from "../../calendar-invites/calendar.service.js";
import { notifyBookingApproved, notifyBookingRejected, notifyBookingRequested } from "../../../lib/mail/notify.js";

const fmtDay = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Open (PENDING) requests one guest may hold: every one of them blocks a
 * boat's calendar until the captain answers (audit A-17).
 */
export const MAX_OPEN_REQUESTS_PER_BOAT = 2;
export const MAX_OPEN_REQUESTS_TOTAL = 10;

export async function createBooking(input: CreateBookingInput) {
  // Only published listings take requests; drafts, suspended and rejected boats look missing.
  const boat = await bookingRepository.getBoatForBooking(input.boatId);
  if (!boat || boat.status !== BoatStatus.ACTIVE) throw notFound("Tekne bulunamadı");
  if (isSampleListing(boat.structuredRules)) {
    throw new HttpError(400, "Bu bir örnek ilan; rezervasyon kabul etmez.", "SAMPLE_LISTING");
  }
  assertFitsBoat(boat, input);
  assertMinimumHours(boat.structuredRules, input.startTime, input.endTime);
  const captainId = boat.ownerId;

  const open = await bookingRepository.countOpenRequests(input.guestEmail, input.boatId);
  if (open.forBoat >= MAX_OPEN_REQUESTS_PER_BOAT) {
    throw new HttpError(409, "Bu tekne için bekleyen talebin zaten var", "TOO_MANY_OPEN_REQUESTS");
  }
  if (open.total >= MAX_OPEN_REQUESTS_TOTAL) {
    throw new HttpError(
      409,
      "Çok sayıda bekleyen talebin var. Kaptanlar yanıtlayana kadar yeni talep gönderemezsin.",
      "TOO_MANY_OPEN_REQUESTS"
    );
  }

  const { offerIds, ...request } = input;
  const offerText = describeSelectedOffers(boat.structuredRules, offerIds);
  const message = [request.message?.trim(), offerText].filter(Boolean).join("\n\n") || null;

  const result = await bookingRepository.createIfAvailable({ ...request, message }, captainId);
  if (!result.ok) {
    throw conflict(
      `Bu tarihler için zaten bir rezervasyon var (${fmtDay(result.conflict.startDate)} → ${fmtDay(result.conflict.endDate)}).`
    );
  }
  const booking = result.booking;

  // Best-effort: open a guest conversation seeded from the request note so the
  // captain can reply. A messaging failure must not fail the booking itself.
  try {
    await guestConversationRepository.getOrCreateForBooking({
      bookingId: booking.id,
      captainId,
      guestName: booking.guestName,
      guestEmail: booking.guestEmail,
      boatId: booking.boatId,
      initialMessage: booking.message ?? null,
    });
  } catch {
    /* ignore — conversation can be created later */
  }

  // The guest gets a receipt and the captain the request (no-op without a mail provider).
  await notifyBookingRequested(booking.id);
  return booking;
}

const RENTAL_TYPE_OF_MODEL: Record<string, CreateBookingInput["rentalType"]> = {
  hourly: "HOURLY",
  daily: "DAILY",
  overnight: "STAY",
  weekly_charter: "WEEKLY",
};

/** The page enforces these too, but the request comes from the browser and can say anything. */
function assertFitsBoat(
  boat: { capacity?: number | null; listingModelKeys?: string[] },
  input: Pick<CreateBookingInput, "guestCount" | "rentalType" | "startDate" | "endDate" | "startTime" | "endTime">
) {
  if (boat.capacity && input.guestCount > boat.capacity) {
    throw new HttpError(400, `Bu tekne en fazla ${boat.capacity} misafir alır.`, "OVER_CAPACITY");
  }
  // Same fallback as the website (lib/pricing.ts): a model it does not know is booked by the day.
  const offered = (boat.listingModelKeys ?? []).map((key) => RENTAL_TYPE_OF_MODEL[key] ?? "DAILY");
  if (offered.length > 0 && !offered.includes(input.rentalType)) {
    throw new HttpError(400, "Bu tekne seçtiğin kiralama türünü sunmuyor.", "RENTAL_TYPE_NOT_OFFERED");
  }
  const sameDay = new Date(input.startDate).getTime() === new Date(input.endDate).getTime();
  if (sameDay && input.startTime && input.endTime && input.endTime <= input.startTime) {
    throw badRequest("Bitiş saati başlangıçtan sonra olmalı");
  }
}

/** Saatlik talepte kaptanın belirlediği en kısa turun altına inilemez. */
function assertMinimumHours(
  rules: Record<string, unknown> | null,
  startTime: string | null | undefined,
  endTime: string | null | undefined
) {
  const min = minRentalHours(rules);
  if (!min || !startTime || !endTime) return;
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  if (minutes(endTime) - minutes(startTime) < min * 60) {
    throw badRequest(`Bu teknede en kısa tur ${min} saat. Daha uzun bir saat aralığı seç.`);
  }
}

/**
 * İstanbul ilanında misafirin seçtiği menü / paket / ekstralar, kaptanın talepte
 * okuyacağı metin olarak. Fiyatlar ilandaki gibidir; kesin tutarı kaptan onayda yazar.
 */
export function describeSelectedOffers(
  rules: Record<string, unknown> | null,
  offerIds: string[] | undefined
): string | null {
  if (!offerIds || offerIds.length === 0) return null;
  if (!isIstanbulBoat(rules)) throw badRequest("Bu ilanda seçilebilir ekstra yok");
  const offers = istanbulBookableOffers(readIstanbulProfile(rules));
  const wanted = new Set(offerIds);
  const known = new Set(offers.map((o) => o.id));
  if ([...wanted].some((id) => !known.has(id))) {
    throw badRequest("Seçilen ekstralardan biri artık ilanda yok. Sayfayı yenileyip tekrar seç.");
  }
  // İlandaki sırayla: menüler, paketler, ekstralar.
  const picked = offers.filter((o) => wanted.has(o.id));
  const money = (n: number) => `₺${Math.round(n).toLocaleString("tr-TR")}`;
  const lines = picked.map(
    (o) => `• ${ISTANBUL_OFFER_KIND_LABELS[o.kind]}: ${o.name} — ${money(o.price)} ${ISTANBUL_OFFER_UNIT_LABELS[o.unit]}`
  );
  return ["Seçilen ekstralar:", ...lines].join("\n");
}

export async function getAvailability(boatId: string) {
  return bookingRepository.listAvailability(boatId);
}

export function listCaptainBookings(captainId: string, query: BookingListQuery) {
  return bookingRepository.listByCaptain(captainId, query);
}

export async function listByCustomerEmail(email: string | null) {
  if (!email) return { items: [] };
  const items = await bookingRepository.listByGuestEmail(email);
  // A list without the calendar links is better than no list.
  const urls = await guestCalendarUrls(items.map((b) => b.id)).catch(() => new Map<string, string>());
  return { items: items.map((b) => ({ ...b, calendarUrl: urls.get(b.id) ?? null })) };
}

async function loadOwnedBooking(id: string, captainId: string) {
  const booking = await bookingRepository.getById(id);
  if (!booking) throw notFound("Rezervasyon bulunamadı");
  if (booking.captainId !== captainId) {
    throw forbidden("Bu rezervasyona erişim yetkiniz yok");
  }
  return booking;
}

export async function approveBooking(
  id: string,
  captainId: string,
  totalPrice?: number | null
) {
  await loadOwnedBooking(id, captainId);
  const result = await bookingRepository.approveIfPending(id, totalPrice);
  if (!result.ok) {
    if (result.reason === "not_found") throw notFound("Rezervasyon bulunamadı");
    if (result.reason === "not_pending") {
      throw conflict("Yalnızca bekleyen talepler onaylanabilir");
    }
    throw conflict(
      `Bu tarihlerde onaylanmış başka bir rezervasyon var (${fmtDay(result.conflict.startDate)} → ${fmtDay(result.conflict.endDate)}).`
    );
  }
  const booking = result.booking;

  // Best-effort: open a PENDING payment record (gross - 15% commission) so the
  // captain sees expected earnings. Skipped when no amount is known yet.
  try {
    const amount = booking.totalPrice ?? 0;
    if (amount > 0 && !(await bookingPaymentRepository.existsForBooking(id))) {
      const commission = Math.round(amount * PLATFORM_COMMISSION_RATE * 100) / 100;
      await bookingPaymentRepository.create({
        bookingId: id,
        captainId: booking.captainId,
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        boatName: booking.boat?.name ?? "İsimsiz tekne",
        amount,
        commission,
        netAmount: Math.round((amount - commission) * 100) / 100,
        currency: booking.currency,
      });
    }
  } catch {
    /* ignore — payment can be reconciled later */
  }

  syncBookingCalendar(id);
  await notifyBookingApproved(id);
  return booking;
}

export async function rejectBooking(
  id: string,
  captainId: string,
  rejectionNote?: string | null
) {
  await loadOwnedBooking(id, captainId);
  const result = await bookingRepository.rejectIfOpen(id, rejectionNote);
  if (!result.ok) {
    throw conflict(
      result.reason === "paid"
        ? "Ödemesi alınmış rezervasyonu buradan iptal edemezsin. Destek ekibine yaz, iadeyle birlikte biz iptal edelim."
        : "Bu rezervasyon artık değiştirilemez"
    );
  }
  const booking = result.booking;
  syncBookingCalendar(id);
  await notifyBookingRejected(id);
  return booking;
}

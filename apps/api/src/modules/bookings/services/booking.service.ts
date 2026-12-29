import type {
  BookingDTO,
  BookingEstimateLine,
  BookingListQuery,
  CreateBookingInput,
} from "@ahoy/shared";
import {
  BoatStatus,
  BookingStatus,
  ISTANBUL_OFFER_KIND_LABELS,
  ISTANBUL_OFFER_UNIT_LABELS,
  PLATFORM_COMMISSION_RATE,
  RentalType,
  answerDeadline,
  clockMinutes,
  clockOf,
  estimateRental,
  istanbulBookableOffers,
  isIstanbulBoat,
  isSampleListing,
  offerCost,
  offerPeople,
  readIstanbulProfile,
  rentalTypeOfModel,
  tourDayOf,
  tourEnds,
  tourHours,
  tourStarts,
} from "@ahoy/shared";
import {
  bookingPaymentRepository,
  bookingRepository,
  guestConversationRepository,
} from "@ahoy/database";
import { badRequest, conflict, forbidden, HttpError, notFound } from "../../../lib/errors.js";
import { guestCalendarUrls } from "../../calendar-invites/booking-event.js";
import { syncBookingCalendar } from "../../calendar-invites/calendar.service.js";
import {
  notifyBookingApproved,
  notifyBookingRejected,
  notifyBookingRequested,
  notifyGuestCancelled,
  notifyPriceOffered,
} from "../../../lib/mail/notify.js";
import { bookingWhenShort } from "../../../lib/mail/templates/format.js";
import { bookingPath } from "../../../lib/booking-link.js";
import { assertAcceptable } from "../../../lib/objectionable.js";
import { assertNoLeak } from "../../guest-messaging/services/conversation-safety.service.js";
import { settleQuietly } from "./lifecycle.service.js";
import { guestCanCancel, reviewsFor } from "./tracking.service.js";

/** "16 Ocak, 10:00–12:00" or "16 Ocak – 18 Ocak": the time that is already taken. */
const taken = (r: { startDate: Date; endDate: Date; startTime: string | null; endTime: string | null }) =>
  `${bookingWhenShort(r)}${r.startTime && r.endTime ? `, ${r.startTime}–${r.endTime}` : ""}`;

/**
 * Open requests one guest may hold: every one of them blocks a boat's calendar
 * until it is answered or its deadline passes (audit A-17).
 */
export const MAX_OPEN_REQUESTS_PER_BOAT = 2;
export const MAX_OPEN_REQUESTS_TOTAL = 10;

export async function createBooking(input: CreateBookingInput) {
  if (input.message) {
    assertAcceptable(input.message);
    // The note reaches the captain before any approval: no phone, address or account in it.
    assertNoLeak(input.message);
  }
  // Only published listings take requests; drafts, suspended and rejected boats look missing.
  const boat = await bookingRepository.getBoatForBooking(input.boatId, input.startDate.slice(0, 10), input.endDate.slice(0, 10));
  if (!boat || boat.status !== BoatStatus.ACTIVE) throw notFound("Tekne bulunamadı");
  if (isSampleListing(boat.structuredRules)) {
    throw new HttpError(400, "Bu bir örnek ilan; rezervasyon kabul etmez.", "SAMPLE_LISTING");
  }
  assertFitsBoat(boat, input);
  assertHours(boat.structuredRules, input);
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

  const { offerIds, offerCounts, ...sent } = input;
  // Only an hourly tour has hours; anywhere else they would leave the rest of the day open.
  const request = sent.rentalType === RentalType.HOURLY ? sent : { ...sent, startTime: null, endTime: null };
  const offerText = describeSelectedOffers(boat.structuredRules, offerIds, input.guestCount, offerCounts);
  const message = [request.message?.trim(), offerText].filter(Boolean).join("\n\n") || null;

  const result = await bookingRepository.createIfAvailable(
    { ...request, message, ...estimateFor(boat, input), respondBy: answerDeadline(request) },
    captainId
  );
  if (!result.ok) {
    if (!result.conflict) throw notFound("Tekne bulunamadı");
    throw conflict(
      `Seçtiğin zamanda tekne dolu (${taken(result.conflict)}). Başka bir gün ya da saat seç.`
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

/** The page enforces these too, but the request comes from the browser and can say anything. */
function assertFitsBoat(
  boat: { capacity?: number | null; listingModelKeys?: string[] },
  input: Pick<CreateBookingInput, "guestCount" | "rentalType" | "startDate" | "endDate" | "startTime" | "endTime">
) {
  if (boat.capacity && input.guestCount > boat.capacity) {
    throw new HttpError(400, `Bu tekne en fazla ${boat.capacity} misafir alır.`, "OVER_CAPACITY");
  }
  // Same fallback as the website (lib/pricing.ts): a model it does not know is booked by the day.
  const offered = (boat.listingModelKeys ?? []).map(rentalTypeOfModel);
  if (offered.length > 0 && !offered.includes(input.rentalType)) {
    throw new HttpError(400, "Bu tekne seçtiğin kiralama türünü sunmuyor.", "RENTAL_TYPE_NOT_OFFERED");
  }
}

/** Hourly tours: both hours, on one day, within the boat's working hours and the captain's shortest tour. */
function assertHours(rules: Record<string, unknown> | null, input: Pick<CreateBookingInput, "rentalType" | "startDate" | "endDate" | "startTime" | "endTime">) {
  if (input.rentalType !== RentalType.HOURLY) return;
  const { startTime, endTime } = input;
  if (!startTime || !endTime) throw badRequest("Turun başlangıç ve bitiş saatini seç");
  if (input.startDate.slice(0, 10) !== input.endDate.slice(0, 10)) throw badRequest("Saatlik tur tek bir gün için ayrılır");
  const day = tourDayOf(rules);
  const start = clockMinutes(startTime);
  const end = start + tourHours(startTime, endTime) * 60;
  if (startTime === endTime || (!isIstanbulBoat(rules) && end > 1440)) throw badRequest("Bitiş saati başlangıçtan sonra olmalı");
  if (day.minHours && end - start < day.minHours * 60) {
    throw badRequest(`Bu teknede en kısa tur ${day.minHours} saat. Daha uzun bir saat aralığı seç.`);
  }
  if (isIstanbulBoat(rules) && !(tourStarts(day).includes(start) && tourEnds(day, start).includes(end))) {
    throw badRequest(`Bu tekne ${clockOf(day.open)}–${clockOf(day.close)} saatleri arasında tur yapıyor. Bu aralıkta bir saat seç.`);
  }
}

/** The sum the guest saw on the page, worked out again from the listing: the browser's own number is never used. */
export function estimateFor(
  boat: Pick<NonNullable<Awaited<ReturnType<typeof bookingRepository.getBoatForBooking>>>, "structuredRules" | "pricing" | "dayPrices">,
  input: CreateBookingInput
): { estimatedPrice: number | null; estimateLines: BookingEstimateLine[] | null } {
  const none = { estimatedPrice: null, estimateLines: null };
  const option = (boat.pricing ?? []).find((p) => rentalTypeOfModel(p.listingModelKey) === input.rentalType);
  if (!option) return none;
  const profile = isIstanbulBoat(boat.structuredRules) ? readIstanbulProfile(boat.structuredRules) : null;
  const rental = estimateRental(
    option,
    input.startDate.slice(0, 10),
    input.endDate.slice(0, 10),
    input.startTime,
    input.endTime,
    boat.dayPrices,
    profile?.pricing?.hourPrices
  );
  if (!rental) return none;
  const hours = rental.unit === "hour" ? rental.count : 1;
  const picked = profile ? istanbulBookableOffers(profile).filter((o) => input.offerIds?.includes(o.id)) : [];
  const cents = (n: number) => Math.round(n * 100) / 100;
  const lines = [
    { label: `Tekne kirası, ${rental.count.toLocaleString("tr-TR")} ${UNIT_LABEL[rental.unit]}`, amount: cents(rental.total) },
    ...picked.map((o) => {
      const people = offerPeople(o, input.guestCount, input.offerCounts);
      return { label: o.unit === "person" ? `${o.name}, ${people} kişi` : o.name, amount: cents(offerCost(o, people, hours)) };
    }),
  ];
  return { estimatedPrice: cents(lines.reduce((sum, l) => sum + l.amount, 0)), estimateLines: lines };
}

const UNIT_LABEL = { hour: "saat", day: "gün", night: "gece", week: "hafta" } as const;

/**
 * İstanbul ilanında misafirin seçtiği menü / paket / ekstralar, kaptanın talepte
 * okuyacağı metin olarak. Fiyatlar ilandaki gibidir; kesin tutarı kaptan onayda yazar.
 */
export function describeSelectedOffers(
  rules: Record<string, unknown> | null,
  offerIds: string[] | undefined,
  guests: number,
  counts?: Record<string, number>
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
    (o) => `• ${ISTANBUL_OFFER_KIND_LABELS[o.kind]}: ${o.name} — ${money(o.price)} ${ISTANBUL_OFFER_UNIT_LABELS[o.unit]}${o.unit === "person" ? `, ${offerPeople(o, guests, counts)} kişi` : ""}`
  );
  return ["Seçilen ekstralar:", ...lines].join("\n");
}

export async function getAvailability(boatId: string) {
  return bookingRepository.listAvailability(boatId);
}

export async function listCaptainBookings(captainId: string, query: BookingListQuery) {
  await settleQuietly({ captainId });
  const list = await bookingRepository.listByCaptain(captainId, query);
  const done = list.bookings.filter((b) => b.status === BookingStatus.COMPLETED).map((b) => b.id);
  const reviews = done.length > 0 ? await bookingRepository.listReviews(done) : [];
  return { ...list, bookings: list.bookings.map((b) => ({ ...b, reviews: reviewsFor("CAPTAIN", b, reviews) })) };
}

export async function listByCustomerEmail(email: string | null) {
  if (!email) return { items: [] };
  await settleQuietly({ guestEmail: email });
  const items = await bookingRepository.listByGuestEmail(email);
  // A list without the calendar links is better than no list.
  const urls = await guestCalendarUrls(items.map((b) => b.id)).catch(() => new Map<string, string>());
  return { items: items.map((b) => ({ ...b, calendarUrl: urls.get(b.id) ?? null, trackingPath: bookingPath(b.id) })) };
}

export async function loadOwnedBooking(id: string, captainId: string) {
  await settleQuietly({ id });
  const booking = await bookingRepository.getById(id);
  if (!booking) throw notFound("Rezervasyon bulunamadı");
  if (booking.captainId !== captainId) {
    throw forbidden("Bu rezervasyona erişim yetkiniz yok");
  }
  return booking;
}

function assertAnswered(result: Awaited<ReturnType<typeof bookingRepository.acceptOffer>>, notWaiting: string): BookingDTO {
  if (result.ok) return result.booking;
  if (result.reason === "not_found") throw notFound("Rezervasyon bulunamadı");
  if (result.reason === "not_pending") throw conflict(notWaiting);
  throw conflict(`Bu zamanda tekne artık dolu (${taken(result.conflict)}).`);
}

/** The booking stands: payment record, calendar invitations and e-mails. */
async function onConfirmed(booking: BookingDTO, by: "CAPTAIN" | "GUEST") {
  // Best-effort: open a PENDING payment record (gross - 15% commission) so the
  // captain sees expected earnings.
  try {
    const amount = booking.totalPrice ?? 0;
    if (amount > 0 && !(await bookingPaymentRepository.existsForBooking(booking.id))) {
      const commission = Math.round(amount * PLATFORM_COMMISSION_RATE * 100) / 100;
      await bookingPaymentRepository.create({
        bookingId: booking.id,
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

  syncBookingCalendar(booking.id);
  await notifyBookingApproved(booking.id, by);
}

/**
 * The captain's yes. With the sum the guest already saw the booking stands at
 * once; any other price goes to the guest, who accepts it or not.
 */
export async function approveBooking(id: string, captainId: string, totalPrice: number) {
  const before = await loadOwnedBooking(id, captainId);
  if (before.status === BookingStatus.EXPIRED) throw conflict("Bu talebin yanıt süresi doldu");
  const booking = assertAnswered(
    await bookingRepository.approveIfPending(id, totalPrice, answerDeadline(before)),
    "Yalnızca bekleyen talepler onaylanabilir"
  );
  if (booking.status === BookingStatus.OFFERED) await notifyPriceOffered(id);
  else await onConfirmed(booking, "CAPTAIN");
  return booking;
}

/** The guest agrees to the captain's price. */
export async function acceptOffer(booking: BookingDTO) {
  if (booking.status === BookingStatus.EXPIRED) throw conflict("Bu teklifin süresi doldu");
  const accepted = assertAnswered(await bookingRepository.acceptOffer(booking.id), "Onay bekleyen bir fiyat yok");
  await onConfirmed(accepted, "GUEST");
  return accepted;
}

/** The guest gives the booking up, or says no to the captain's price. */
export async function cancelAsGuest(booking: BookingDTO) {
  if (!guestCanCancel(booking)) {
    throw conflict(
      booking.status === BookingStatus.APPROVED
        ? "Tur başladıktan sonra buradan iptal edilemez. Destek ekibimize yaz."
        : "Bu rezervasyon artık değiştirilemez"
    );
  }
  const result = await bookingRepository.cancelByGuest(booking.id);
  if (!result.ok) throw conflict("Bu rezervasyon artık değiştirilemez");
  syncBookingCalendar(booking.id);
  await notifyGuestCancelled(booking.id, { from: result.from, paid: result.paid });
  return result.booking;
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

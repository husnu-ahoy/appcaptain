import { bookingRepository, prisma } from "@ahoy/database";
import {
  BookingStatus,
  REVIEW_WINDOW_DAYS,
  rentalStartsAt,
  type BookingDTO,
  type BookingReviewDTO,
  type BookingReviewsDTO,
  type ReviewScores,
  type BookingTrackingDTO,
} from "@ahoy/shared";
import type { BookingReviewRow, ReviewAuthor } from "@ahoy/database";
import { conflict, notFound } from "../../../lib/errors.js";
import { readBookingLink } from "../../../lib/booking-link.js";
import { reference } from "../../../lib/mail/templates/format.js";
import { guestCalendarUrls } from "../../calendar-invites/booking-event.js";
import { settleQuietly } from "./lifecycle.service.js";

const COLLECTED = new Set(["PAID", "PAYOUT_SENT"]);
const OPEN = new Set<string>([BookingStatus.PENDING, BookingStatus.OFFERED]);

/** Until the tour starts; from then on the captain and the team sort it out with the guest. */
export function guestCanCancel(b: Pick<BookingDTO, "status" | "startDate" | "endDate" | "startTime" | "endTime">, now = new Date()) {
  return OPEN.has(b.status) || (b.status === BookingStatus.APPROVED && rentalStartsAt(b) > now);
}

const reviewWindowOpen = (completedAt: string | null, now: Date) =>
  !!completedAt && Date.parse(completedAt) + REVIEW_WINDOW_DAYS * 86_400_000 > now.getTime();

const reviewDto = (r: BookingReviewRow | undefined): BookingReviewDTO | null =>
  r ? { rating: r.rating, comment: r.comment, createdAt: r.createdAt.toISOString() } : null;

export function reviewsFor(
  side: ReviewAuthor,
  b: Pick<BookingDTO, "id" | "status" | "completedAt">,
  rows: BookingReviewRow[],
  now = new Date()
): BookingReviewsDTO {
  const of = rows.filter((r) => r.bookingId === b.id);
  const mine = of.find((r) => r.author === side);
  const open = b.status === BookingStatus.COMPLETED && reviewWindowOpen(b.completedAt, now);
  return {
    canReview: open && !mine,
    mine: reviewDto(mine),
    // Written before the other side's words are read, so nobody answers a rating with a rating.
    theirs: mine || !open ? reviewDto(of.find((r) => r.author !== side)) : null,
  };
}

/** The booking behind a link; a wrong link and a deleted booking look the same. */
export async function bookingOfLink(code: string): Promise<BookingDTO> {
  const id = readBookingLink(code);
  if (!id) throw notFound("Rezervasyon bulunamadı");
  await settleQuietly({ id });
  const booking = await bookingRepository.getById(id);
  if (!booking) throw notFound("Rezervasyon bulunamadı");
  return booking;
}

export async function trackingView(booking: BookingDTO): Promise<BookingTrackingDTO> {
  const standing = booking.status === BookingStatus.APPROVED;
  const [extra, reviews, urls] = await Promise.all([
    prisma.booking.findUnique({
      where: { id: booking.id },
      select: {
        bookingPayment: { select: { status: true } },
        boat: {
          select: {
            latitude: true,
            longitude: true,
            owner: { select: { fullName: true, phone: true, email: true } },
            featureValues: { where: { featureKey: { in: ["marina", "city"] } }, select: { featureKey: true, value: true } },
          },
        },
      },
    }),
    bookingRepository.listReviews([booking.id]),
    // The page without the calendar link is better than no page.
    guestCalendarUrls([booking.id]).catch(() => new Map<string, string>()),
  ]);
  const place = (key: string) => extra?.boat.featureValues.find((f) => f.featureKey === key)?.value?.trim() || null;
  return {
    reference: reference(booking.id),
    status: booking.status,
    boat: { id: booking.boatId, name: booking.boat?.name ?? "Tekne", coverPhoto: booking.boat?.coverPhoto ?? null },
    guestName: booking.guestName,
    guestCount: booking.guestCount,
    rentalType: booking.rentalType,
    startDate: booking.startDate,
    endDate: booking.endDate,
    startTime: booking.startTime,
    endTime: booking.endTime,
    currency: booking.currency,
    estimatedPrice: booking.estimatedPrice,
    estimateLines: booking.estimateLines,
    totalPrice: booking.totalPrice,
    respondBy: OPEN.has(booking.status) ? booking.respondBy : null,
    closedBy: booking.closedBy,
    // The team's own note on a cancellation is internal.
    rejectionNote: booking.status === BookingStatus.REJECTED ? booking.rejectionNote : null,
    canCancel: guestCanCancel(booking),
    paid: COLLECTED.has(extra?.bookingPayment?.status ?? ""),
    boarding: standing
      ? {
          captainName: extra?.boat.owner.fullName?.trim() || null,
          // Shown only while the booking stands: `boarding` is null before the yes and after the tour.
          captainPhone: extra?.boat.owner.phone?.trim() || null,
          captainEmail: extra?.boat.owner.email?.trim() || null,
          place: [place("marina"), place("city")].filter(Boolean).join(", ") || null,
          latitude: extra?.boat.latitude ?? null,
          longitude: extra?.boat.longitude ?? null,
          calendarUrl: urls.get(booking.id) ?? null,
        }
      : null,
    reviews: reviewsFor("GUEST", booking, reviews),
  };
}

export async function addReview(booking: BookingDTO, side: ReviewAuthor, input: { rating: number; comment?: string | null; scores?: ReviewScores | null }) {
  const reviews = reviewsFor(side, booking, await bookingRepository.listReviews([booking.id]));
  if (reviews.mine) throw conflict("Bu tur için zaten değerlendirme yaptın");
  if (!reviews.canReview) throw conflict("Değerlendirme yalnız tamamlanan turdan sonraki 30 gün içinde yapılabilir");
  const added = await bookingRepository.addReview(booking.id, side, {
    rating: input.rating,
    comment: input.comment?.trim() || null,
    ...(input.scores && Object.keys(input.scores).length > 0 ? { scores: input.scores } : {}),
  });
  if (!added) throw conflict("Bu tur için zaten değerlendirme yaptın");
}

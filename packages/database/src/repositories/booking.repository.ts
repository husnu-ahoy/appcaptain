import type {
  BookingBlockedRange,
  BookingCloser,
  BookingDTO,
  BookingEstimateLine,
  BookingListQuery,
  BookingListResponse,
  BookingStatus,
  CreateBookingInput,
  RentalTimes,
  RentalType,
  ReviewScores,
} from "@ahoy/shared";
import type { BookingWindow } from "./occupancy.js";

export type RejectBookingResult =
  | { ok: true; booking: BookingDTO }
  | { ok: false; reason: "closed" | "paid" };

export interface BookingRepository {
  /**
   * Creates the booking only if no open or approved booking takes the same time. The check
   * and the insert run in one transaction that locks the boat row, so two
   * concurrent requests for the same dates cannot both succeed.
   */
  createIfAvailable(input: NewBooking, captainId: string): Promise<CreateBookingResult>;
  getById(id: string): Promise<BookingDTO | null>;
  /** Captain's incoming requests, scoped by captainId. */
  listByCaptain(
    captainId: string,
    query: BookingListQuery
  ): Promise<BookingListResponse>;
  /**
   * The captain's yes with a price. The estimate the guest already saw makes the
   * booking APPROVED; any other price is OFFERED and waits for the guest.
   * Refused if another APPROVED booking overlaps (boat row locked).
   */
  approveIfPending(id: string, totalPrice: number, offerDeadline: Date): Promise<ApproveBookingResult>;
  /** OFFERED → APPROVED: the guest agrees to the captain's price. Same checks as an approval. */
  acceptOffer(id: string): Promise<ApproveBookingResult>;
  /** The guest gives the booking up: any open state, or an approved one, → CANCELLED. */
  cancelByGuest(id: string): Promise<{ ok: true; booking: BookingDTO; from: BookingStatus; paid: boolean } | { ok: false }>;
  /** Open bookings whose deadline has passed, and approved ones whose last day is behind us. */
  listDue(now: Date, scope: DueScope, limit: number): Promise<DueBooking[]>;
  /** PENDING/OFFERED → EXPIRED; false when somebody answered meanwhile. */
  expire(id: string, from: BookingStatus): Promise<boolean>;
  /** APPROVED → COMPLETED; false when it changed meanwhile. */
  complete(id: string, at: Date): Promise<boolean>;
  /** One rating per side; false when this side already has one. */
  addReview(bookingId: string, author: ReviewAuthor, input: { rating: number; comment: string | null; scores?: ReviewScores }): Promise<boolean>;
  listReviews(bookingIds: string[]): Promise<BookingReviewRow[]>;
  /** Guests' reviews the website may show, newest first; of these boats, or of all. */
  listPublicReviews(boatIds: string[] | undefined, now: Date): Promise<PublicReviewRow[]>;
  /** Taken times of every published boat around these days, by boat. */
  listTaken(from: Date, to: Date): Promise<Map<string, RentalTimes[]>>;
  /** PENDING/APPROVED → REJECTED, unless it is already closed or its payment was collected. */
  rejectIfOpen(id: string, rejectionNote?: string | null): Promise<RejectBookingResult>;
  /** Boat owner (Profile id) — used to scope captain access. */
  getBoatCaptainId(boatId: string): Promise<string | null>;
  /** What a booking request is checked against: status, capacity and the rental models on offer. */
  getBoatForBooking(
    boatId: string,
    from: string,
    to: string
  ): Promise<{
    ownerId: string;
    status: string;
    structuredRules: Record<string, unknown> | null;
    /** Most guests the captain allows; null when not stated. */
    capacity: number | null;
    /** Empty when the boat has no price at all. */
    listingModelKeys: string[];
    pricing: Array<{ listingModelKey: string; price: number }>;
    /** Prices the captain gave to single days, from `from` to `to` ("2027-01-16"). */
    dayPrices: Array<{ date: string; listingModelKey: string; price: number }>;
  } | null>;
  /** Future busy ranges for availability calendars. */
  listAvailability(boatId: string): Promise<BookingBlockedRange[]>;
  /** Logged-in customer's own bookings — matched by account email (no customerId column exists). */
  listByGuestEmail(email: string): Promise<BookingDTO[]>;
  /**
   * Unanswered requests and offers this guest (by e-mail, case-insensitive) already has: for
   * one boat and across all boats. Used to cap open requests per guest.
   */
  countOpenRequests(guestEmail: string, boatId: string): Promise<OpenRequestCounts>;
}

export type OpenRequestCounts = { forBoat: number; total: number };

export type NewBooking = CreateBookingInput & {
  estimatedPrice: number | null;
  estimateLines: BookingEstimateLine[] | null;
  respondBy: Date;
};

export type ReviewAuthor = "GUEST" | "CAPTAIN";
export interface BookingReviewRow {
  bookingId: string;
  author: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

export interface PublicReviewRow {
  id: string;
  boatId: string;
  guestName: string;
  guestCount: number;
  rentalType: `${RentalType}`;
  rating: number;
  comment: string | null;
  scores: unknown;
  createdAt: Date;
}

/** Whose bookings to look at; empty: all of them. */
export interface DueScope {
  id?: string;
  boatId?: string;
  captainId?: string;
  guestEmail?: string;
}
export interface DueBooking extends BookingWindow {
  id: string;
  status: BookingStatus;
}

export type BookingRange = { startDate: Date; endDate: Date; startTime: string | null; endTime: string | null };

export type CreateBookingResult =
  | { ok: true; booking: BookingDTO }
  /** null: the listing was taken down in the meantime. */
  | { ok: false; conflict: BookingRange | null };

export type ApproveBookingResult =
  | { ok: true; booking: BookingDTO }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "not_pending" }
  | { ok: false; reason: "conflict"; conflict: BookingRange };

export interface BookingRow {
  id: string;
  boatId: string;
  captainId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string | null;
  guestCount: number;
  rentalType: string;
  startDate: Date;
  endDate: Date;
  startTime: string | null;
  endTime: string | null;
  totalPrice: number | null;
  currency: string;
  message: string | null;
  status: string;
  rejectionNote: string | null;
  estimatedPrice: number | null;
  estimateLines: unknown;
  respondBy: Date | null;
  closedBy: string | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  boat?: {
    id: string;
    title: string | null;
    photos?: { publicUrl: string | null }[];
  } | null;
}

export function toBookingDTO(row: BookingRow): BookingDTO {
  return {
    id: row.id,
    boatId: row.boatId,
    captainId: row.captainId,
    guestName: row.guestName,
    guestEmail: row.guestEmail,
    guestPhone: row.guestPhone,
    guestCount: row.guestCount,
    rentalType: row.rentalType as BookingDTO["rentalType"],
    startDate: row.startDate.toISOString(),
    endDate: row.endDate.toISOString(),
    startTime: row.startTime,
    endTime: row.endTime,
    totalPrice: row.totalPrice,
    currency: row.currency,
    message: row.message,
    status: row.status as BookingStatus,
    rejectionNote: row.rejectionNote,
    estimatedPrice: row.estimatedPrice,
    estimateLines: (row.estimateLines as BookingEstimateLine[] | null) ?? null,
    respondBy: row.respondBy?.toISOString() ?? null,
    closedBy: row.closedBy as BookingCloser | null,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    boat: row.boat
      ? {
          id: row.boat.id,
          name: row.boat.title?.trim() || "İsimsiz tekne",
          coverPhoto: row.boat.photos?.[0]?.publicUrl ?? null,
        }
      : null,
  };
}

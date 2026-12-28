import type { BookingStatus, RentalType } from "../enums";

/** Lightweight reference to the boat a booking targets. */
export interface BookingBoatRefDTO {
  id: string;
  name: string;
  coverPhoto: string | null;
}

export interface BookingDTO {
  id: string;
  boatId: string;
  captainId: string;

  guestName: string;
  guestEmail: string;
  guestPhone: string | null;
  guestCount: number;

  rentalType: RentalType;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;

  totalPrice: number | null;
  currency: string;
  message: string | null;

  /** What the guest saw when sending the request, worked out by the API; null when the boat has no such price. */
  estimatedPrice: number | null;
  estimateLines: BookingEstimateLine[] | null;
  /** Answer deadline: the captain's while PENDING, the guest's while OFFERED. */
  respondBy: string | null;
  /** Who cancelled, or who let the deadline pass (EXPIRED). */
  closedBy: BookingCloser | null;
  completedAt: string | null;

  status: BookingStatus;
  rejectionNote: string | null;

  createdAt: string | Date;
  updatedAt: string | Date;

  boat: BookingBoatRefDTO | null;
  /** "Add to Google Calendar" link of an approved, upcoming booking (guest's own list only). */
  calendarUrl?: string | null;
  /** The booking's own page on the website (guest's own list only). */
  trackingPath?: string;
  /** Captain's list only. */
  reviews?: BookingReviewsDTO;
}

/** A booking as its captain sees it. */
export interface CaptainBookingDTO extends Omit<BookingDTO, "guestEmail"> {
  /** Null, like guestPhone, until the booking stands (see guestContactVisible). */
  guestEmail: string | null;
  guestContactVisible: boolean;
}

export interface BookingEstimateLine {
  label: string;
  amount: number;
}

export type BookingCloser = "GUEST" | "CAPTAIN" | "ADMIN";

export interface BookingReviewDTO {
  rating: number;
  comment: string | null;
  createdAt: string;
}

/** Each side sees the other's words only after writing its own, or once the window has closed. */
export interface BookingReviewsDTO {
  canReview: boolean;
  mine: BookingReviewDTO | null;
  theirs: BookingReviewDTO | null;
}

/** One booking on its own page: opened with the link in the e-mails, no account needed. */
export interface BookingTrackingDTO {
  reference: string;
  status: BookingStatus;
  boat: { id: string; name: string; coverPhoto: string | null };
  guestName: string;
  guestCount: number;
  rentalType: RentalType;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  currency: string;
  estimatedPrice: number | null;
  estimateLines: BookingEstimateLine[] | null;
  totalPrice: number | null;
  respondBy: string | null;
  closedBy: BookingCloser | null;
  /** The captain's reason for a refusal. */
  rejectionNote: string | null;
  canCancel: boolean;
  /** Money was collected: a cancellation needs a refund by the team. */
  paid: boolean;
  /** Only once the booking stands. */
  boarding: {
    captainName: string | null;
    /** How the guest reaches the captain; handed out only with a standing booking. */
    captainPhone: string | null;
    captainEmail: string | null;
    place: string | null;
    latitude: number | null;
    longitude: number | null;
    calendarUrl: string | null;
  } | null;
  reviews: BookingReviewsDTO;
}

export interface CreateBookingInput {
  boatId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestCount: number;
  rentalType: RentalType;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  message?: string | null;
  /** İstanbul ilanında misafirin seçtiği menü / paket / ekstra kimlikleri. */
  offerIds?: string[];
  /** Kişi başı fiyatlı seçimler kaç kişilik; yazılmayan herkes içindir. */
  offerCounts?: Record<string, number>;
}

/** What the website sends: `emailProof` shows that a guest without an account reads the address. */
export interface SendBookingInput extends CreateBookingInput {
  emailProof?: string | null;
}

/** A code is on its way to the guest's address; the ticket goes back with it. */
export interface BookingEmailCodeDTO {
  ticket: string;
  validMinutes: number;
}

export interface BookingEmailProofDTO {
  proof: string;
}

export interface BookingListQuery {
  status?: BookingStatus;
  page?: number;
  limit?: number;
}

export interface BookingListResponse {
  bookings: BookingDTO[];
  total: number;
  page: number;
  limit: number;
  /** Number of PENDING requests — used for sidebar badges. */
  pendingCount: number;
}

export interface CaptainBookingListResponse extends Omit<BookingListResponse, "bookings"> {
  bookings: CaptainBookingDTO[];
}

/**
 * A busy date range for availability calendars: a PENDING/APPROVED guest booking,
 * or BLOCKED for the captain's own calendar blocks and offline reservations.
 */
export interface BookingBlockedRange {
  startDate: string;
  endDate: string;
  /** Hourly tours and hour blocks take only these hours; null: the whole days. */
  startTime: string | null;
  endTime: string | null;
  status: BookingStatus | "BLOCKED";
}

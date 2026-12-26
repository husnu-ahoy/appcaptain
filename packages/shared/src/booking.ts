import type { BookingDTO, CaptainBookingDTO } from "./dto/booking";
import { BookingStatus, RentalType } from "./enums";

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  [BookingStatus.PENDING]: "Bekliyor",
  [BookingStatus.OFFERED]: "Misafir onayı bekleniyor",
  [BookingStatus.APPROVED]: "Onaylandı",
  [BookingStatus.REJECTED]: "Reddedildi",
  [BookingStatus.CANCELLED]: "İptal",
  [BookingStatus.COMPLETED]: "Tamamlandı",
  [BookingStatus.EXPIRED]: "Süresi doldu",
};

/**
 * The captain gets a guest's phone and e-mail only with a standing booking:
 * not while a request waits for an answer, and not after it fell through.
 */
export function guestContactVisible(status: string | null | undefined): boolean {
  return status === BookingStatus.APPROVED || status === BookingStatus.COMPLETED;
}

/** Strips what the captain may not see yet. Every booking the API hands to a captain goes through this. */
export function bookingForCaptain(booking: BookingDTO): CaptainBookingDTO {
  const visible = guestContactVisible(booking.status);
  return {
    ...booking,
    guestEmail: visible ? booking.guestEmail : null,
    guestPhone: visible ? booking.guestPhone : null,
    guestContactVisible: visible,
  };
}

export const RENTAL_TYPE_LABELS: Record<RentalType, string> = {
  [RentalType.HOURLY]: "Saatlik",
  [RentalType.DAILY]: "Günlük",
  [RentalType.WEEKLY]: "Haftalık",
  [RentalType.STAY]: "Konaklama",
};

/** Human-readable price, e.g. "€1.200" / "₺15.000". */
export function formatBookingPrice(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

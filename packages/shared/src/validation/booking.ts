import { z } from "zod";
import { rentalStartsAt, turkeyNow } from "../booking-time";
import { RentalType } from "../enums";
import type { ReviewAspect } from "../guest-reviews";
import { phoneFits } from "../phone";

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Saat formatı HH:MM olmalı");

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Upper bounds for an anonymous booking request. PENDING requests block the
 * calendar, so an unbounded range would let a single request lock a boat for
 * years (see docs/security-audit.md, SEC-07).
 */
export const BOOKING_MAX_SPAN_DAYS = 90;
export const BOOKING_MAX_ADVANCE_DAYS = 730;

const PHONE_NEEDED = "Tur günü sana ulaşabilmemiz için geçerli bir telefon numarası gir";

/** Public booking request payload (guest — no account required). */
export const createBookingSchema = z
  .object({
    boatId: z.string().min(1, "Tekne seçilmeli").max(64),
    guestName: z.string().trim().min(2, "Ad Soyad en az 2 karakter olmalı").max(120),
    guestEmail: z.string().trim().email("Geçerli bir e-posta girin").max(254),
    /** The captain calls this number on the day of the tour. */
    guestPhone: z
      .string({ required_error: PHONE_NEEDED, invalid_type_error: PHONE_NEEDED })
      .trim()
      .max(40)
      // With a country code some countries have 8 or 9 digits in all; without one it is a Turkish number.
      .refine((v) => v.replace(/\D/g, "").length >= (v.startsWith("+") ? 8 : 10), PHONE_NEEDED)
      .refine(phoneFits, "Telefon numarası çok uzun. Numaranı kontrol et."),
    guestCount: z
      .number({ invalid_type_error: "Misafir sayısı gerekli" })
      .int()
      .positive("En az 1 misafir olmalı")
      .max(500, "Misafir sayısı çok yüksek"),
    rentalType: z.nativeEnum(RentalType),
    startDate: z.string().datetime({ offset: true }).or(z.string().min(1)),
    endDate: z.string().datetime({ offset: true }).or(z.string().min(1)),
    startTime: timeString.optional().nullable(),
    endTime: timeString.optional().nullable(),
    message: z.string().trim().max(1000).optional().nullable(),
    /** İstanbul ilanında misafirin seçtiği menü / paket / ekstra kimlikleri. */
    offerIds: z.array(z.string().min(1).max(40)).max(30).optional(),
    /** Kişi başı fiyatlı seçimler kaç kişilik: { kimlik: kişi }. Yazılmayan herkes içindir. */
    offerCounts: z.record(z.string().min(1).max(40), z.number().int().min(1).max(500)).optional(),
    /** Hesabı olmayan misafirin e-postasını doğruladığını gösteren imzalı metin. */
    emailProof: z.string().max(1000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (Number.isNaN(start.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message: "Geçerli bir başlangıç tarihi seçin",
      });
    }
    if (Number.isNaN(end.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Geçerli bir bitiş tarihi seçin",
      });
    }
    if (
      !Number.isNaN(start.getTime()) &&
      !Number.isNaN(end.getTime()) &&
      end < start
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Bitiş tarihi başlangıçtan önce olamaz",
      });
    }
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;

    // Days and hours are Turkish ones, whatever clock the browser runs on.
    const now = Date.now();
    if (rentalStartsAt({ ...data, startDate: start, endDate: end }).getTime() <= now) {
      const today = start.toISOString().slice(0, 10) === turkeyNow().day;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [today && data.startTime ? "startTime" : "startDate"],
        message: !today
          ? "Geçmiş bir tarih seçilemez"
          : data.startTime
            ? "Bu saat geçti. Daha geç bir saat ya da başka bir gün seç."
            : "Bugün için artık çok geç. Yarından itibaren bir gün seç.",
      });
    }
    if (start.getTime() > now + BOOKING_MAX_ADVANCE_DAYS * DAY_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message: "En fazla 2 yıl sonrası için talep gönderebilirsin",
      });
    }
    if (end.getTime() - start.getTime() > BOOKING_MAX_SPAN_DAYS * DAY_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: `Tek talepte en fazla ${BOOKING_MAX_SPAN_DAYS} gün seçebilirsin`,
      });
    }
  });

/** The code that proves a guest without an account reads the address. */
export const bookingEmailCodeSchema = z.object({ email: z.string().trim().email("Geçerli bir e-posta girin").max(254) });
export const bookingEmailVerifySchema = z.object({
  ticket: z.string().min(1).max(2000),
  code: z.string().trim().regex(/^\d{6}$/, "Kod 6 rakamdan oluşur"),
});

export const approveBookingSchema = z.object({
  /** The full sum the guest pays; a price other than the estimate goes to the guest first. */
  totalPrice: z
    .number({ required_error: "Toplam fiyatı yaz", invalid_type_error: "Toplam fiyatı yaz" })
    .positive("Toplam fiyatı yaz")
    .max(99_999_999, "Tutar çok yüksek"),
});

export const bookingReviewSchema = z.object({
  rating: z.number({ required_error: "Bir puan seç", invalid_type_error: "Bir puan seç" }).int().min(1, "Bir puan seç").max(5),
  comment: z.string().trim().max(1000, "Yorum en fazla 1000 karakter olabilir").optional().nullable(),
});

const aspectStars = z.number().int().min(1).max(5).optional();
/** The guest may also rate single things; the captain only gives the overall stars. */
export const guestReviewSchema = bookingReviewSchema.extend({
  scores: z
    .object({ cleanliness: aspectStars, accuracy: aspectStars, boarding: aspectStars, communication: aspectStars, location: aspectStars, value: aspectStars } satisfies Record<ReviewAspect, typeof aspectStars>)
    .optional()
    .nullable(),
});

export const rejectBookingSchema = z.object({
  rejectionNote: z.string().trim().max(500).optional().nullable(),
});

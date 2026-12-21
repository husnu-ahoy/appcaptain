import { z } from "zod";
import { BlockReason, BookingModel } from "./enums";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(
  (s) => !isNaN(Date.parse(s)),
  "Geçersiz tarih (YYYY-MM-DD)",
);

const timeStr = z.string().regex(/^\d{2}:\d{2}$/).refine(
  (s) => {
    const [h, m] = s.split(":").map(Number);
    return h! >= 0 && h! <= 23 && m! >= 0 && m! <= 59;
  },
  "Geçersiz saat (HH:mm)",
);

export const createBlockSchema = z
  .object({
    boatId: z.string().min(1),
    // Saatlik blok (date + saatler) ya da tam gün kapatma (startDate–endDate).
    // Şemada olmadığı için eskiden ayıklanıyor, servis her isteği "model is required" diye reddediyordu.
    model: z.nativeEnum(BookingModel).optional(),
    reason: z.nativeEnum(BlockReason).default(BlockReason.MANUAL),
    note: z.string().max(500).optional(),
    startDate: dateStr.optional(),
    endDate: dateStr.optional(),
    date: dateStr.optional(),
    startTime: timeStr.optional(),
    endTime: timeStr.optional(),
  })
  .superRefine((data, ctx) => {
    const hasHourly = !!data.date;
    const hasRange = !!data.startDate || !!data.endDate;

    if (hasHourly) {
      if (!data.startTime || !data.endTime) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Saatlik blok için startTime ve endTime zorunlu." });
      } else if (data.startTime >= data.endTime) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Bitiş saati başlangıçtan sonra olmalı." });
      }
      return;
    }

    if (hasRange) {
      if (!data.startDate || !data.endDate) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Gün aralığı için startDate ve endDate zorunlu." });
      } else if (data.startDate > data.endDate) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Başlangıç tarihi bitişten sonra olamaz." });
      }
      return;
    }

    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "date (saatlik) veya startDate/endDate (günlük) gerekli." });
  });

export type CreateBlockSchema = z.infer<typeof createBlockSchema>;

export const updateBlockSchema = z
  .object({
    reason: z.nativeEnum(BlockReason).optional(),
    note: z.string().max(500).nullable().optional(),
    startDate: dateStr.optional(),
    endDate: dateStr.optional(),
    date: dateStr.optional(),
    startTime: timeStr.optional(),
    endTime: timeStr.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "En az bir alan güncellenmelidir",
  });

export type UpdateBlockSchema = z.infer<typeof updateBlockSchema>;

export const getAvailabilitySchema = z.object({
  model: z.enum([
    BookingModel.HOURLY,
    BookingModel.DAILY,
    BookingModel.STAY_INCLUDED,
    BookingModel.WEEKLY,
  ]),
  rangeStart: dateStr,
  rangeEnd: dateStr,
});

export type GetAvailabilitySchema = z.infer<typeof getAvailabilitySchema>;

export const priceOverrideSchema = z.object({
  boatId: z.string().min(1),
  date: dateStr,
  startTime: timeStr.optional(),
  endTime: timeStr.optional(),
  price: z.number().positive(),
  currency: z.string().length(3),
});

export type PriceOverrideSchema = z.infer<typeof priceOverrideSchema>;

/** Gün bazlı fiyat: seçilen günlere (en fazla 62 gün) standart fiyattan farklı fiyat. */
export const DAY_PRICE_MAX_DAYS = 62;

const dayRange = {
  listingModelKey: z.string().min(1, "Kiralama modeli gerekli").max(40),
  startDate: dateStr,
  endDate: dateStr,
};

const rangeCheck = (d: { startDate: string; endDate: string }, ctx: z.RefinementCtx) => {
  const days = (Date.parse(d.endDate) - Date.parse(d.startDate)) / 86_400_000 + 1;
  if (days < 1) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "Bitiş günü başlangıçtan önce olamaz" });
  if (days > DAY_PRICE_MAX_DAYS) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: `En fazla ${DAY_PRICE_MAX_DAYS} gün seçebilirsin` });
  }
};

export const setDayPriceSchema = z
  .object({
    ...dayRange,
    price: z.number({ invalid_type_error: "Fiyat gerekli" }).positive("Fiyat 0'dan büyük olmalı").max(10_000_000),
    currency: z.string().length(3).default("TRY"),
  })
  .superRefine(rangeCheck);
export type SetDayPriceInput = z.infer<typeof setDayPriceSchema>;

export const clearDayPriceSchema = z.object(dayRange).superRefine(rangeCheck);
export type ClearDayPriceInput = z.infer<typeof clearDayPriceSchema>;

export interface DayPriceDTO {
  date: string;
  listingModelKey: string;
  price: number;
  currency: string;
}

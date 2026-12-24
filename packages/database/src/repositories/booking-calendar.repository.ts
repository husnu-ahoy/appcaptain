import type { BookingWindow } from "./occupancy.js";
import type { BlockReason, BlockResponseDTO, BookingModel } from "@ahoy/shared";

export interface CreateBlockData {
  boatId: string;
  model?: BookingModel;
  reason: BlockReason;
  note?: string;
  startDate: Date;
  endDate: Date;
  startTime?: string;
  endTime?: string;
  createdBy?: string;
}

export interface UpdateBlockData {
  reason?: BlockReason;
  note?: string | null;
  startDate?: Date;
  endDate?: Date;
  startTime?: string | null;
  endTime?: string | null;
}

/** An open or approved booking; `bookingTimes` (occupancy.ts) says which hours it takes. */
export interface ReservationDateRange extends BookingWindow {
  id: string;
}

export interface CreateMockReservationData {
  boatId: string;
  model: BookingModel;
  startDate: Date;
  endDate: Date;
  guestName: string;
  note?: string;
}

export interface MockReservationRow {
  id: string;
  boatId: string;
  model: string;
  startDate: string;
  endDate: string;
  guestName: string;
  note: string | null;
  createdAt: string;
}

export function toMockReservationRow(row: {
  id: string;
  boatId: string;
  model: string;
  startDate: Date;
  endDate: Date;
  guestName: string;
  note: string | null;
  createdAt: Date;
}): MockReservationRow {
  return {
    id: row.id,
    boatId: row.boatId,
    model: row.model,
    startDate: row.startDate.toISOString().slice(0, 10),
    endDate: row.endDate.toISOString().slice(0, 10),
    guestName: row.guestName,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface BookingCalendarRepository {
  createBlock(data: CreateBlockData): Promise<BlockResponseDTO>;
  updateBlock(id: string, data: UpdateBlockData): Promise<BlockResponseDTO>;
  deleteBlock(id: string): Promise<void>;
  getBlockById(id: string): Promise<BlockResponseDTO | null>;
  getBlocksByBoatAndRange(
    boatId: string,
    start: Date,
    end: Date,
  ): Promise<BlockResponseDTO[]>;
  getActiveBookingsByBoatAndRange(
    boatId: string,
    start: Date,
    end: Date,
  ): Promise<ReservationDateRange[]>;
  getBoatListingModelKeys(boatId: string): Promise<string[]>;
  getBoatOwnerById(boatId: string): Promise<string | null>;
  /** Upserts the price for a single listing model without touching other models. */
  updateModelPrice(boatId: string, listingModelKey: string, price: number, currency: string): Promise<void>;
  /** Gün bazlı fiyatlar (her satır tek gün). `from`/`to` dahil, "YYYY-MM-DD". */
  listDayPrices(boatId: string, from?: string, to?: string): Promise<DayPriceRow[]>;
  /** Verilen günlerin fiyatını yazar (varsa eskisinin yerine). */
  setDayPrices(boatId: string, listingModelKey: string, days: string[], price: number, currency: string): Promise<void>;
  /** Verilen günleri standart fiyata döndürür. */
  clearDayPrices(boatId: string, listingModelKey: string, days: string[]): Promise<void>;
  createMockReservation(data: CreateMockReservationData): Promise<MockReservationRow>;
  listMockReservations(boatId: string, start: Date, end: Date): Promise<MockReservationRow[]>;
  deleteMockReservation(id: string): Promise<void>;
  getMockReservationById(id: string): Promise<MockReservationRow | null>;
}

export function toBlockResponseDTO(row: BookingCalendarBlockRow): BlockResponseDTO {
  return {
    id: row.id,
    boatId: row.boatId,
    model: (row.model as BookingModel) ?? null,
    reason: row.reason as BlockReason,
    note: row.note,
    startDate: row.startDate.toISOString().slice(0, 10),
    endDate: row.endDate.toISOString().slice(0, 10),
    startTime: row.startTime,
    endTime: row.endTime,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy,
  };
}

export type BookingCalendarBlockRow = {
  id: string;
  boatId: string;
  model: string | null;
  reason: string;
  note: string | null;
  startDate: Date;
  endDate: Date;
  startTime: string | null;
  endTime: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export interface DayPriceRow {
  date: string;
  listingModelKey: string;
  price: number;
  currency: string;
}

import { prisma } from "../../client.js";
import type {
  BookingCalendarRepository,
  CreateBlockData,
  CreateMockReservationData,
  DayPriceRow,
  UpdateBlockData,
} from "../booking-calendar.repository.js";

import { holding } from "./booking.repository.prisma.js";

const dayStart = (day: string) => new Date(`${day}T00:00:00.000Z`);
import { toBlockResponseDTO, toMockReservationRow } from "../booking-calendar.repository.js";

export class PrismaBookingCalendarRepository
  implements BookingCalendarRepository
{
  async createBlock(data: CreateBlockData) {
    const row = await prisma.calendarBlock.create({
      data: {
        boatId: data.boatId,
        model: data.model,
        reason: data.reason,
        note: data.note,
        startDate: data.startDate,
        endDate: data.endDate,
        startTime: data.startTime,
        endTime: data.endTime,
        createdBy: data.createdBy,
      },
    });
    return toBlockResponseDTO(row);
  }

  async updateBlock(id: string, data: UpdateBlockData) {
    const row = await prisma.calendarBlock.update({
      where: { id },
      data: {
        ...(data.reason !== undefined && { reason: data.reason }),
        ...(data.note !== undefined && { note: data.note }),
        ...(data.startDate !== undefined && { startDate: data.startDate }),
        ...(data.endDate !== undefined && { endDate: data.endDate }),
        ...(data.startTime !== undefined && { startTime: data.startTime }),
        ...(data.endTime !== undefined && { endTime: data.endTime }),
      },
    });
    return toBlockResponseDTO(row);
  }

  async deleteBlock(id: string) {
    await prisma.calendarBlock.delete({ where: { id } });
  }

  async getBlockById(id: string) {
    const row = await prisma.calendarBlock.findUnique({ where: { id } });
    return row ? toBlockResponseDTO(row) : null;
  }

  async getBlocksByBoatAndRange(boatId: string, start: Date, end: Date) {
    const rows = await prisma.calendarBlock.findMany({
      where: {
        boatId,
        startDate: { lte: end },
        endDate: { gte: start },
      },
      orderBy: { startDate: "asc" },
    });
    return rows.map(toBlockResponseDTO);
  }

  async getActiveBookingsByBoatAndRange(boatId: string, start: Date, end: Date) {
    // Guest requests live in `bookings` (modules/bookings). Requests that can still be answered count as taken,
    // exactly as it does for guests on the public availability endpoint.
    const rows = await prisma.booking.findMany({
      where: {
        boatId,
        ...holding(new Date()),
        startDate: { lte: end },
        // A night tour reaches into the next morning.
        endDate: { gte: new Date(start.getTime() - 86_400_000) },
      },
      select: { id: true, rentalType: true, startDate: true, endDate: true, startTime: true, endTime: true },
      orderBy: { startDate: "asc" },
    });
    return rows;
  }

  async getBoatListingModelKeys(boatId: string) {
    const rows = await prisma.boatListingModel.findMany({
      where: { boatId },
      select: { listingModelKey: true },
    });
    return rows.map((r) => r.listingModelKey);
  }

  async getBoatOwnerById(boatId: string) {
    const boat = await prisma.boat.findUnique({
      where: { id: boatId },
      select: { ownerId: true },
    });
    return boat?.ownerId ?? null;
  }

  async updateModelPrice(boatId: string, listingModelKey: string, price: number, currency: string) {
    await prisma.boatPricing.upsert({
      where: { boatId_listingModelKey: { boatId, listingModelKey } },
      update: { price, currency },
      create: { boatId, listingModelKey, price, currency },
    });
  }

  // Gün bazlı fiyat: boat_seasonal_prices tablosunda her gün için tek satır
  // (startDate = endDate = o gün, UTC gece yarısı). Aralık satırları da okunur.
  async listDayPrices(boatId: string, from?: string, to?: string): Promise<DayPriceRow[]> {
    const rows = await prisma.boatSeasonalPrice.findMany({
      where: {
        boatId,
        ...(to ? { startDate: { lte: dayStart(to) } } : {}),
        ...(from ? { endDate: { gte: dayStart(from) } } : {}),
      },
      orderBy: { startDate: "asc" },
    });
    const out: DayPriceRow[] = [];
    for (const r of rows) {
      for (let d = new Date(r.startDate); d <= r.endDate; d = new Date(d.getTime() + 86_400_000)) {
        const date = d.toISOString().slice(0, 10);
        if ((from && date < from) || (to && date > to)) continue;
        out.push({ date, listingModelKey: r.listingModelKey, price: Number(r.price), currency: r.currency });
      }
    }
    return out;
  }

  async setDayPrices(boatId: string, listingModelKey: string, days: string[], price: number, currency: string) {
    await prisma.$transaction([
      prisma.boatSeasonalPrice.deleteMany({
        where: { boatId, listingModelKey, startDate: { in: days.map(dayStart) }, endDate: { in: days.map(dayStart) } },
      }),
      prisma.boatSeasonalPrice.createMany({
        data: days.map((day) => ({ boatId, listingModelKey, startDate: dayStart(day), endDate: dayStart(day), price, currency })),
      }),
    ]);
  }

  async clearDayPrices(boatId: string, listingModelKey: string, days: string[]) {
    await prisma.boatSeasonalPrice.deleteMany({
      where: { boatId, listingModelKey, startDate: { in: days.map(dayStart) }, endDate: { in: days.map(dayStart) } },
    });
  }

  async createMockReservation(data: CreateMockReservationData) {
    const row = await prisma.calendarMockReservation.create({
      data: {
        boatId: data.boatId,
        model: data.model,
        startDate: data.startDate,
        endDate: data.endDate,
        guestName: data.guestName,
        note: data.note,
      },
    });
    return toMockReservationRow(row);
  }

  async listMockReservations(boatId: string, start: Date, end: Date) {
    const rows = await prisma.calendarMockReservation.findMany({
      where: {
        boatId,
        startDate: { lte: end },
        endDate: { gte: start },
      },
      orderBy: { startDate: "asc" },
    });
    return rows.map(toMockReservationRow);
  }

  async deleteMockReservation(id: string) {
    await prisma.calendarMockReservation.delete({ where: { id } });
  }

  async getMockReservationById(id: string) {
    const row = await prisma.calendarMockReservation.findUnique({ where: { id } });
    return row ? toMockReservationRow(row) : null;
  }
}

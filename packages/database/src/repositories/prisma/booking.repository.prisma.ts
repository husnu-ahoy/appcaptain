import type {
  BookingListQuery,
  CreateBookingInput,
} from "@ahoy/shared";
import { BookingStatus } from "@ahoy/shared";
import { Prisma } from "../../client.js";
import { prisma } from "../../client.js";
import type {
  ApproveBookingResult,
  BookingRepository,
  CreateBookingResult,
  RejectBookingResult,
} from "../booking.repository.js";
import { toBookingDTO } from "../booking.repository.js";
import { blockCoversBooking, type BookingWindow } from "../occupancy.js";

/** Overlap test used everywhere: dates are inclusive, as in the original check. */
function overlapping(boatId: string, startDate: Date, endDate: Date) {
  return {
    boatId,
    AND: [{ startDate: { lte: endDate } }, { endDate: { gte: startDate } }],
  } satisfies Prisma.BookingWhereInput;
}

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * The captain's side of the calendar: manual blocks and mock ("offline")
 * reservations. Both make the dates unavailable to guests, exactly as a
 * PENDING/APPROVED booking does (see ../occupancy.ts).
 */
async function findCalendarConflict(db: Db, boatId: string, booking: BookingWindow) {
  const range = { startDate: { lte: booking.endDate }, endDate: { gte: booking.startDate } };
  const blocks = await db.calendarBlock.findMany({
    where: { boatId, ...range },
    select: { model: true, startDate: true, endDate: true, startTime: true, endTime: true },
    orderBy: { startDate: "asc" },
  });
  const block = blocks.find((b) => blockCoversBooking(b, booking));
  if (block) return { startDate: block.startDate, endDate: block.endDate };
  const mock = await db.calendarMockReservation.findFirst({
    where: { boatId, ...range },
    select: { startDate: true, endDate: true },
    orderBy: { startDate: "asc" },
  });
  return mock ?? null;
}

/**
 * Serialises booking writes per boat: concurrent transactions for the same
 * boat wait here until the first one commits. Parameterised, no raw input.
 */
async function lockBoat(tx: Prisma.TransactionClient, boatId: string) {
  await tx.$queryRaw`SELECT "id" FROM "boats" WHERE "id" = ${boatId} FOR UPDATE`;
}

const includeBoat = {
  boat: {
    select: {
      id: true,
      title: true,
      photos: {
        where: { publicUrl: { not: null } },
        orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }],
        take: 1,
        select: { publicUrl: true },
      },
    },
  },
} satisfies Prisma.BookingInclude;

const ACTIVE_STATUSES = [BookingStatus.PENDING, BookingStatus.APPROVED];

export class PrismaBookingRepository implements BookingRepository {
  async findConflict(boatId: string, startDate: Date, endDate: Date) {
    const row = await prisma.booking.findFirst({
      where: { ...overlapping(boatId, startDate, endDate), status: { in: ACTIVE_STATUSES } },
      select: { startDate: true, endDate: true },
    });
    if (row) return row;
    return findCalendarConflict(prisma, boatId, { rentalType: "DAILY", startDate, endDate });
  }

  async createIfAvailable(input: CreateBookingInput, captainId: string): Promise<CreateBookingResult> {
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    return prisma.$transaction(async (tx) => {
      await lockBoat(tx, input.boatId);
      const clash =
        (await tx.booking.findFirst({
          where: { ...overlapping(input.boatId, startDate, endDate), status: { in: ACTIVE_STATUSES } },
          select: { startDate: true, endDate: true },
        })) ??
        (await findCalendarConflict(tx, input.boatId, {
          rentalType: input.rentalType,
          startDate,
          endDate,
          startTime: input.startTime,
          endTime: input.endTime,
        }));
      if (clash) return { ok: false as const, conflict: clash };

      const row = await tx.booking.create({
        data: {
          boatId: input.boatId,
          captainId,
          guestName: input.guestName,
          guestEmail: input.guestEmail,
          guestPhone: input.guestPhone ?? null,
          guestCount: input.guestCount,
          rentalType: input.rentalType,
          startDate,
          endDate,
          startTime: input.startTime ?? null,
          endTime: input.endTime ?? null,
          message: input.message ?? null,
          // Ahoy prices are in Turkish lira; set it here rather than relying on the column default.
          currency: "TRY",
        },
        include: includeBoat,
      });
      return { ok: true as const, booking: toBookingDTO(row) };
    });
  }

  async getById(id: string) {
    const row = await prisma.booking.findUnique({
      where: { id },
      include: includeBoat,
    });
    return row ? toBookingDTO(row) : null;
  }

  async listByCaptain(captainId: string, query: BookingListQuery) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Record<string, unknown> = { captainId };
    if (query.status) where.status = query.status;

    const [rows, total, pendingCount] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: includeBoat,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
      prisma.booking.count({
        where: { captainId, status: BookingStatus.PENDING },
      }),
    ]);

    return {
      bookings: rows.map(toBookingDTO),
      total,
      page,
      limit,
      pendingCount,
    };
  }

  async approveIfPending(id: string, totalPrice?: number | null): Promise<ApproveBookingResult> {
    return prisma.$transaction(async (tx) => {
      const current = await tx.booking.findUnique({
        where: { id },
        select: { boatId: true, startDate: true, endDate: true, rentalType: true, startTime: true, endTime: true },
      });
      if (!current) return { ok: false as const, reason: "not_found" as const };

      await lockBoat(tx, current.boatId);
      // Another APPROVED booking, or a block/mock reservation the captain added after the request came in.
      const clash =
        (await tx.booking.findFirst({
          where: {
            ...overlapping(current.boatId, current.startDate, current.endDate),
            id: { not: id },
            status: BookingStatus.APPROVED,
          },
          select: { startDate: true, endDate: true },
        })) ?? (await findCalendarConflict(tx, current.boatId, current));
      if (clash) return { ok: false as const, reason: "conflict" as const, conflict: clash };

      // Conditional transition: a REJECTED/CANCELLED booking can no longer be approved.
      const { count } = await tx.booking.updateMany({
        where: { id, status: BookingStatus.PENDING },
        data: {
          status: BookingStatus.APPROVED,
          ...(totalPrice != null ? { totalPrice } : {}),
        },
      });
      if (count === 0) return { ok: false as const, reason: "not_pending" as const };

      const row = await tx.booking.findUniqueOrThrow({ where: { id }, include: includeBoat });
      return { ok: true as const, booking: toBookingDTO(row) };
    });
  }

  async rejectIfOpen(id: string, rejectionNote?: string | null): Promise<RejectBookingResult> {
    return prisma.$transaction(async (tx) => {
      // A payment nobody has made yet is closed with the booking, before anything else:
      // from here on it can no longer be marked as paid.
      await tx.bookingPayment.updateMany({
        where: { bookingId: id, status: "PENDING", booking: { status: { in: ACTIVE_STATUSES } } },
        data: { status: "FAILED" },
      });
      // APPROVED stays rejectable: the captain panel uses "reject" to cancel an accepted request.
      // Not once money came in: that booking needs a refund, which only the Ahoy team records.
      const { count } = await tx.booking.updateMany({
        where: {
          id,
          status: { in: ACTIVE_STATUSES },
          NOT: { bookingPayment: { status: { in: ["PAID", "PAYOUT_SENT"] } } },
        },
        data: { status: BookingStatus.REJECTED, rejectionNote: rejectionNote ?? null },
      });
      if (count === 0) {
        const paid = await tx.bookingPayment.count({
          where: { bookingId: id, status: { in: ["PAID", "PAYOUT_SENT"] }, booking: { status: { in: ACTIVE_STATUSES } } },
        });
        return { ok: false as const, reason: paid > 0 ? ("paid" as const) : ("closed" as const) };
      }
      const row = await tx.booking.findUniqueOrThrow({ where: { id }, include: includeBoat });
      return { ok: true as const, booking: toBookingDTO(row) };
    });
  }

  async getBoatForBooking(boatId: string) {
    const boat = await prisma.boat.findUnique({
      where: { id: boatId },
      select: {
        ownerId: true,
        status: true,
        structuredRules: true,
        listingModels: { select: { listingModelKey: true } },
        pricing: { select: { listingModelKey: true } },
        featureValues: { where: { featureKey: "capacity" }, select: { value: true } },
      },
    });
    if (!boat) return null;
    const capacity = Number(boat.featureValues[0]?.value);
    return {
      ownerId: boat.ownerId,
      status: String(boat.status),
      structuredRules: (boat.structuredRules as Record<string, unknown> | null) ?? null,
      capacity: Number.isInteger(capacity) && capacity > 0 ? capacity : null,
      // Without any price the website has no rental type to choose from and sends the default one.
      listingModelKeys:
        boat.pricing.length > 0 ? [...new Set([...boat.listingModels, ...boat.pricing].map((m) => m.listingModelKey))] : [],
    };
  }

  async getBoatCaptainId(boatId: string) {
    const boat = await prisma.boat.findUnique({
      where: { id: boatId },
      select: { ownerId: true },
    });
    return boat?.ownerId ?? null;
  }

  async listAvailability(boatId: string) {
    const today = new Date();
    const future = { boatId, endDate: { gte: today } };
    const [rows, blocks, mocks] = await Promise.all([
      prisma.booking.findMany({
        where: { ...future, status: { in: ACTIVE_STATUSES } },
        select: { startDate: true, endDate: true, status: true },
      }),
      // The captain's own blocks and offline reservations are just as unavailable to guests.
      prisma.calendarBlock.findMany({ where: future, select: { startDate: true, endDate: true } }),
      prisma.calendarMockReservation.findMany({ where: future, select: { startDate: true, endDate: true } }),
    ]);
    const iso = (r: { startDate: Date; endDate: Date }) => ({
      startDate: r.startDate.toISOString(),
      endDate: r.endDate.toISOString(),
    });
    return [
      ...rows.map((r) => ({ ...iso(r), status: r.status as BookingStatus })),
      ...blocks.map((b) => ({ ...iso(b), status: "BLOCKED" as const })),
      ...mocks.map((m) => ({ ...iso(m), status: "BLOCKED" as const })),
    ].sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  async listByGuestEmail(email: string) {
    const rows = await prisma.booking.findMany({
      where: { guestEmail: { equals: email, mode: "insensitive" } },
      include: includeBoat,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toBookingDTO);
  }

  async countOpenRequests(guestEmail: string, boatId: string) {
    const pending = {
      guestEmail: { equals: guestEmail, mode: "insensitive" as const },
      status: BookingStatus.PENDING,
    };
    const [forBoat, total] = await Promise.all([
      prisma.booking.count({ where: { ...pending, boatId } }),
      prisma.booking.count({ where: pending }),
    ]);
    return { forBoat, total };
  }
}

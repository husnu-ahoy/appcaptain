import type { BookingListQuery } from "@ahoy/shared";
import { BOOKING_ANSWER_HOURS, BookingStatus, REVIEW_WINDOW_DAYS, rentalsOverlap, type RentalTimes, type ReviewScores } from "@ahoy/shared";
import { Prisma } from "../../client.js";
import { prisma } from "../../client.js";
import type {
  ApproveBookingResult,
  BookingRepository,
  CreateBookingResult,
  DueScope,
  NewBooking,
  RejectBookingResult,
  ReviewAuthor,
} from "../booking.repository.js";
import { toBookingDTO } from "../booking.repository.js";
import { blockTimes, bookingTimes, type BookingWindow } from "../occupancy.js";

const DAY_MS = 24 * 60 * 60 * 1000;

type Db = Prisma.TransactionClient | typeof prisma;

/** Rows that might touch these days; a night tour reaches into the next one. The hours decide afterwards. */
const around = (boatId: string, from: Date, to: Date) => ({
  boatId,
  startDate: { lte: new Date(to.getTime() + DAY_MS) },
  endDate: { gte: new Date(from.getTime() - DAY_MS) },
});

const TIMES = { rentalType: true, startDate: true, endDate: true, startTime: true, endTime: true } as const;

/** The first other booking (in these states) that takes some of the same time. */
async function findBookingConflict(db: Db, boatId: string, wanted: BookingWindow, where: Prisma.BookingWhereInput) {
  const rows = await db.booking.findMany({
    where: { AND: [around(boatId, wanted.startDate, wanted.endDate), where] },
    select: TIMES,
    orderBy: { startDate: "asc" },
  });
  const times = bookingTimes(wanted);
  return rows.map(bookingTimes).find((r) => rentalsOverlap(r, times)) ?? null;
}

/**
 * The captain's side of the calendar: manual blocks and mock ("offline")
 * reservations. Both make the time unavailable to guests, exactly as an open or
 * approved booking does (see ../occupancy.ts).
 */
async function findCalendarConflict(db: Db, boatId: string, wanted: BookingWindow) {
  const where = around(boatId, wanted.startDate, wanted.endDate);
  const [blocks, mocks] = await Promise.all([
    db.calendarBlock.findMany({
      where,
      select: { model: true, startDate: true, endDate: true, startTime: true, endTime: true },
      orderBy: { startDate: "asc" },
    }),
    db.calendarMockReservation.findMany({ where, select: { startDate: true, endDate: true }, orderBy: { startDate: "asc" } }),
  ]);
  const times = bookingTimes(wanted);
  return [...blocks.map(blockTimes), ...mocks].find((r) => rentalsOverlap(r, times)) ?? null;
}

const asRange = (r: RentalTimes) => ({
  startDate: new Date(r.startDate),
  endDate: new Date(r.endDate),
  startTime: r.startTime ?? null,
  endTime: r.endTime ?? null,
});

/** Requests from before deadlines existed get theirs from the moment they came. */
const legacyLimit = (now: Date) => new Date(now.getTime() - BOOKING_ANSWER_HOURS * 60 * 60 * 1000);

/** Waiting for an answer whose deadline has passed. */
const overdue = (now: Date): Prisma.BookingWhereInput => ({
  status: { in: OPEN_STATUSES },
  OR: [{ respondBy: { lte: now } }, { respondBy: null, createdAt: { lte: legacyLimit(now) } }],
});

/** Waiting for an answer that can still come. Not `NOT overdue`: a null deadline would match neither. */
const answerable = (now: Date): Prisma.BookingWhereInput => ({
  status: { in: OPEN_STATUSES },
  OR: [{ respondBy: { gt: now } }, { respondBy: null, createdAt: { gt: legacyLimit(now) } }],
});

/** Bookings that hold their time. */
export const holding = (now: Date): Prisma.BookingWhereInput => ({ OR: [{ status: BookingStatus.APPROVED }, answerable(now)] });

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

const OPEN_STATUSES: BookingStatus[] = [BookingStatus.PENDING, BookingStatus.OFFERED];
const ACTIVE_STATUSES: BookingStatus[] = [...OPEN_STATUSES, BookingStatus.APPROVED];
const COLLECTED: Array<"PAID" | "PAYOUT_SENT"> = ["PAID", "PAYOUT_SENT"];

/** Moves a booking to APPROVED if nothing else has taken its time meanwhile. */
async function approve(
  id: string,
  from: BookingStatus,
  data: (current: { estimatedPrice: number | null }) => Prisma.BookingUpdateManyMutationInput
): Promise<ApproveBookingResult> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.booking.findUnique({ where: { id }, select: { boatId: true, estimatedPrice: true, ...TIMES } });
    if (!current) return { ok: false as const, reason: "not_found" as const };

    await lockBoat(tx, current.boatId);
    // Another APPROVED booking, or a block/mock reservation the captain added after the request came in.
    const clash =
      (await findBookingConflict(tx, current.boatId, current, { id: { not: id }, status: BookingStatus.APPROVED })) ??
      (await findCalendarConflict(tx, current.boatId, current));
    if (clash) return { ok: false as const, reason: "conflict" as const, conflict: asRange(clash) };

    // Conditional transition: a closed booking can no longer be approved.
    const { count } = await tx.booking.updateMany({ where: { id, status: from }, data: data(current) });
    if (count === 0) return { ok: false as const, reason: "not_pending" as const };

    const row = await tx.booking.findUniqueOrThrow({ where: { id }, include: includeBoat });
    return { ok: true as const, booking: toBookingDTO(row) };
  });
}

export class PrismaBookingRepository implements BookingRepository {
  async createIfAvailable(input: NewBooking, captainId: string): Promise<CreateBookingResult> {
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    const wanted = { rentalType: input.rentalType, startDate, endDate, startTime: input.startTime, endTime: input.endTime };
    return prisma.$transaction(async (tx) => {
      await lockBoat(tx, input.boatId);
      // Closing an account takes the same lock: no request may slip in behind it.
      const live = await tx.boat.count({ where: { id: input.boatId, status: "ACTIVE" } });
      if (live === 0) return { ok: false as const, conflict: null };
      const clash =
        (await findBookingConflict(tx, input.boatId, wanted, holding(new Date()))) ??
        (await findCalendarConflict(tx, input.boatId, wanted));
      if (clash) return { ok: false as const, conflict: asRange(clash) };

      const row = await tx.booking.create({
        data: {
          boatId: input.boatId,
          captainId,
          guestName: input.guestName,
          guestEmail: input.guestEmail,
          guestPhone: input.guestPhone,
          guestCount: input.guestCount,
          rentalType: input.rentalType,
          startDate,
          endDate,
          startTime: input.startTime ?? null,
          endTime: input.endTime ?? null,
          message: input.message ?? null,
          estimatedPrice: input.estimatedPrice,
          ...(input.estimateLines ? { estimateLines: input.estimateLines as unknown as Prisma.InputJsonValue } : {}),
          respondBy: input.respondBy,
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

  approveIfPending(id: string, totalPrice: number, offerDeadline: Date): Promise<ApproveBookingResult> {
    return approve(id, BookingStatus.PENDING, ({ estimatedPrice }) =>
      estimatedPrice === totalPrice
        ? { status: BookingStatus.APPROVED, totalPrice, respondBy: null }
        : { status: BookingStatus.OFFERED, totalPrice, respondBy: offerDeadline }
    );
  }

  acceptOffer(id: string): Promise<ApproveBookingResult> {
    return approve(id, BookingStatus.OFFERED, () => ({ status: BookingStatus.APPROVED, respondBy: null }));
  }

  async cancelByGuest(id: string) {
    return prisma.$transaction(async (tx) => {
      const before = await tx.booking.findUnique({ where: { id }, select: { status: true } });
      if (!before || !ACTIVE_STATUSES.includes(before.status)) return { ok: false as const };
      // A payment nobody has made yet is closed with the booking. Collected money stays on
      // record as PAID: only the Ahoy team returns it (admin/finance/payment-transitions.ts).
      await tx.bookingPayment.updateMany({ where: { bookingId: id, status: "PENDING" }, data: { status: "FAILED" } });
      const { count } = await tx.booking.updateMany({
        where: { id, status: before.status },
        data: { status: BookingStatus.CANCELLED, closedBy: "GUEST", respondBy: null },
      });
      if (count === 0) throw new Error("booking changed while it was being cancelled");
      const paid = await tx.bookingPayment.count({ where: { bookingId: id, status: { in: COLLECTED } } });
      const row = await tx.booking.findUniqueOrThrow({ where: { id }, include: includeBoat });
      return { ok: true as const, booking: toBookingDTO(row), from: before.status, paid: paid > 0 };
    });
  }

  async listDue(now: Date, scope: DueScope, limit: number) {
    const { guestEmail, ...own } = scope;
    const rows = await prisma.booking.findMany({
      where: {
        ...own,
        ...(guestEmail ? { guestEmail: { equals: guestEmail, mode: "insensitive" } } : {}),
        // The hours of the last day are the caller's to check.
        OR: [overdue(now), { status: BookingStatus.APPROVED, endDate: { lte: now } }],
      },
      select: { id: true, status: true, ...TIMES },
      orderBy: { endDate: "asc" },
      take: limit,
    });
    return rows;
  }

  async expire(id: string, from: BookingStatus) {
    const { count } = await prisma.booking.updateMany({
      where: { AND: [{ id, status: from }, overdue(new Date())] },
      data: { status: BookingStatus.EXPIRED, closedBy: from === BookingStatus.OFFERED ? "GUEST" : "CAPTAIN" },
    });
    return count > 0;
  }

  async complete(id: string, at: Date) {
    const { count } = await prisma.booking.updateMany({
      where: { id, status: BookingStatus.APPROVED },
      data: { status: BookingStatus.COMPLETED, completedAt: at },
    });
    return count > 0;
  }

  async addReview(bookingId: string, author: ReviewAuthor, input: { rating: number; comment: string | null; scores?: ReviewScores }) {
    const { count } = await prisma.bookingReview.createMany({ data: { bookingId, author, ...input }, skipDuplicates: true });
    return count > 0;
  }

  listReviews(bookingIds: string[]) {
    return prisma.bookingReview.findMany({
      where: { bookingId: { in: bookingIds } },
      select: { bookingId: true, author: true, rating: true, comment: true, createdAt: true },
    });
  }

  async listPublicReviews(boatIds: string[] | undefined, now: Date) {
    const rows = await prisma.bookingReview.findMany({
      where: {
        author: "GUEST",
        hiddenAt: null,
        booking: {
          ...(boatIds ? { boatId: { in: boatIds } } : {}),
          // The captain may read it only then (reviewsFor), so the website waits as long.
          OR: [
            { reviews: { some: { author: "CAPTAIN" } } },
            { completedAt: { lte: new Date(now.getTime() - REVIEW_WINDOW_DAYS * DAY_MS) } },
          ],
        },
      },
      select: { id: true, rating: true, comment: true, scores: true, createdAt: true, booking: { select: { boatId: true, guestName: true, guestCount: true, rentalType: true } } },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(({ booking, ...review }) => ({ ...review, ...booking }));
  }

  async listTaken(from: Date, to: Date) {
    const near = { startDate: { lte: new Date(to.getTime() + DAY_MS) }, endDate: { gte: new Date(from.getTime() - DAY_MS) }, boat: { status: "ACTIVE" as const } };
    const [bookings, blocks, mocks] = await Promise.all([
      prisma.booking.findMany({ where: { AND: [near, holding(new Date())] }, select: { boatId: true, ...TIMES } }),
      prisma.calendarBlock.findMany({
        where: near,
        select: { boatId: true, model: true, startDate: true, endDate: true, startTime: true, endTime: true },
      }),
      prisma.calendarMockReservation.findMany({
        where: { startDate: near.startDate, endDate: near.endDate },
        select: { boatId: true, startDate: true, endDate: true },
      }),
    ]);
    const taken = new Map<string, RentalTimes[]>();
    const add = (boatId: string, times: RentalTimes) => {
      const list = taken.get(boatId);
      if (list) list.push(times);
      else taken.set(boatId, [times]);
    };
    for (const b of bookings) add(b.boatId, bookingTimes(b));
    for (const b of blocks) add(b.boatId, blockTimes(b));
    for (const { boatId, ...m } of mocks) add(boatId, m);
    return taken;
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
          NOT: { bookingPayment: { status: { in: COLLECTED } } },
        },
        data: { status: BookingStatus.REJECTED, closedBy: "CAPTAIN", respondBy: null, rejectionNote: rejectionNote ?? null },
      });
      if (count === 0) {
        const paid = await tx.bookingPayment.count({
          where: { bookingId: id, status: { in: COLLECTED }, booking: { status: { in: ACTIVE_STATUSES } } },
        });
        return { ok: false as const, reason: paid > 0 ? ("paid" as const) : ("closed" as const) };
      }
      const row = await tx.booking.findUniqueOrThrow({ where: { id }, include: includeBoat });
      return { ok: true as const, booking: toBookingDTO(row) };
    });
  }

  async getBoatForBooking(boatId: string, from: string, to: string) {
    const boat = await prisma.boat.findUnique({
      where: { id: boatId },
      select: {
        ownerId: true,
        status: true,
        structuredRules: true,
        listingModels: { select: { listingModelKey: true } },
        pricing: { where: { price: { gt: 0 } }, select: { listingModelKey: true, price: true } },
        seasonalPrices: {
          where: { startDate: { lte: new Date(to) }, endDate: { gte: new Date(from) } },
          orderBy: { startDate: "asc" },
          select: { listingModelKey: true, price: true, startDate: true, endDate: true },
        },
        featureValues: { where: { featureKey: "capacity" }, select: { value: true } },
      },
    });
    if (!boat) return null;
    const capacity = Number(boat.featureValues[0]?.value);
    const dayPrices = boat.seasonalPrices.flatMap((p) => {
      const days: Array<{ date: string; listingModelKey: string; price: number }> = [];
      for (let t = p.startDate.getTime(); t <= p.endDate.getTime(); t += DAY_MS) {
        const date = new Date(t).toISOString().slice(0, 10);
        if (date >= from && date <= to) days.push({ date, listingModelKey: p.listingModelKey, price: Number(p.price) });
      }
      return days;
    });
    return {
      ownerId: boat.ownerId,
      status: String(boat.status),
      structuredRules: (boat.structuredRules as Record<string, unknown> | null) ?? null,
      capacity: Number.isInteger(capacity) && capacity > 0 ? capacity : null,
      pricing: boat.pricing.map((p) => ({ listingModelKey: p.listingModelKey, price: Number(p.price) })),
      dayPrices,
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
    const now = new Date();
    // Yesterday too: a night tour is still out this morning.
    const upcoming = { boatId, endDate: { gte: new Date(now.getTime() - 2 * DAY_MS) } };
    const [rows, blocks, mocks] = await Promise.all([
      prisma.booking.findMany({ where: { AND: [upcoming, holding(now)] }, select: { status: true, ...TIMES } }),
      // The captain's own blocks and offline reservations are just as unavailable to guests.
      prisma.calendarBlock.findMany({
        where: upcoming,
        select: { model: true, startDate: true, endDate: true, startTime: true, endTime: true },
      }),
      prisma.calendarMockReservation.findMany({ where: upcoming, select: { startDate: true, endDate: true } }),
    ]);
    const range = (r: RentalTimes, status: BookingStatus | "BLOCKED") => {
      const { startDate, endDate, startTime, endTime } = asRange(r);
      return { startDate: startDate.toISOString(), endDate: endDate.toISOString(), startTime, endTime, status };
    };
    return [
      ...rows.map((r) => range(bookingTimes(r), r.status as BookingStatus)),
      ...blocks.map((b) => range(blockTimes(b), "BLOCKED")),
      ...mocks.map((m) => range(m, "BLOCKED")),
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
    const pending: Prisma.BookingWhereInput = {
      guestEmail: { equals: guestEmail, mode: "insensitive" },
      ...answerable(new Date()),
    };
    const [forBoat, total] = await Promise.all([
      prisma.booking.count({ where: { ...pending, boatId } }),
      prisma.booking.count({ where: pending }),
    ]);
    return { forBoat, total };
  }
}

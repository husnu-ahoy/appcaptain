import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { boatRepository, prisma, type Prisma } from "@ahoy/database";
import { adminCan, clearDayPriceSchema, createBlockSchema, setDayPriceSchema } from "@ahoy/shared";
import type { AuthUser } from "../../../plugins/captain-auth.js";
import { badRequest, notFound } from "../../../lib/errors.js";
import { parseDetailed, parseTyped } from "../../../lib/validate.js";
import * as calendar from "../../booking-calendar/booking-calendar.service.js";
import { createAuditLog } from "../audit.js";

/**
 * Calendars in the admin panel: every boat's bookings by month, and one boat's
 * bookings, closed days and prices. The rules are the captain panel's
 * (booking-calendar.service); the team acts on the owner's calendar and every
 * change goes to the audit log under the admin's name.
 */

const boatId = (req: FastifyRequest) => (req.params as { id: string }).id;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Geçersiz tarih");
const monthSchema = z.object({ from: day, to: day });
const priceSchema = z.object({
  listingModelKey: z.string().min(1).max(64),
  price: z.number().positive().max(99_999_999),
  currency: z.string().length(3).default("TRY"),
});

const MAX_RANGE_DAYS = 62;
const MAX_BOOKINGS = 1000;

const BOOKING_SELECT = {
  id: true,
  boatId: true,
  status: true,
  startDate: true,
  endDate: true,
  startTime: true,
  endTime: true,
  guestName: true,
  guestCount: true,
  totalPrice: true,
  currency: true,
} as const;

/** The calendar service checks ownership; the team works on the owner's behalf. */
async function asOwner(id: string): Promise<AuthUser> {
  const boat = await boatRepository.getOwnership(id);
  if (!boat) throw notFound("Tekne bulunamadı");
  return { id: boat.ownerId, email: null, role: "OWNER" as AuthUser["role"] };
}

export async function adminCalendarRoutes(app: FastifyInstance) {
  /** All boats: requests and bookings that touch the given days. */
  app.get("/calendar", { onRequest: [app.requireAdminPermission("bookings.read")] }, async (req) => {
    const { from, to } = parseTyped(monthSchema, req.query);
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T23:59:59.999Z`);
    const days = (end.getTime() - start.getTime()) / 86_400_000;
    if (!(days > 0 && days <= MAX_RANGE_DAYS)) throw badRequest("Geçersiz tarih aralığı");
    const bookings = await prisma.booking.findMany({
      where: {
        status: { in: ["PENDING", "OFFERED", "APPROVED", "COMPLETED"] },
        startDate: { lte: end },
        endDate: { gte: start },
      },
      orderBy: { startDate: "asc" },
      take: MAX_BOOKINGS,
      select: { ...BOOKING_SELECT, boat: { select: { title: true } } },
    });
    return { bookings: bookings.map(({ boat, ...b }) => ({ ...b, boatTitle: boat.title })) };
  });

  /** One boat's calendar in a single answer. Guests stay anonymous for roles that may not read bookings. */
  app.get("/boats/:id/calendar", { onRequest: [app.requireAdminPermission("listings.read")] }, async (req) => {
    const id = boatId(req);
    const owner = await asOwner(id);
    const since = new Date();
    since.setUTCFullYear(since.getUTCFullYear() - 1);
    const [boat, bookings, blocks, dayPrices, mockReservations] = await Promise.all([
      prisma.boat.findUniqueOrThrow({
        where: { id },
        select: {
          id: true,
          title: true,
          status: true,
          listingModels: { select: { listingModelKey: true } },
          pricing: { select: { listingModelKey: true, price: true, currency: true } },
        },
      }),
      prisma.booking.findMany({
        where: { boatId: id, status: { in: ["PENDING", "OFFERED", "APPROVED"] }, endDate: { gte: since } },
        orderBy: { startDate: "asc" },
        take: MAX_BOOKINGS,
        select: BOOKING_SELECT,
      }),
      calendar.listBlocks(id),
      calendar.listDayPrices(id, owner),
      calendar.listMockReservations(id, owner),
    ]);
    const named = adminCan(req.adminUser!.role, "bookings.read");
    return {
      boat: {
        id: boat.id,
        title: boat.title,
        status: boat.status,
        listingModels: boat.listingModels.map((m) => ({ key: m.listingModelKey })),
        pricing: boat.pricing.map((p) => ({ ...p, price: Number(p.price) })),
      },
      bookings: named ? bookings : bookings.map((b) => ({ ...b, guestName: "Misafir", totalPrice: null })),
      blocks,
      dayPrices,
      mockReservations,
    };
  });

  const audit = (req: FastifyRequest, action: string, metadata: Prisma.InputJsonObject) =>
    createAuditLog({
      adminId: req.adminUser!.id,
      action,
      targetType: "Boat",
      targetId: boatId(req),
      metadata,
      ip: req.ip,
    });

  app.post("/boats/:id/calendar/blocks", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req, reply) => {
    const id = boatId(req);
    const body = parseDetailed(createBlockSchema, { ...((req.body ?? {}) as object), boatId: id });
    const block = await calendar.createBlock(body, await asOwner(id));
    await audit(req, "BOAT_CALENDAR_CLOSED", {
      startDate: block.startDate,
      endDate: block.endDate,
      startTime: block.startTime,
      endTime: block.endTime,
    });
    return reply.code(201).send(block);
  });

  /** A block or an old test entry must belong to the boat in the address. */
  app.delete("/boats/:id/calendar/blocks/:blockId", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req, reply) => {
    const id = boatId(req);
    const { blockId } = req.params as { blockId: string };
    const block = await prisma.calendarBlock.findFirst({ where: { id: blockId, boatId: id }, select: { startDate: true, endDate: true } });
    if (!block) throw notFound("Kayıt bulunamadı");
    await calendar.deleteBlock(blockId, await asOwner(id));
    await audit(req, "BOAT_CALENDAR_REOPENED", { startDate: block.startDate, endDate: block.endDate });
    return reply.code(204).send();
  });

  app.delete("/boats/:id/calendar/mock-reservations/:entryId", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req, reply) => {
    const id = boatId(req);
    const { entryId } = req.params as { entryId: string };
    const entry = await prisma.calendarMockReservation.findFirst({ where: { id: entryId, boatId: id }, select: { id: true } });
    if (!entry) throw notFound("Kayıt bulunamadı");
    await calendar.deleteMockReservation(entryId, await asOwner(id));
    await audit(req, "BOAT_CALENDAR_REOPENED", { testEntry: entryId });
    return reply.code(204).send();
  });

  app.put("/boats/:id/calendar/day-prices", { onRequest: [app.requireAdminPermission("listings.pricing")] }, async (req) => {
    const id = boatId(req);
    const body = parseDetailed(setDayPriceSchema, req.body);
    const saved = await calendar.setDayPrices(id, body, await asOwner(id));
    await audit(req, "BOAT_DAY_PRICES_SET", { ...body });
    return saved;
  });

  app.post("/boats/:id/calendar/day-prices/clear", { onRequest: [app.requireAdminPermission("listings.pricing")] }, async (req, reply) => {
    const id = boatId(req);
    const body = parseDetailed(clearDayPriceSchema, req.body);
    await calendar.clearDayPrices(id, body, await asOwner(id));
    await audit(req, "BOAT_DAY_PRICES_CLEARED", { ...body });
    return reply.code(204).send();
  });

  app.patch("/boats/:id/calendar/pricing", { onRequest: [app.requireAdminPermission("listings.pricing")] }, async (req, reply) => {
    const id = boatId(req);
    const body = parseTyped(priceSchema, req.body);
    await calendar.updateCalendarPrice(id, body, await asOwner(id));
    await audit(req, "BOAT_PRICING_UPDATED", { ...body });
    return reply.code(204).send();
  });
}

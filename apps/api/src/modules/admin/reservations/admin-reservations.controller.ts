import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { prisma, type Prisma } from "@ahoy/database";
import { HttpError } from "../../../lib/errors.js";
import { notifyBookingCancelled } from "../../../lib/mail/notify.js";
import { BookingStatus } from "@ahoy/shared";
import { parseTyped } from "../../../lib/validate.js";
import { syncBookingCalendar } from "../../calendar-invites/calendar.service.js";
import { cancelBookingAsAdmin, refundPayment } from "../finance/payment-transitions.js";
import { createAuditLog } from "../audit.js";
import { dateParam, enumParam, pageParams } from "../../../lib/query.js";

const BOOKING_PAYMENT_SELECT = {
  id: true,
  amount: true,
  commission: true,
  netAmount: true,
  currency: true,
  status: true,
  method: true,
  paidAt: true,
  payoutAt: true,
  invoiceUrl: true,
  note: true,
  createdAt: true,
} as const;

const noteSchema = z.object({ note: z.string().trim().max(500).optional() });
const actorOf = (req: FastifyRequest) => ({ adminId: req.adminUser!.id, ip: req.ip });

export async function adminReservationsRoutes(app: FastifyInstance) {
  app.get("/reservations", { onRequest: [app.requireAdminPermission("bookings.read")] }, async (req) => {
    const q = req.query as {
      status?: string;
      search?: string;
      dateFrom?: string;
      dateTo?: string;
      page?: string;
      limit?: string;
    };
    const { page, limit, skip } = pageParams(q);

    const where: Prisma.BookingWhereInput = {};
    where.status = enumParam(q.status, Object.values(BookingStatus), "durum");
    if (q.search) {
      where.OR = [
        { guestName: { contains: q.search, mode: "insensitive" } },
        { guestEmail: { contains: q.search, mode: "insensitive" } },
        { boat: { title: { contains: q.search, mode: "insensitive" } } },
      ];
    }
    if (q.dateFrom || q.dateTo) {
      where.startDate = {};
      if (q.dateFrom) where.startDate.gte = dateParam(q.dateFrom, "başlangıç tarihi");
      if (q.dateTo) where.startDate.lte = dateParam(q.dateTo, "bitiş tarihi");
    }

    const [items, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          guestName: true,
          guestEmail: true,
          guestPhone: true,
          guestCount: true,
          rentalType: true,
          startDate: true,
          endDate: true,
          startTime: true,
          endTime: true,
          totalPrice: true,
          currency: true,
          status: true,
          rejectionNote: true,
          createdAt: true,
          boat: { select: { id: true, title: true, owner: { select: { id: true, fullName: true, email: true } } } },
          bookingPayment: { select: { status: true, amount: true, currency: true } },
        },
      }),
      prisma.booking.count({ where }),
    ]);

    return { items, total, page, limit };
  });

  // Full reservation detail including payment info
  app.get("/reservations/:id", { onRequest: [app.requireAdminPermission("bookings.read")] }, async (req) => {
    const { id } = req.params as { id: string };
    const booking = await prisma.booking.findUnique({
      where: { id },
      select: {
        id: true,
        guestName: true,
        guestEmail: true,
        guestPhone: true,
        guestCount: true,
        rentalType: true,
        startDate: true,
        endDate: true,
        startTime: true,
        endTime: true,
        totalPrice: true,
        currency: true,
        message: true,
        status: true,
        rejectionNote: true,
        estimatedPrice: true,
        estimateLines: true,
        respondBy: true,
        closedBy: true,
        reviews: { select: { author: true, rating: true, comment: true, createdAt: true, hiddenAt: true }, orderBy: { createdAt: "asc" } },
        createdAt: true,
        updatedAt: true,
        boat: {
          select: {
            id: true,
            title: true,
            boatTypeKey: true,
            owner: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
        bookingPayment: { select: BOOKING_PAYMENT_SELECT },
        guestConversation: { select: { id: true } },
      },
    });
    if (!booking) throw new HttpError(404, "Rezervasyon bulunamadı.", "NOT_FOUND");
    return { booking };
  });

  // Cancel a booking (admin override). Rules and audit entry: finance/payment-transitions.ts.
  app.patch("/reservations/:id/cancel", { onRequest: [app.requireAdminPermission("bookings.cancel")] }, async (req) => {
    const { id } = req.params as { id: string };
    const { note } = parseTyped(noteSchema, req.body ?? {});
    const booking = await cancelBookingAsAdmin(id, note, actorOf(req));
    syncBookingCalendar(id);
    // Guest and captain hear about it (no-op without a mail provider).
    await notifyBookingCancelled(id);
    return { booking };
  });

  // Marks the payment record REFUNDED; the money itself is returned by hand (no provider is wired).
  app.post("/reservations/:id/refund", { onRequest: [app.requireAdminPermission("finance.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    const { note } = parseTyped(noteSchema, req.body ?? {});
    const result = await refundPayment({ bookingId: id }, note ?? "Admin tarafından iade edildi", actorOf(req), {
      action: "RESERVATION_REFUNDED",
      targetType: "Booking",
    });
    syncBookingCalendar(id);
    await notifyBookingCancelled(id);
    return result;
  });

  /** Takes the guest's review off the boat's page, or puts it back. */
  app.patch("/reservations/:id/guest-review", { onRequest: [app.requireAdminPermission("reviews.moderate")] }, async (req) => {
    const { id } = req.params as { id: string };
    const { hidden } = parseTyped(z.object({ hidden: z.boolean() }), req.body);
    const { count } = await prisma.bookingReview.updateMany({ where: { bookingId: id, author: "GUEST" }, data: { hiddenAt: hidden ? new Date() : null } });
    if (count === 0) throw new HttpError(404, "Yorum bulunamadı.", "NOT_FOUND");
    await createAuditLog({
      adminId: req.adminUser!.id,
      action: hidden ? "REVIEW_HIDDEN" : "REVIEW_RESTORED",
      targetType: "Booking",
      targetId: id,
      ip: req.ip,
    });
    return { hidden };
  });
}

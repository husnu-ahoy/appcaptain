import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  BookingStatus,
  type BookingListQuery,
  type CreateBookingInput,
  approveBookingSchema,
  createBookingSchema,
  rejectBookingSchema,
} from "@ahoy/shared";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { assertTurnstile } from "../../../lib/turnstile.js";
import { parseDetailed } from "../../../lib/validate.js";
import { assertCalendarVisible } from "../../booking-calendar/authorization.js";
import * as service from "../services/booking.service.js";

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/**
 * Anonymous requests, shared by every API instance (audit A-17). A family
 * comparing boats sends a handful; a script blocking calendars sends hundreds.
 */
const bookingIpLimiter = new RateLimiter("booking:ip", [
  { limit: 5, ms: 10 * MINUTE },
  { limit: 20, ms: DAY },
]);
const bookingEmailLimiter = new RateLimiter("booking:email", [{ limit: 5, ms: DAY }]);
const TOO_MANY_BOOKINGS = "Çok fazla rezervasyon talebi gönderildi. Lütfen daha sonra tekrar dene.";

/** The limiter's 429 carries the wait in seconds; browsers read it from this header. */
async function withRetryAfter<T>(reply: FastifyReply, step: Promise<T>): Promise<T> {
  try {
    return await step;
  } catch (err) {
    const seconds = (err as { retryAfterSeconds?: number }).retryAfterSeconds;
    if (seconds) reply.header("retry-after", String(seconds));
    throw err;
  }
}

function listQuery(req: FastifyRequest): BookingListQuery {
  const q = req.query as { status?: string; page?: string; limit?: string };
  const status =
    q.status && Object.values(BookingStatus).includes(q.status as BookingStatus)
      ? (q.status as BookingStatus)
      : undefined;
  return {
    status,
    page: q.page ? Number(q.page) : undefined,
    limit: q.limit ? Number(q.limit) : undefined,
  };
}

/** Public endpoints — no authentication required (guest booking requests). */
export async function publicBookingRoutes(app: FastifyInstance) {
  app.post("/bookings", async (req, reply) => {
    // Anonymous, and every PENDING request blocks the boat's calendar: the prime target for scripts.
    await assertTurnstile(req, "booking");
    const body = parseDetailed(createBookingSchema, req.body) as CreateBookingInput;
    // Before anything is written: per address, then per guest e-mail.
    await withRetryAfter(reply, bookingIpLimiter.assert(req.ip, TOO_MANY_BOOKINGS));
    await withRetryAfter(reply, bookingEmailLimiter.assert(body.guestEmail.toLowerCase(), TOO_MANY_BOOKINGS));
    const booking = await service.createBooking(body);
    return reply.code(201).send({ booking });
  });

  app.get("/bookings/boat/:boatId/availability", async (req, reply) => {
    const boatId = (req.params as { boatId: string }).boatId;
    await assertCalendarVisible(boatId, req, reply);
    if (reply.sent) return reply;
    const blockedRanges = await service.getAvailability(boatId);
    return { blockedRanges };
  });
}

/** Captain endpoints — require auth; scoped to the captain's own boats. */
export async function captainBookingRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  app.get("/bookings/captain", async (req) => {
    return service.listCaptainBookings(req.authUser!.id, listQuery(req));
  });

  app.patch("/bookings/:id/approve", async (req) => {
    const { totalPrice } = parseDetailed(approveBookingSchema, req.body ?? {});
    const booking = await service.approveBooking(
      idParam(req),
      req.authUser!.id,
      totalPrice
    );
    return { booking };
  });

  app.patch("/bookings/:id/reject", async (req) => {
    const { rejectionNote } = parseDetailed(rejectBookingSchema, req.body ?? {});
    const booking = await service.rejectBooking(
      idParam(req),
      req.authUser!.id,
      rejectionNote
    );
    return { booking };
  });
}

/**
 * Customer endpoints — web müşterisinin Supabase oturumu (requireCustomer).
 * Kaptan JWT'si (requireAuth) burada çalışmaz: müşteri anahtarları Supabase
 * tarafından ES256 ile imzalanır. Kayıtlar, hesap e-postası Booking.guestEmail
 * ile eşleştirilerek bulunur — customerId kolonu yoktur.
 */
export async function customerBookingRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireCustomer);

  app.get("/bookings/mine", async (req) => {
    return service.listByCustomerEmail(req.customer!.email);
  });
}

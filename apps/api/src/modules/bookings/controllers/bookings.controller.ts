import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  BookingStatus,
  type BookingListQuery,
  type CaptainBookingListResponse,
  type SendBookingInput,
  approveBookingSchema,
  bookingEmailCodeSchema,
  bookingEmailVerifySchema,
  bookingForCaptain,
  bookingReviewSchema,
  createBookingSchema,
  guestReviewSchema,
  rejectBookingSchema,
} from "@ahoy/shared";
import { runInBackground } from "../../../lib/background.js";
import { bookingPath } from "../../../lib/booking-link.js";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { assertTurnstile } from "../../../lib/turnstile.js";
import { parseDetailed } from "../../../lib/validate.js";
import { assertCalendarVisible } from "../../booking-calendar/authorization.js";
import * as service from "../services/booking.service.js";
import { assertGuestEmail, sendBookingEmailCode, verifyBookingEmailCode } from "../services/guest-email.service.js";
import { sweepDueBookings } from "../services/lifecycle.service.js";
import { addReview, bookingOfLink, trackingView } from "../services/tracking.service.js";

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
/** The link itself cannot be guessed; this only keeps a script from hammering the database. */
const linkIpLimiter = new RateLimiter("booking:link", [{ limit: 60, ms: MINUTE }]);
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
  /** Step 1 for a guest without an account: a code to the address they typed. */
  app.post("/bookings/email-code", async (req, reply) => {
    // Sends an e-mail to any address: scripts stay out.
    await assertTurnstile(req, "booking");
    const { email } = parseDetailed(bookingEmailCodeSchema, req.body);
    return reply.code(202).send(await withRetryAfter(reply, sendBookingEmailCode(email, req.ip)));
  });

  /** Step 2: the right code becomes a proof the browser sends with the booking. */
  app.post("/bookings/email-code/verify", async (req, reply) => {
    const { ticket, code } = parseDetailed(bookingEmailVerifySchema, req.body);
    reply.header("cache-control", "no-store");
    return withRetryAfter(reply, verifyBookingEmailCode(ticket, code, req.ip));
  });

  app.post("/bookings", async (req, reply) => {
    // Anonymous, and every PENDING request blocks the boat's calendar: the prime target for scripts.
    await assertTurnstile(req, "booking");
    const { emailProof, ...body } = parseDetailed(createBookingSchema, req.body) as SendBookingInput;
    assertGuestEmail(body.guestEmail, { accountEmail: (await app.readCustomer(req))?.email, proof: emailProof });
    // Before anything is written: per address, then per guest e-mail.
    await withRetryAfter(reply, bookingIpLimiter.assert(req.ip, TOO_MANY_BOOKINGS));
    await withRetryAfter(reply, bookingEmailLimiter.assert(body.guestEmail.toLowerCase(), TOO_MANY_BOOKINGS));
    const booking = await service.createBooking(body);
    // Whoever sent the request may follow it from this page on, without an account.
    return reply.code(201).send({ booking: { ...booking, trackingPath: bookingPath(booking.id) } });
  });

  /**
   * One booking on its own page, for whoever holds the link from the e-mail
   * (lib/booking-link.ts). Reading never changes the guest's answer: mail
   * scanners open links.
   */
  const linkCode = (req: FastifyRequest) => (req.params as { code: string }).code;
  const opened = async (req: FastifyRequest, reply: FastifyReply) => {
    reply.header("cache-control", "no-store");
    await withRetryAfter(reply, linkIpLimiter.assert(req.ip, "Çok fazla deneme yapıldı. Biraz sonra tekrar dene."));
    return bookingOfLink(linkCode(req));
  };
  app.get("/bookings/track/:code", async (req, reply) => ({ booking: await trackingView(await opened(req, reply)) }));

  app.post("/bookings/track/:code/accept", async (req, reply) => {
    const booking = await service.acceptOffer(await opened(req, reply));
    return { booking: await trackingView(booking) };
  });

  app.post("/bookings/track/:code/cancel", async (req, reply) => {
    const booking = await service.cancelAsGuest(await opened(req, reply));
    return { booking: await trackingView(booking) };
  });

  app.post("/bookings/track/:code/review", async (req, reply) => {
    const booking = await opened(req, reply);
    await addReview(booking, "GUEST", parseDetailed(guestReviewSchema, req.body));
    return { booking: await trackingView(booking) };
  });

  app.get("/bookings/boat/:boatId/availability", async (req, reply) => {
    const boatId = (req.params as { boatId: string }).boatId;
    await assertCalendarVisible(boatId, req, reply);
    if (reply.sent) return reply;
    const blockedRanges = await service.getAvailability(boatId);
    runInBackground("overdue bookings", () => sweepDueBookings(), req.log);
    return { blockedRanges };
  });
}

/**
 * Captain endpoints — require auth; scoped to the captain's own boats.
 * The guest's phone and e-mail leave only with a standing booking: every
 * booking returned here goes through bookingForCaptain.
 */
export async function captainBookingRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  app.get("/bookings/captain", async (req): Promise<CaptainBookingListResponse> => {
    const list = await service.listCaptainBookings(req.authUser!.id, listQuery(req));
    return { ...list, bookings: list.bookings.map(bookingForCaptain) };
  });

  app.patch("/bookings/:id/approve", async (req) => {
    const { totalPrice } = parseDetailed(approveBookingSchema, req.body ?? {});
    const booking = await service.approveBooking(
      idParam(req),
      req.authUser!.id,
      totalPrice
    );
    return { booking: bookingForCaptain(booking) };
  });

  /** The captain rates the guest after the tour. */
  app.post("/bookings/:id/review", async (req) => {
    const booking = await service.loadOwnedBooking(idParam(req), req.authUser!.id);
    await addReview(booking, "CAPTAIN", parseDetailed(bookingReviewSchema, req.body));
    return { ok: true };
  });

  app.patch("/bookings/:id/reject", async (req) => {
    const { rejectionNote } = parseDetailed(rejectBookingSchema, req.body ?? {});
    const booking = await service.rejectBooking(
      idParam(req),
      req.authUser!.id,
      rejectionNote
    );
    return { booking: bookingForCaptain(booking) };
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

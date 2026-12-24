import { prisma, type Prisma } from "@ahoy/database";
import { BookingPaymentStatus, BookingStatus } from "@ahoy/shared";
import { conflict, notFound } from "../../../lib/errors.js";

/**
 * Every change of a payment record's state, and of a booking's state by the
 * Ahoy team, goes through this file (security audit A-08).
 *
 * These rows are bookkeeping: no money moves here, there is no payment provider
 * yet. The rules still matter, because payouts are made from them:
 *
 *   PENDING ──▶ PAID ──▶ PAYOUT_SENT ──▶ REFUNDED
 *      │          └─────────────────────▶ REFUNDED
 *      └─▶ FAILED (the booking was cancelled before anything was paid)
 *
 * - A payment is settled or paid out only while its booking stands
 *   (APPROVED/COMPLETED); only money that came in can be refunded.
 * - Each step is a conditional UPDATE inside a transaction: two administrators
 *   pressing the same button at once cannot both succeed.
 * - The audit entry is written in the same transaction, so no change of state
 *   exists without a record of who made it.
 * Amounts are never taken from the request.
 */

export interface AdminActor {
  adminId: string;
  ip?: string;
}

type Tx = Prisma.TransactionClient;

const LIVE_BOOKING: BookingStatus[] = [BookingStatus.APPROVED, BookingStatus.COMPLETED];
const REFUNDABLE: BookingPaymentStatus[] = [BookingPaymentStatus.PAID, BookingPaymentStatus.PAYOUT_SENT];
const CANCELLABLE: BookingStatus[] = [BookingStatus.PENDING, BookingStatus.OFFERED, BookingStatus.APPROVED];

const CHANGED_MEANWHILE = "Kayıt bu sırada değişti. Sayfayı yenileyip tekrar dene.";

async function loadPayment(tx: Tx, where: Prisma.BookingPaymentWhereUniqueInput) {
  const payment = await tx.bookingPayment.findUnique({
    where,
    include: { booking: { select: { id: true, status: true } } },
  });
  if (!payment) throw notFound("Ödeme bulunamadı");
  return payment;
}

async function audit(
  tx: Tx,
  actor: AdminActor,
  entry: { action: string; targetType: string; targetId: string; metadata: Prisma.InputJsonObject }
) {
  await tx.auditLog.create({ data: { ...entry, adminId: actor.adminId, ip: actor.ip } });
}

/** The guest's money arrived (bank transfer, cash on board …). */
export function markPaymentPaid(id: string, input: { method?: string; note?: string }, actor: AdminActor) {
  return prisma.$transaction(async (tx) => {
    const payment = await loadPayment(tx, { id });
    if (payment.status !== BookingPaymentStatus.PENDING) throw conflict("Yalnızca bekleyen ödeme tahsil edildi olarak işaretlenebilir");
    if (!LIVE_BOOKING.includes(payment.booking.status)) throw conflict("Bu ödemenin rezervasyonu artık geçerli değil");
    const { count } = await tx.bookingPayment.updateMany({
      where: { id, status: BookingPaymentStatus.PENDING, booking: { status: { in: LIVE_BOOKING } } },
      data: {
        status: BookingPaymentStatus.PAID,
        paidAt: new Date(),
        method: input.method ?? payment.method,
        note: input.note ?? payment.note,
      },
    });
    if (count === 0) throw conflict(CHANGED_MEANWHILE);
    await audit(tx, actor, {
      action: "PAYMENT_MARKED_PAID",
      targetType: "BookingPayment",
      targetId: id,
      metadata: { amount: payment.amount, currency: payment.currency, method: input.method ?? null },
    });
    return tx.bookingPayment.findUniqueOrThrow({ where: { id }, select: { id: true, status: true, paidAt: true, bookingId: true } });
  });
}

/** The captain's share was transferred. */
export function approvePayout(id: string, note: string | undefined, actor: AdminActor) {
  return prisma.$transaction(async (tx) => {
    const payment = await loadPayment(tx, { id });
    if (payment.status === BookingPaymentStatus.PAYOUT_SENT) throw conflict("Bu ödeme kaptana zaten aktarıldı");
    if (payment.status !== BookingPaymentStatus.PAID) throw conflict("Yalnızca tahsil edilmiş ödeme kaptana aktarılabilir");
    if (!LIVE_BOOKING.includes(payment.booking.status)) {
      throw conflict("Rezervasyon iptal edilmiş; bu ödeme aktarılamaz, iade edilmeli");
    }
    const { count } = await tx.bookingPayment.updateMany({
      where: { id, status: BookingPaymentStatus.PAID, booking: { status: { in: LIVE_BOOKING } } },
      data: { status: BookingPaymentStatus.PAYOUT_SENT, payoutAt: new Date(), note: note ?? payment.note },
    });
    if (count === 0) throw conflict(CHANGED_MEANWHILE);
    await audit(tx, actor, {
      action: "PAYOUT_APPROVED",
      targetType: "BookingPayment",
      targetId: id,
      metadata: { captainId: payment.captainId, amount: payment.netAmount, currency: payment.currency },
    });
    return tx.bookingPayment.findUniqueOrThrow({ where: { id }, select: { id: true, status: true, payoutAt: true } });
  });
}

/** A payout is held back: the state stays PAID, only the note changes. */
export function delayPayout(id: string, note: string | undefined, actor: AdminActor) {
  return prisma.$transaction(async (tx) => {
    const payment = await loadPayment(tx, { id });
    const { count } = await tx.bookingPayment.updateMany({
      where: { id, status: BookingPaymentStatus.PAID },
      data: { note: note ?? "Ödeme geciktirildi (admin)" },
    });
    if (count === 0) throw conflict("Yalnızca tahsil edilmiş ödeme geciktirilebilir");
    await audit(tx, actor, {
      action: "PAYOUT_DELAYED",
      targetType: "BookingPayment",
      targetId: id,
      metadata: { captainId: payment.captainId, note: note ?? null },
    });
    return tx.bookingPayment.findUniqueOrThrow({ where: { id }, select: { id: true, status: true, note: true } });
  });
}

/** Records a refund and cancels the booking with it. */
export function refundPayment(
  where: { id: string } | { bookingId: string },
  note: string,
  actor: AdminActor,
  auditAs: { action: "PAYMENT_REFUNDED" | "RESERVATION_REFUNDED"; targetType: "BookingPayment" | "Booking" }
) {
  return prisma.$transaction(async (tx) => {
    const payment = await loadPayment(tx, where);
    if (payment.status === BookingPaymentStatus.REFUNDED) throw conflict("Bu ödeme zaten iade edildi");
    if (!REFUNDABLE.includes(payment.status)) {
      throw conflict("Tahsil edilmemiş ödeme iade edilemez; rezervasyonu iptal et");
    }
    const { count } = await tx.bookingPayment.updateMany({
      where: { id: payment.id, status: payment.status },
      data: { status: BookingPaymentStatus.REFUNDED, note },
    });
    if (count === 0) throw conflict(CHANGED_MEANWHILE);
    const booking = await tx.booking.update({
      where: { id: payment.bookingId },
      data: { status: BookingStatus.CANCELLED, rejectionNote: note },
      select: { id: true, status: true },
    });
    await audit(tx, actor, {
      action: auditAs.action,
      targetType: auditAs.targetType,
      targetId: auditAs.targetType === "Booking" ? payment.bookingId : payment.id,
      metadata: {
        amount: payment.amount,
        currency: payment.currency,
        previousPaymentStatus: payment.status,
        previousBookingStatus: payment.booking.status,
        note,
      },
    });
    return {
      booking,
      payment: {
        id: payment.id,
        status: BookingPaymentStatus.REFUNDED,
        amount: payment.amount,
        currency: payment.currency,
      },
    };
  });
}

/** Cancels an open booking. One with collected money must be refunded instead. */
export function cancelBookingAsAdmin(id: string, note: string | undefined, actor: AdminActor) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id },
      select: { status: true, bookingPayment: { select: { status: true } } },
    });
    if (!booking) throw notFound("Rezervasyon bulunamadı");
    if (booking.status === BookingStatus.CANCELLED) throw conflict("Rezervasyon zaten iptal edilmiş");
    if (!CANCELLABLE.includes(booking.status)) {
      throw conflict("Yalnızca bekleyen veya onaylı rezervasyon iptal edilebilir");
    }
    if (booking.bookingPayment && REFUNDABLE.includes(booking.bookingPayment.status)) {
      throw conflict("Bu rezervasyonun tahsil edilmiş ödemesi var; iptal yerine iade kaydı aç");
    }
    // First the payment: a PENDING one is closed here, so it can no longer become PAID.
    await tx.bookingPayment.updateMany({
      where: { bookingId: id, status: BookingPaymentStatus.PENDING },
      data: { status: BookingPaymentStatus.FAILED },
    });
    const { count } = await tx.booking.updateMany({
      where: {
        id,
        status: { in: CANCELLABLE },
        NOT: { bookingPayment: { status: { in: REFUNDABLE } } },
      },
      data: { status: BookingStatus.CANCELLED, closedBy: "ADMIN", respondBy: null, rejectionNote: note ?? "Admin tarafından iptal edildi" },
    });
    if (count === 0) throw conflict(CHANGED_MEANWHILE);
    await audit(tx, actor, {
      action: "RESERVATION_CANCELLED",
      targetType: "Booking",
      targetId: id,
      metadata: { note: note ?? null, previousStatus: booking.status },
    });
    return tx.booking.findUniqueOrThrow({ where: { id }, select: { id: true, status: true, rejectionNote: true } });
  });
}

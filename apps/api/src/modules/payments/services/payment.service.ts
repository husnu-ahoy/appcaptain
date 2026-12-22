import type {
  BookingPaymentListQuery,
  BookingPaymentListResponse,
} from "@ahoy/shared";
import { bookingPaymentRepository } from "@ahoy/database";
import { forbidden, notFound } from "../../../lib/errors.js";

export async function listCaptainPayments(
  captainId: string,
  query: BookingPaymentListQuery
): Promise<BookingPaymentListResponse> {
  const [list, stats] = await Promise.all([
    bookingPaymentRepository.listForCaptain(captainId, query),
    bookingPaymentRepository.statsForCaptain(captainId),
  ]);
  return { ...list, stats };
}

export async function getPayment(
  id: string,
  requesterId: string
) {
  const payment = await bookingPaymentRepository.getById(id);
  if (!payment) throw notFound("Ödeme bulunamadı");
  if (payment.captainId !== requesterId) {
    throw forbidden("Bu ödemeye erişim yetkiniz yok");
  }
  return payment;
}

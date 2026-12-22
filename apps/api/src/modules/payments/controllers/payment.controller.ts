import type { FastifyInstance, FastifyRequest } from "fastify";
import {
  BookingPaymentStatus,
  type BookingPaymentListQuery,
} from "@ahoy/shared";
import * as service from "../services/payment.service.js";

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;

function listQuery(req: FastifyRequest): BookingPaymentListQuery {
  const q = req.query as { status?: string; page?: string; limit?: string };
  const status =
    q.status &&
    Object.values(BookingPaymentStatus).includes(q.status as BookingPaymentStatus)
      ? (q.status as BookingPaymentStatus)
      : undefined;
  return {
    status,
    page: q.page ? Number(q.page) : undefined,
    limit: q.limit ? Number(q.limit) : undefined,
  };
}

/** Captain endpoints — scoped to the captain's own payments. */
export async function captainPaymentRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAuth);

  app.get("/payments", async (req) => {
    return service.listCaptainPayments(req.authUser!.id, listQuery(req));
  });

  app.get("/payments/:id", async (req) => {
    const payment = await service.getPayment(idParam(req), req.authUser!.id);
    return { payment };
  });
}

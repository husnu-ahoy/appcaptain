"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { Alert, Icon, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api } from "../../../lib/api";
import { useAdminCan } from "../../../lib/admin-role";
import { bookingDay, bookingStatus, dateTr, moneyTr, PAYMENT_METHOD_LABELS, paymentStatus, RENTAL_TYPE_LABELS } from "../../../lib/labels";
import { useLoad } from "../../../lib/use-list";
import { CancelBookingButton, GuestReviewVisibility, PaymentActions } from "../../../components/BookingActions";

const CLOSED_BY: Record<string, string> = { GUEST: "Misafir", CAPTAIN: "Kaptan", ADMIN: "AhoyBoat ekibi" };

export default function ReservationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const can = useAdminCan();
  const { data, error, reload } = useLoad(id, () => api.getReservation(id));
  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <SkeletonRows count={5} />;

  const b = data.booking;
  const pay = b.bookingPayment;
  const st = bookingStatus(b.status);
  const ps = pay ? paymentStatus(pay.status) : null;
  const owner = b.boat.owner;
  const day = (value: string, time: string | null) => [bookingDay(value), time].filter(Boolean).join(", ");

  return (
    <>
      <Link href="/reservations" className="cp-link mb-3">
        <Icon name="arrow-left" className="cp-icon--sm" />
        Rezervasyonlar
      </Link>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone={st.tone}>{st.label}</StatusTag>
            {`No ${b.id.slice(-8)} · ${dateTr(b.createdAt)}`}
          </span>
        }
        title={b.guestName ?? "Rezervasyon"}
        actions={<CancelBookingButton booking={b} onChanged={reload} />}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Box title="Kiralama">
          <Row label="Tekne">
            <Link href={`/boats/${b.boat.id}`} className="cp-link !whitespace-normal">
              {b.boat.title ?? "İsimsiz ilan"}
            </Link>
          </Row>
          <Row label="Tür">{RENTAL_TYPE_LABELS[b.rentalType] ?? b.rentalType}</Row>
          <Row label="Başlangıç">{day(b.startDate, b.startTime)}</Row>
          {b.endDate ? <Row label="Bitiş">{day(b.endDate, b.endTime)}</Row> : null}
          <Row label="Kişi">{b.guestCount ?? "—"}</Row>
          {b.estimatedPrice != null ? <Row label="Misafirin gördüğü">{moneyTr(b.estimatedPrice, b.currency ?? "TRY")}</Row> : null}
          {b.estimateLines && b.estimateLines.length > 1
            ? b.estimateLines.map((l, i) => (
                <Row key={i} label={l.label}>
                  {moneyTr(l.amount, b.currency ?? "TRY")}
                </Row>
              ))
            : null}
          <Row label="Kaptanın fiyatı">{b.totalPrice != null ? moneyTr(b.totalPrice, b.currency ?? "TRY") : "—"}</Row>
          {b.respondBy && (b.status === "PENDING" || b.status === "OFFERED") ? <Row label="Son yanıt">{dateTr(b.respondBy)}</Row> : null}
          {b.closedBy ? (
            <Row label={b.status === "EXPIRED" ? "Yanıtlamayan" : "İptal eden"}>{CLOSED_BY[b.closedBy] ?? b.closedBy}</Row>
          ) : null}
          {b.rejectionNote ? <Row label="İptal ya da red notu">{b.rejectionNote}</Row> : null}
        </Box>
        <Box title="Ödeme">
          {pay && ps ? (
            <>
              <Row label="Durum">
                <StatusTag tone={ps.tone}>{ps.label}</StatusTag>
              </Row>
              <Row label="Yöntem">{pay.method ? (PAYMENT_METHOD_LABELS[pay.method] ?? pay.method) : "—"}</Row>
              <Row label="Misafirin ödediği">{moneyTr(pay.amount, pay.currency)}</Row>
              <Row label="Komisyonumuz">{moneyTr(pay.commission, pay.currency)}</Row>
              <Row label="Kaptanın payı">{moneyTr(pay.netAmount, pay.currency)}</Row>
              {pay.paidAt ? <Row label="Tahsilat">{dateTr(pay.paidAt)}</Row> : null}
              {pay.payoutAt ? <Row label="Aktarım">{dateTr(pay.payoutAt)}</Row> : null}
              {pay.invoiceUrl ? (
                <Row label="Fatura">
                  <a href={pay.invoiceUrl} target="_blank" rel="noopener noreferrer" className="cp-link">
                    Aç
                  </a>
                </Row>
              ) : null}
              {pay.note ? <Row label="Not">{pay.note}</Row> : null}
              <div className="flex flex-wrap gap-2 pt-2">
                <PaymentActions payment={pay} booking={b} captain={owner.fullName ?? owner.email} onChanged={reload} />
              </div>
            </>
          ) : (
            <p className="cp-admin-text">Kaptan isteği onaylayınca ödeme kaydı açılır.</p>
          )}
        </Box>
        <Box title="Misafir">
          <Row label="Ad soyad">{b.guestName ?? "—"}</Row>
          <Row label="E-posta">{b.guestEmail ?? "—"}</Row>
          <Row label="Telefon">{b.guestPhone ?? "—"}</Row>
          {b.message ? (
            <div>
              <dt className="text-gray-500">Mesaj</dt>
              <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{b.message}</dd>
            </div>
          ) : null}
        </Box>
        <Box title="Kaptan">
          <Row label="Ad soyad">
            {can("users.read") ? (
              <Link href={`/users/${owner.id}`} className="cp-link">
                {owner.fullName ?? "Kaptan sayfası"}
              </Link>
            ) : (
              (owner.fullName ?? "—")
            )}
          </Row>
          <Row label="E-posta">{owner.email ?? "—"}</Row>
          <Row label="Telefon">{owner.phone ?? "—"}</Row>
        </Box>
        {b.reviews.length > 0 ? (
          <Box title="Değerlendirmeler">
            {b.reviews.map((r) => (
              <Row key={r.author} label={r.author === "GUEST" ? "Misafir" : "Kaptan"}>
                {r.rating}/5{r.comment ? ` · ${r.comment}` : ""}
                {r.author === "GUEST" ? <GuestReviewVisibility bookingId={b.id} hidden={!!r.hiddenAt} onChanged={reload} /> : null}
              </Row>
            ))}
          </Box>
        ) : null}
      </div>
    </>
  );
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cp-card">
      <h2 className="cp-admin-h">{title}</h2>
      <dl className="mt-4 space-y-3">{children}</dl>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-gray-500">{label}</dt>
      <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

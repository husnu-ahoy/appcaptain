"use client";

import { useEffect, useState } from "react";
import {
  BOOKING_PAYMENT_STATUS_LABELS,
  BookingPaymentStatus,
  formatBookingPaymentAmount,
  type BookingPaymentDTO,
  type BookingPaymentStats,
} from "@ahoy/shared";
import {
  Alert,
  DataTable,
  EmptyState,
  PageHeader,
  SkeletonRows,
  StatusTag,
  type Tone,
} from "../../components/ds";
import { AppShell } from "../../components/layout/AppShell";
import { api, ApiError } from "../../lib/api";

// Durum etiketleri küçük ve pastel (components/ds StatusTag).
const STATUS_TONE: Record<BookingPaymentStatus, Tone> = {
  PENDING: "warning",
  PAID: "success",
  PAYOUT_SENT: "info",
  REFUNDED: "neutral",
  FAILED: "danger",
};

const FILTERS: Array<{ value: "" | BookingPaymentStatus; label: string }> = [
  { value: "", label: "Tümü" },
  { value: BookingPaymentStatus.PENDING, label: "Bekleniyor" },
  { value: BookingPaymentStatus.PAID, label: "Ödendi" },
  { value: BookingPaymentStatus.PAYOUT_SENT, label: "Hesabınızda" },
  { value: BookingPaymentStatus.REFUNDED, label: "İade" },
];

function paymentDate(p: BookingPaymentDTO): string {
  return new Date(p.createdAt).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function GuestCell({ p }: { p: BookingPaymentDTO }) {
  return (
    <div className="min-w-0">
      <p className="cp-pay-name">{p.guestName}</p>
      <p className="cp-pay-sub">{p.guestEmail}</p>
    </div>
  );
}

function GrossCell({ p }: { p: BookingPaymentDTO }) {
  return (
    <>
      <span className="cp-pay-amount">{formatBookingPaymentAmount(p.amount, p.currency)}</span>
      <span className="cp-pay-sub">
        Komisyon: {formatBookingPaymentAmount(p.commission, p.currency)}
      </span>
    </>
  );
}

function NetCell({ p }: { p: BookingPaymentDTO }) {
  return <span className="cp-pay-amount">{formatBookingPaymentAmount(p.netAmount, p.currency)}</span>;
}

function StatusCell({ p }: { p: BookingPaymentDTO }) {
  return <StatusTag tone={STATUS_TONE[p.status]}>{BOOKING_PAYMENT_STATUS_LABELS[p.status]}</StatusTag>;
}

function PaymentsContent() {
  const [payments, setPayments] = useState<BookingPaymentDTO[]>([]);
  const [stats, setStats] = useState<BookingPaymentStats | null>(null);
  const [filter, setFilter] = useState<"" | BookingPaymentStatus>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void api
      .listPayments(filter ? { status: filter } : {})
      .then((data) => {
        if (!active) return;
        setPayments(data.payments);
        setStats(data.stats);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Ödemeler yüklenemedi");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  const cards = stats
    ? [
        {
          label: "Bu Ay Kazanç",
          value: formatBookingPaymentAmount(stats.monthlyEarnings, "TRY"),
        },
        {
          label: "Ödeme Bekleyen",
          value: formatBookingPaymentAmount(stats.pendingPayout, "TRY"),
        },
        {
          label: "Toplam Brüt",
          value: formatBookingPaymentAmount(stats.totalRevenue, "TRY"),
        },
        {
          label: "Platform Komisyonu",
          value: formatBookingPaymentAmount(stats.totalCommission, "TRY"),
        },
      ]
    : [];

  return (
    <>
      {/* Özet: kutusuz, ince ayraçlar arasında */}
      {cards.length > 0 ? (
        <ul className="cp-pay-summary">
          {cards.map((card) => (
            <li key={card.label}>
              <span className="cp-pay-summary-label">{card.label}</span>
              <span className="cp-pay-summary-value">{card.value}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="cp-chips cp-pay-filters">
        {FILTERS.map((f) => (
          <button
            key={f.value || "all"}
            type="button"
            onClick={() => setFilter(f.value)}
            aria-pressed={filter === f.value}
            className="cp-chip"
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonRows count={3} />
      ) : error ? (
        <Alert variant="danger">{error}</Alert>
      ) : payments.length === 0 ? (
        <EmptyState
          title="Henüz ödeme yok"
          text="Rezervasyon onayladığınızda beklenen kazançlarınız burada listelenir."
        />
      ) : (
        <DataTable
          rows={payments}
          rowKey={(p) => p.id}
          columns={[
            { key: "guest", header: "Misafir", cell: (p) => <GuestCell p={p} /> },
            { key: "boat", header: "Tekne", cell: (p) => p.boatName },
            { key: "date", header: "Tarih", cell: (p) => paymentDate(p) },
            { key: "gross", header: "Brüt", cell: (p) => <GrossCell p={p} />, numeric: true },
            { key: "net", header: "Net (Size)", cell: (p) => <NetCell p={p} />, numeric: true },
            { key: "status", header: "Durum", cell: (p) => <StatusCell p={p} /> },
          ]}
          card={(p) => (
            <>
              <div className="cp-pay-card-head">
                <GuestCell p={p} />
                <StatusCell p={p} />
              </div>
              <dl className="cp-pay-facts">
                <div>
                  <dt>Tekne</dt>
                  <dd>{p.boatName}</dd>
                </div>
                <div>
                  <dt>Tarih</dt>
                  <dd>{paymentDate(p)}</dd>
                </div>
                <div>
                  <dt>Brüt</dt>
                  <dd>
                    <GrossCell p={p} />
                  </dd>
                </div>
                <div>
                  <dt>Net (Size)</dt>
                  <dd>
                    <NetCell p={p} />
                  </dd>
                </div>
              </dl>
            </>
          )}
        />
      )}

      <Alert variant="info" className="cp-pay-note">
        <p>
          Ödemeler rezervasyon onaylandıktan sonra platform üzerinden tahsil edilir. Net kazancınız
          rezervasyon tamamlandıktan sonra 3-5 iş günü içinde hesabınıza aktarılır.
        </p>
      </Alert>
    </>
  );
}

export default function PaymentsPage() {
  return (
    <AppShell active="payments">
      <PageHeader title="Ödemeler" lead="Kazançlarınız ve ödeme durumlarınız" />
      <PaymentsContent />
    </AppShell>
  );
}

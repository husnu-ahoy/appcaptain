"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BOOKING_STATUS_LABELS,
  BookingStatus,
  RENTAL_TYPE_LABELS,
  formatBookingPrice,
  type BookingDTO,
} from "@ahoy/shared";
import { AppShell } from "../../components/layout/AppShell";
import { useAuth } from "../../components/auth-provider";
import { Alert, Button, EmptyState, Icon, List, PageHeader, SkeletonRows, StatusTag, type Tone } from "../../components/ds";
import { Field, Input, Modal, Textarea } from "../../components/ui";
import { api, ApiError } from "../../lib/api";

type StatusFilter = BookingStatus | "ALL";

const STATUS_FILTERS: StatusFilter[] = [
  "ALL",
  BookingStatus.PENDING,
  BookingStatus.APPROVED,
  BookingStatus.REJECTED,
  BookingStatus.CANCELLED,
  BookingStatus.COMPLETED,
];

// Küçük, pastel durum etiketi tonları (components/ds StatusTag).
const STATUS_TONE: Record<BookingStatus, Tone> = {
  [BookingStatus.PENDING]: "warning",
  [BookingStatus.APPROVED]: "success",
  [BookingStatus.REJECTED]: "danger",
  [BookingStatus.CANCELLED]: "neutral",
  [BookingStatus.COMPLETED]: "neutral",
};

function formatDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function BookingCard({
  booking,
  onApprove,
  onReject,
  busy,
}: {
  booking: BookingDTO;
  onApprove: (b: BookingDTO) => void;
  onReject: (b: BookingDTO) => void;
  busy: boolean;
}) {
  // Kutusuz satır: solda misafir ve rezervasyon bilgileri, sağda tutar ve (bekleyen taleplerde) işlemler.
  return (
    <li className="cp-bk-item">
      <div className="cp-bk-main">
        <h3 className="cp-row-title">
          <span className="cp-truncate">{booking.guestName}</span>
          <StatusTag tone={STATUS_TONE[booking.status]}>{BOOKING_STATUS_LABELS[booking.status]}</StatusTag>
        </h3>

        {booking.boat?.name ? <p className="cp-bk-boat">{booking.boat.name}</p> : null}

        <p className="cp-bk-facts">
          <span>
            <Icon name="calendar-days" />
            {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
          </span>
          <span>
            <Icon name="users" />
            {booking.guestCount} kişi · {RENTAL_TYPE_LABELS[booking.rentalType]}
          </span>
        </p>

        <p className="cp-row-meta cp-bk-contact">
          <span>
            <Icon name="mail" />
            {booking.guestEmail}
          </span>
          {booking.guestPhone ? (
            <span>
              <Icon name="phone" />
              {booking.guestPhone}
            </span>
          ) : null}
        </p>

        {booking.message ? <p className="cp-bk-quote">“{booking.message}”</p> : null}

        {booking.status === BookingStatus.REJECTED && booking.rejectionNote ? (
          <p className="cp-bk-reason">Red nedeni: {booking.rejectionNote}</p>
        ) : null}
      </div>

      {booking.totalPrice != null || booking.status === BookingStatus.PENDING ? (
        <div className="cp-bk-side">
          {booking.totalPrice != null ? (
            <p className="cp-bk-price">
              Fiyat:{" "}
              <span className="cp-bk-price-value">
                {formatBookingPrice(booking.totalPrice, booking.currency)}
              </span>
            </p>
          ) : null}

          {booking.status === BookingStatus.PENDING ? (
            <div className="cp-bk-actions">
              <Button variant="secondary" icon="check" disabled={busy} onClick={() => onApprove(booking)}>
                Onayla
              </Button>
              <Button variant="danger" icon="x" disabled={busy} onClick={() => onReject(booking)}>
                Reddet
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function BookingsContent() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<BookingDTO | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingDTO | null>(null);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listCaptainBookings({ limit: 100 });
      setBookings(res.bookings);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Rezervasyonlar yüklenemedi");
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(
    () => (filter === "ALL" ? bookings : bookings.filter((b) => b.status === filter)),
    [bookings, filter]
  );
  const pendingCount = useMemo(
    () => bookings.filter((b) => b.status === BookingStatus.PENDING).length,
    [bookings]
  );

  async function handleApprove(id: string, totalPrice?: number | null) {
    setBusyId(id);
    try {
      const { booking } = await api.approveBooking(id, totalPrice ?? undefined);
      setBookings((list) => list.map((b) => (b.id === id ? booking : b)));
      setApproveTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Onaylanamadı");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id: string, note?: string | null) {
    setBusyId(id);
    try {
      const { booking } = await api.rejectBooking(id, note ?? undefined);
      setBookings((list) => list.map((b) => (b.id === id ? booking : b)));
      setRejectTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Reddedilemedi");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Rezervasyonlar"
        lead={
          <>
            Teknelerine gelen rezervasyon taleplerini onayla veya reddet.
            {pendingCount > 0 ? (
              <span className="cp-bk-pending">
                {" "}
                {pendingCount} bekleyen talep.
              </span>
            ) : null}
          </>
        }
      />

      <div className="cp-chips cp-bk-filters">
        {STATUS_FILTERS.map((s) => {
          const activeChip = filter === s;
          const label = s === "ALL" ? "Tümü" : BOOKING_STATUS_LABELS[s];
          return (
            <button
              key={s}
              type="button"
              aria-pressed={activeChip}
              onClick={() => setFilter(s)}
              className="cp-chip"
            >
              {label}
            </button>
          );
        })}
      </div>

      {error ? <Alert className="mb-6">{error}</Alert> : null}

      {loading ? (
        <SkeletonRows count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Henüz rezervasyon talebi yok"
          text="İlanların yayına alındığında gelen talepler burada görünecek."
        />
      ) : (
        <List>
          {filtered.map((b) => (
            <BookingCard
              key={b.id}
              booking={b}
              busy={busyId === b.id}
              onApprove={setApproveTarget}
              onReject={setRejectTarget}
            />
          ))}
        </List>
      )}

      {approveTarget ? (
        <ApproveModal
          booking={approveTarget}
          busy={busyId === approveTarget.id}
          onClose={() => setApproveTarget(null)}
          onConfirm={(price) => handleApprove(approveTarget.id, price)}
        />
      ) : null}

      {rejectTarget ? (
        <RejectModal
          booking={rejectTarget}
          busy={busyId === rejectTarget.id}
          onClose={() => setRejectTarget(null)}
          onConfirm={(note) => handleReject(rejectTarget.id, note)}
        />
      ) : null}
    </>
  );
}

function ApproveModal({
  booking,
  busy,
  onClose,
  onConfirm,
}: {
  booking: BookingDTO;
  busy: boolean;
  onClose: () => void;
  onConfirm: (totalPrice: number | null) => void;
}) {
  const [price, setPrice] = useState("");
  return (
    <Modal
      open
      onClose={onClose}
      title="Rezervasyonu onayla"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Vazgeç
          </Button>
          <Button
            onClick={() => onConfirm(price ? Number(price) : null)}
            disabled={busy}
            loading={busy}
            icon="check"
          >
            Onayla
          </Button>
        </>
      }
    >
      <p className="cp-bk-modal-text">
        <span className="cp-bk-modal-name">{booking.guestName}</span> için{" "}
        {formatDate(booking.startDate)} – {formatDate(booking.endDate)} tarihli talebi
        onaylıyorsun. İstersen toplam fiyatı belirtebilirsin.
      </p>
      <Field label="Toplam fiyat (₺) — opsiyonel">
        <Input
          type="number"
          min={0}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Örn. 1500"
        />
      </Field>
    </Modal>
  );
}

function RejectModal({
  booking,
  busy,
  onClose,
  onConfirm,
}: {
  booking: BookingDTO;
  busy: boolean;
  onClose: () => void;
  onConfirm: (note: string | null) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <Modal
      open
      onClose={onClose}
      title="Rezervasyonu reddet"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Vazgeç
          </Button>
          <Button
            variant="danger"
            onClick={() => onConfirm(note.trim() || null)}
            disabled={busy}
            loading={busy}
            icon="x"
          >
            Reddet
          </Button>
        </>
      }
    >
      <p className="cp-bk-modal-text">
        <span className="cp-bk-modal-name">{booking.guestName}</span> adlı misafirin
        talebini reddediyorsun. İstersen bir açıklama ekleyebilirsin.
      </p>
      <Field label="Red nedeni — opsiyonel">
        <Textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Örn. Bu tarihler dolu."
        />
      </Field>
    </Modal>
  );
}

export default function BookingsPage() {
  return (
    <AppShell active="bookings">
      <BookingsContent />
    </AppShell>
  );
}

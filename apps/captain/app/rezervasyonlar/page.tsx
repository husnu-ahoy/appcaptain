"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BOOKING_STATUS_LABELS,
  BookingStatus,
  RENTAL_TYPE_LABELS,
  REVIEW_WINDOW_DAYS,
  formatBookingPrice,
  type CaptainBookingDTO,
  type BookingReviewDTO,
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
  BookingStatus.OFFERED,
  BookingStatus.APPROVED,
  BookingStatus.COMPLETED,
  BookingStatus.REJECTED,
  BookingStatus.CANCELLED,
  BookingStatus.EXPIRED,
];

// Küçük, pastel durum etiketi tonları (components/ds StatusTag).
const STATUS_TONE: Record<BookingStatus, Tone> = {
  [BookingStatus.PENDING]: "warning",
  [BookingStatus.OFFERED]: "info",
  [BookingStatus.APPROVED]: "success",
  [BookingStatus.REJECTED]: "danger",
  [BookingStatus.CANCELLED]: "neutral",
  [BookingStatus.COMPLETED]: "neutral",
  [BookingStatus.EXPIRED]: "neutral",
};

/** Rezervasyon günleri gece yarısı UTC olarak saklanır. */
function formatDay(value: string): string {
  return new Date(value).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** "16 Ocak 2027" ya da "16 Ocak 2027 – 18 Ocak 2027" */
function daysOf(b: CaptainBookingDTO): string {
  return b.startDate.slice(0, 10) === b.endDate.slice(0, 10) ? formatDay(b.startDate) : `${formatDay(b.startDate)} – ${formatDay(b.endDate)}`;
}

/** Saatlik turda "14.00–17.00"; gece yarısını geçiyorsa ertesi gün bittiği yazılır. */
function hoursOf(b: CaptainBookingDTO): string | null {
  if (!b.startTime || !b.endTime) return null;
  const dot = (t: string) => t.replace(":", ".");
  return `${dot(b.startTime)}–${dot(b.endTime)}${b.endTime <= b.startTime ? " (ertesi gün)" : ""}`;
}

const deadlineOf = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Durumun ardındaki ayrıntı: kimin yanıtı bekleniyor, neden kapandı. */
function statusNote(b: CaptainBookingDTO): string | null {
  switch (b.status) {
    case BookingStatus.PENDING:
      return b.respondBy ? `En geç ${deadlineOf(b.respondBy)} tarihine kadar yanıtla; yanıtlamazsan talep kapanır ve tarih yeniden açılır.` : null;
    case BookingStatus.OFFERED:
      return `Yazdığın fiyat misafire soruldu.${b.respondBy ? ` En geç ${deadlineOf(b.respondBy)} tarihine kadar yanıtlayacak.` : ""}`;
    case BookingStatus.EXPIRED:
      return b.closedBy === "GUEST" ? "Misafir yazdığın fiyatı zamanında yanıtlamadı." : "Talep zamanında yanıtlanmadı.";
    case BookingStatus.CANCELLED:
      return b.closedBy === "GUEST" ? "Misafir iptal etti." : b.closedBy === "ADMIN" ? "AhoyBoat ekibi iptal etti." : null;
    default:
      return null;
  }
}

function ReviewLine({ title, review }: { title: string; review: BookingReviewDTO }) {
  return (
    <p className="cp-bk-review">
      <b>{title}</b> <span className="cp-bk-stars" role="img" aria-label={`5 üzerinden ${review.rating}`}>{"★".repeat(review.rating)}</span>
      {review.comment ? <span className="cp-bk-review-text">{review.comment}</span> : null}
    </p>
  );
}

function BookingCard({
  booking,
  onApprove,
  onReject,
  onReview,
  busy,
}: {
  booking: CaptainBookingDTO;
  onApprove: (b: CaptainBookingDTO) => void;
  onReject: (b: CaptainBookingDTO) => void;
  onReview: (b: CaptainBookingDTO) => void;
  busy: boolean;
}) {
  const hours = hoursOf(booking);
  const note = statusNote(booking);
  const pending = booking.status === BookingStatus.PENDING;
  const waiting = pending || booking.status === BookingStatus.OFFERED;
  const price = booking.totalPrice ?? booking.estimatedPrice;
  const { mine, theirs, canReview } = booking.reviews ?? { mine: null, theirs: null, canReview: false };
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
            {daysOf(booking)}
          </span>
          {hours ? (
            <span>
              <Icon name="clock" />
              {hours}
            </span>
          ) : null}
          <span>
            <Icon name="users" />
            {booking.guestCount} kişi · {RENTAL_TYPE_LABELS[booking.rentalType]}
          </span>
        </p>

        {/* Misafirin telefonu ve e-postası yalnızca kesinleşen rezervasyonda gelir (API böyle verir). */}
        {booking.guestContactVisible ? (
          <p className="cp-row-meta cp-bk-contact">
            {booking.guestEmail ? (
              <span>
                <Icon name="mail" />
                {booking.guestEmail}
              </span>
            ) : null}
            {booking.guestPhone ? (
              <span>
                <Icon name="phone" />
                {booking.guestPhone}
              </span>
            ) : null}
          </p>
        ) : waiting ? (
          <p className="cp-row-meta cp-bk-contact">
            <span>
              <Icon name="lock" />
              Telefon ve e-posta, rezervasyon onaylanınca görünür.
            </span>
          </p>
        ) : null}

        {booking.message ? <p className="cp-bk-quote">“{booking.message}”</p> : null}

        {booking.status === BookingStatus.REJECTED && booking.rejectionNote ? (
          <p className="cp-bk-reason">Red nedeni: {booking.rejectionNote}</p>
        ) : null}
        {note ? <p className="cp-bk-note">{note}</p> : null}
        {mine ? <ReviewLine title="Senin değerlendirmen" review={mine} /> : null}
        {theirs ? <ReviewLine title="Misafirin değerlendirmesi" review={theirs} /> : null}
      </div>

      {price != null || pending || canReview ? (
        <div className="cp-bk-side">
          {price != null ? (
            <div>
              <p className="cp-bk-price">
                {booking.totalPrice != null ? "Fiyat:" : "Misafirin gördüğü fiyat:"}{" "}
                <span className="cp-bk-price-value">{formatBookingPrice(price, booking.currency)}</span>
              </p>
              {pending && (booking.estimateLines?.length ?? 0) > 1
                ? booking.estimateLines!.map((l, i) => (
                    <p key={i} className="cp-bk-line">
                      {l.label}: {formatBookingPrice(l.amount, booking.currency)}
                    </p>
                  ))
                : null}
            </div>
          ) : null}

          {canReview ? (
            <Button variant="secondary" disabled={busy} onClick={() => onReview(booking)}>
              Misafiri değerlendir
            </Button>
          ) : null}

          {pending ? (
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
  const [bookings, setBookings] = useState<CaptainBookingDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<CaptainBookingDTO | null>(null);
  const [rejectTarget, setRejectTarget] = useState<CaptainBookingDTO | null>(null);
  const [reviewTarget, setReviewTarget] = useState<CaptainBookingDTO | null>(null);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated]);

  /** `quiet`: ekrandaki hata iletisi kalır, liste yerinde yenilenir. */
  async function load(quiet = false) {
    if (!quiet) {
      setLoading(true);
      setError(null);
    }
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

  async function handleReview(id: string, rating: number, comment: string | null) {
    setBusyId(id);
    try {
      await api.reviewBooking(id, { rating, comment });
      await load(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Değerlendirme gönderilemedi");
    } finally {
      setReviewTarget(null);
      setBusyId(null);
    }
  }

  async function handleApprove(id: string, totalPrice: number) {
    setBusyId(id);
    try {
      const { booking } = await api.approveBooking(id, totalPrice);
      setBookings((list) => list.map((b) => (b.id === id ? booking : b)));
      setApproveTarget(null);
    } catch (err) {
      setApproveTarget(null);
      setError(err instanceof ApiError ? err.message : "Onaylanamadı");
      // Süresi dolmuş ya da misafir vazgeçmiş olabilir.
      if (err instanceof ApiError && err.status === 409) void load(true);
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
      setRejectTarget(null);
      setError(err instanceof ApiError ? err.message : "Reddedilemedi");
      if (err instanceof ApiError && err.status === 409) void load(true);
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
              onReview={setReviewTarget}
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

      {reviewTarget ? (
        <ReviewModal
          booking={reviewTarget}
          busy={busyId === reviewTarget.id}
          onClose={() => setReviewTarget(null)}
          onConfirm={(rating, comment) => handleReview(reviewTarget.id, rating, comment)}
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
  booking: CaptainBookingDTO;
  busy: boolean;
  onClose: () => void;
  onConfirm: (totalPrice: number) => void;
}) {
  const seen = booking.estimatedPrice;
  const [price, setPrice] = useState(seen != null ? String(seen) : "");
  const amount = Number(price);
  const same = seen != null && amount === seen;
  const hours = hoursOf(booking);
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
            onClick={() => onConfirm(amount)}
            disabled={busy || !(amount > 0)}
            loading={busy}
            icon="check"
          >
            {same || !(amount > 0) ? "Onayla" : "Fiyatı misafire gönder"}
          </Button>
        </>
      }
    >
      <p className="cp-bk-modal-text">
        <span className="cp-bk-modal-name">{booking.guestName}</span> için{" "}
        {daysOf(booking)}
        {hours ? `, ${hours}` : ""} talebini onaylıyorsun.
      </p>
      <Field
        label="Toplam fiyat (₺)"
        hint={
          same
            ? "Misafirin gördüğü fiyat. Onayladığında rezervasyon hemen kesinleşir."
            : `${seen != null ? `Misafir ${formatBookingPrice(seen, booking.currency)} gördü. ` : ""}Yazdığın fiyat misafire sorulur; kabul ederse rezervasyon kesinleşir.`
        }
      >
        <Input
          type="number"
          min={0}
          step="any"
          required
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
  booking: CaptainBookingDTO;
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

function ReviewModal({
  booking,
  busy,
  onClose,
  onConfirm,
}: {
  booking: CaptainBookingDTO;
  busy: boolean;
  onClose: () => void;
  onConfirm: (rating: number, comment: string | null) => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  return (
    <Modal
      open
      onClose={onClose}
      title="Misafiri değerlendir"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Vazgeç
          </Button>
          <Button onClick={() => onConfirm(rating, comment.trim() || null)} disabled={busy || !rating} loading={busy}>
            Gönder
          </Button>
        </>
      }
    >
      <p className="cp-bk-modal-text">
        <span className="cp-bk-modal-name">{booking.guestName}</span> ile {formatDay(booking.startDate)} turun nasıldı? Misafir
        yazdıklarını ancak kendi değerlendirmesini yaptıktan ya da {REVIEW_WINDOW_DAYS} günlük süre bittikten sonra görür.
      </p>
      <div role="radiogroup" aria-label="Puan" className="cp-bk-rate">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`5 üzerinden ${n}`}
            onClick={() => setRating(n)}
            className={n <= rating ? "is-on" : undefined}
          >
            ★
          </button>
        ))}
      </div>
      <Field label="Yorumun (isteğe bağlı)">
        <Textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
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

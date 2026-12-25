"use client";

import { useState } from "react";
import { Button } from "@ahoy/ui/panel";
import { api, ApiError } from "../lib/api";
import { useAdminCan } from "../lib/admin-role";
import { moneyTr } from "../lib/labels";
import { askReason, confirmDialog, notify } from "./dialogs";

type Size = "sm" | "md";
type PaymentState = { status: string; amount: number; currency: string };

const COLLECTED = ["PAID", "PAYOUT_SENT"];

/** Para alınmışsa rezervasyon doğrudan iptal edilmez; iade kaydı girilince kendiliğinden iptal olur. */
export function canCancelBooking(booking: { status: string; bookingPayment: { status: string } | null }) {
  return ["PENDING", "OFFERED", "APPROVED"].includes(booking.status) && !COLLECTED.includes(booking.bookingPayment?.status ?? "");
}

export function CancelBookingButton({
  booking,
  onChanged,
  size = "md",
}: {
  booking: { id: string; status: string; bookingPayment: { status: string } | null };
  onChanged: () => void;
  size?: Size;
}) {
  const can = useAdminCan();
  const [busy, setBusy] = useState(false);
  if (!can("bookings.cancel") || !canCancelBooking(booking)) return null;

  async function cancel() {
    const note = await askReason({
      title: "Rezervasyonu iptal et",
      text: "Misafire ve kaptana iptal e-postası gider. İptal geri alınamaz.",
      label: "Not (isteğe bağlı)",
      confirmLabel: "İptal et",
      min: 0,
    });
    if (note === null) return;
    setBusy(true);
    try {
      await api.cancelReservation(booking.id, note || undefined);
      notify("Rezervasyon iptal edildi.", "success");
      onChanged();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Rezervasyon iptal edilemedi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button size={size} variant="danger" loading={busy} onClick={() => void cancel()}>
      İptal et
    </Button>
  );
}

/** Misafirin yorumu tekne sayfasında yayınlanır; uygunsuzsa buradan kaldırılır. */
export function GuestReviewVisibility({ bookingId, hidden, onChanged }: { bookingId: string; hidden: boolean; onChanged: () => void }) {
  const can = useAdminCan();
  const [busy, setBusy] = useState(false);
  if (!can("reviews.moderate")) return hidden ? <span className="mt-1 block text-gray-500">Sitede gizli</span> : null;

  async function toggle() {
    if (!hidden && !(await confirmDialog({ title: "Yorumu sitede gizle", text: "Puanı ve yorumu tekne sayfasından kalkar, ortalamaya girmez. İstediğinde geri açabilirsin.", confirmLabel: "Gizle" }))) return;
    setBusy(true);
    try {
      await api.setGuestReviewVisibility(bookingId, !hidden);
      notify(hidden ? "Yorum yeniden yayında." : "Yorum sitede gizlendi.", "success");
      onChanged();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Yorum güncellenemedi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="mt-2 flex items-center justify-end gap-3">
      {hidden ? <span className="text-gray-500">Sitede gizli</span> : null}
      <Button size="sm" variant="secondary" loading={busy} onClick={() => void toggle()}>
        {hidden ? "Yayına al" : "Sitede gizle"}
      </Button>
    </span>
  );
}

/** Ödeme kaydının adımları. Panel para göndermez; elle yapılan tahsilat, aktarım ve iadeyi kaydeder. */
export function PaymentActions({
  payment,
  booking,
  captain,
  onChanged,
  size = "md",
}: {
  payment: PaymentState & { id: string; netAmount: number };
  /** Durumu biliniyorsa, geçersiz rezervasyonda tahsilat ve aktarım düğmeleri gizlenir. */
  booking?: { status: string };
  captain: string | null;
  onChanged: () => void;
  size?: Size;
}) {
  const can = useAdminCan();
  const [busy, setBusy] = useState<string | null>(null);
  if (!can("finance.manage")) return null;
  const live = !booking || ["APPROVED", "COMPLETED"].includes(booking.status);
  const total = moneyTr(payment.amount, payment.currency);
  const net = moneyTr(payment.netAmount, payment.currency);

  async function run(key: string, action: () => Promise<unknown>, done: string) {
    setBusy(key);
    try {
      await action();
      notify(done, "success");
      onChanged();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
    } finally {
      setBusy(null);
    }
  }

  async function collected() {
    const ok = await confirmDialog({
      title: "Tahsil edildi olarak işaretle",
      text: `Misafirden ${total} alındığını kaydediyorsun.`,
      confirmLabel: "Tahsil edildi",
    });
    if (ok) await run("paid", () => api.markPaymentPaid(payment.id), "Ödeme tahsil edildi olarak kaydedildi.");
  }
  async function payout() {
    const note = await askReason({
      title: "Kaptana aktarıldı olarak işaretle",
      text: `${captain ?? "Kaptan"} hesabına ${net} gönderdiğini kaydediyorsun. Panel para göndermez; önce havaleyi yap.`,
      label: "Not (isteğe bağlı)",
      confirmLabel: "Aktarıldı",
      min: 0,
    });
    if (note !== null)
      await run("payout", () => api.approvePayoutPayment(payment.id, { action: "approve", note: note || undefined }), "Aktarım kaydedildi.");
  }
  async function delay() {
    const note = await askReason({
      title: "Aktarımı ertele",
      text: "Ödeme tahsil edildi olarak kalır, notun kayda eklenir.",
      label: "Erteleme sebebi",
      confirmLabel: "Ertele",
    });
    if (note) await run("delay", () => api.approvePayoutPayment(payment.id, { action: "delay", note }), "Aktarım ertelendi.");
  }
  async function refund() {
    const note = await askReason({
      title: "İade edildi olarak işaretle",
      text: `Rezervasyon iptal olur, misafire ve kaptana e-posta gider. ${total} tutarını misafire ayrıca kendin göndermelisin.`,
      label: "Not (isteğe bağlı)",
      confirmLabel: "İade edildi",
      min: 0,
    });
    if (note !== null) await run("refund", () => api.refundPayment(payment.id, note || undefined), "İade kaydedildi.");
  }

  const common = { size, disabled: busy !== null } as const;
  return (
    <>
      {payment.status === "PENDING" && live ? (
        <Button {...common} loading={busy === "paid"} onClick={() => void collected()}>
          Tahsil edildi
        </Button>
      ) : null}
      {payment.status === "PAID" && live ? (
        <>
          <Button {...common} loading={busy === "payout"} onClick={() => void payout()}>
            Kaptana aktarıldı
          </Button>
          <Button {...common} variant="secondary" loading={busy === "delay"} onClick={() => void delay()}>
            Ertele
          </Button>
        </>
      ) : null}
      {COLLECTED.includes(payment.status) ? (
        <Button {...common} variant="danger" loading={busy === "refund"} onClick={() => void refund()}>
          İade et
        </Button>
      ) : null}
    </>
  );
}

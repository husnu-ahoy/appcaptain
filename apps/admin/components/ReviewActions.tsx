"use client";

import { useState } from "react";
import { Button, Icon } from "@ahoy/ui/panel";
import { api, ApiError } from "../lib/api";
import { useAdminCan } from "../lib/admin-role";
import { askReason, confirmDialog, notify } from "./dialogs";

export interface ReviewRow {
  id: string;
  isHidden: boolean;
  reportCount: number;
  customer: { name: string };
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Icon name="star" className="cp-icon--sm" />
      {rating} / 5
    </span>
  );
}

export function ReviewActions({
  review,
  onChanged,
  onDeleted = onChanged,
  size = "md",
}: {
  review: ReviewRow;
  onChanged: () => void;
  onDeleted?: () => void;
  size?: "sm" | "md";
}) {
  const can = useAdminCan();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, done: string, after = onChanged) {
    setBusy(true);
    try {
      await action();
      notify(done, "success");
      after();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
    } finally {
      setBusy(false);
    }
  }
  async function warn() {
    const message = await askReason({
      title: "Misafiri uyar",
      text: `${review.customer.name} bu mesajı e-postayla alır.`,
      label: "Mesaj",
      confirmLabel: "Gönder",
    });
    if (!message) return;
    setBusy(true);
    try {
      const { emailSent } = await api.warnReviewer(review.id, message);
      notify(emailSent ? "Uyarı e-postası gitti." : "Uyarı e-postası gönderilemedi.", emailSent ? "success" : "danger");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Uyarı gönderilemedi.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    const ok = await confirmDialog({ title: "Yorumu sil", text: "Yorum kalıcı olarak silinir.", confirmLabel: "Sil", danger: true });
    if (ok) await run(() => api.deleteReview(review.id), "Yorum silindi.", onDeleted);
  }

  const common = { size, disabled: busy, variant: "secondary" } as const;
  return (
    <>
      <Button
        {...common}
        onClick={() =>
          void run(() => api.setReviewVisibility(review.id, !review.isHidden), review.isHidden ? "Yorum yeniden görünüyor." : "Yorum gizlendi.")
        }
      >
        {review.isHidden ? "Göster" : "Gizle"}
      </Button>
      {review.reportCount > 0 ? (
        <Button {...common} onClick={() => void run(() => api.clearReviewReport(review.id), "Şikayet kapatıldı.")}>
          Şikayeti kapat
        </Button>
      ) : null}
      <Button {...common} onClick={() => void warn()}>
        Uyar
      </Button>
      {can("reviews.delete") ? (
        <Button {...common} variant="danger" onClick={() => void remove()}>
          Sil
        </Button>
      ) : null}
    </>
  );
}

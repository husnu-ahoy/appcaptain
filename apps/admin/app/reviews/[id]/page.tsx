"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Icon, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError } from "../../../lib/api";
import { useAdminCan } from "../../../lib/admin-role";
import { bookingDay, dateTr } from "../../../lib/labels";
import { useLoad } from "../../../lib/use-list";
import { confirmDialog, notify } from "../../../components/dialogs";
import { Fact, FactBox } from "../../../components/Facts";
import { ReviewActions, Stars } from "../../../components/ReviewActions";

export default function ReviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useAdminCan();
  const { data, error, reload } = useLoad(id, () => api.getReview(id));
  const [busy, setBusy] = useState(false);
  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <SkeletonRows count={4} />;
  const r = data.review;

  async function response(approve: boolean) {
    if (!approve) {
      const ok = await confirmDialog({ title: "Kaptan yanıtını kaldır", text: "Yanıt silinir.", confirmLabel: "Kaldır", danger: true });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await (approve ? api.approveOwnerResponse(id) : api.removeOwnerResponse(id));
      notify(approve ? "Yanıt onaylandı." : "Yanıt kaldırıldı.", "success");
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/reviews" className="cp-link mb-3">
        <Icon name="arrow-left" className="cp-icon--sm" />
        Yorumlar
      </Link>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone={r.isHidden ? "neutral" : "success"}>{r.isHidden ? "Gizli" : "Görünüyor"}</StatusTag>
            {r.reportCount > 0 ? <StatusTag tone="danger">{r.reportCount} şikayet</StatusTag> : null}
            {dateTr(r.createdAt)}
          </span>
        }
        title={`${r.customer.name} yorumu`}
        actions={<ReviewActions review={r} onChanged={reload} onDeleted={() => router.push("/reviews")} />}
      />
      <div className="cp-split">
        <div className="space-y-4">
          <section className="cp-card">
            <Stars rating={r.rating} />
            <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{r.comment ?? "Yalnızca puan vermiş."}</p>
          </section>
          <section className="cp-card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="cp-admin-h">Kaptanın yanıtı</h2>
              {r.ownerResponse ? (
                <StatusTag tone={r.ownerResponseApproved ? "success" : "warning"}>{r.ownerResponseApproved ? "Onaylı" : "Onay bekliyor"}</StatusTag>
              ) : null}
            </div>
            <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{r.ownerResponse ?? "Kaptan henüz yanıt vermemiş."}</p>
            {r.ownerResponse ? (
              <div className="mt-4 flex gap-2">
                {!r.ownerResponseApproved ? (
                  <Button size="sm" disabled={busy} onClick={() => void response(true)}>
                    Onayla
                  </Button>
                ) : null}
                <Button size="sm" variant="danger" disabled={busy} onClick={() => void response(false)}>
                  Kaldır
                </Button>
              </div>
            ) : null}
          </section>
        </div>
        <FactBox title="Bilgiler">
          <Fact label="Misafir">{r.customer.email}</Fact>
          <Fact label="Tekne">
            <Link href={`/boats/${r.boat.id}`} className="cp-link">
              {r.boat.title ?? "İsimsiz ilan"}
            </Link>
          </Fact>
          <Fact label="Kaptan">
            {can("users.read") ? (
              <Link href={`/users/${r.boat.owner.id}`} className="cp-link">
                {r.boat.owner.fullName ?? "Kaptan sayfası"}
              </Link>
            ) : (
              (r.boat.owner.fullName ?? "—")
            )}
          </Fact>
          {r.reservation ? (
            <Fact label="Rezervasyon">
              {bookingDay(r.reservation.startDate)}, {r.reservation.guests} kişi
            </Fact>
          ) : null}
        </FactBox>
      </div>
    </>
  );
}

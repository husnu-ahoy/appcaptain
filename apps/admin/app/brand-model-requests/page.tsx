"use client";

import { useState } from "react";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows } from "@ahoy/ui/panel";
import { api, ApiError, BoatBrandCategory, BOAT_BRAND_CATEGORY_LABELS } from "../../lib/api";
import { dateTr } from "../../lib/labels";
import { useLoad } from "../../lib/use-list";
import { confirmDialog, notify } from "../../components/dialogs";

export default function BrandModelRequestsPage() {
  const { data, error, reload } = useLoad("requests", () => api.listRequests("PENDING"));
  const [busy, setBusy] = useState<string | null>(null);
  const [categories, setCategories] = useState<Record<string, BoatBrandCategory>>({});

  async function run(id: string, action: () => Promise<unknown>, done: string) {
    setBusy(id);
    try {
      await action();
      notify(done, "success");
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
    } finally {
      setBusy(null);
    }
  }
  async function reject(id: string, name: string) {
    const ok = await confirmDialog({ title: "Talebi reddet", text: name, confirmLabel: "Reddet", danger: true });
    if (ok) await run(id, () => api.rejectRequest(id), "Talep reddedildi.");
  }

  return (
    <>
      <PageHeader title="Marka talepleri" lead="Kaptanların listede bulamadığı marka ve modeller." />
      {error ? <Alert>{error}</Alert> : null}
      {!data && !error ? <SkeletonRows count={4} /> : null}
      {data?.items.length === 0 ? <EmptyState title="Bekleyen talep yok" /> : null}
      <ul className="cp-list">
        {(data?.items ?? []).map((item) => {
          const name = [item.requestedBrand, item.requestedModel].filter(Boolean).join(" ");
          // "Motoryat" was also what the API got when nobody touched the list; now it is always sent.
          const category = categories[item.id] ?? BoatBrandCategory.MOTORYACHT;
          return (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-semibold">{name}</p>
                <p className="cp-admin-stat-label [overflow-wrap:anywhere]">
                  {item.captainName ?? item.captainEmail ?? "Kaptan"}, {dateTr(String(item.createdAt))}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`${name} kategorisi`}
                  value={category}
                  onChange={(e) => setCategories((c) => ({ ...c, [item.id]: e.target.value as BoatBrandCategory }))}
                  className="cp-input w-auto"
                >
                  {Object.values(BoatBrandCategory).map((cat) => (
                    <option key={cat} value={cat}>
                      {BOAT_BRAND_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                <Button disabled={busy !== null} onClick={() => void run(item.id, () => api.approveRequest(item.id, category), "Marka listeye eklendi.")}>
                  Onayla
                </Button>
                <Button variant="danger" disabled={busy !== null} onClick={() => void reject(item.id, name)}>
                  Reddet
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

"use client";

import { useState } from "react";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError } from "../../lib/api";
import { useAdminCan } from "../../lib/admin-role";
import { dateTr, documentStatus } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { askReason, confirmDialog, notify } from "../../components/dialogs";
import { Pager } from "../../components/Pager";

const LIMIT = 20;
const TYPES: Record<string, string> = {
  PASSPORT: "Pasaport",
  NATIONAL_ID: "Kimlik kartı",
  DRIVING_LICENSE: "Sürücü belgesi",
  SELFIE: "Özçekim",
  PROOF_OF_ADDRESS: "İkametgah",
};
const status = (s: string) => documentStatus(s === "VERIFIED" ? "APPROVED" : s);
type Doc = Awaited<ReturnType<typeof api.listKycDocuments>>["items"][number];

export default function KycPage() {
  const { values: f, page, set, setPage } = useUrlFilters(["status"]);
  const manages = useAdminCan()("kyc.manage");
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page]), () =>
    api.listKycDocuments({ status: f.status || undefined, page, limit: LIMIT })
  );
  const [busy, setBusy] = useState<string | null>(null);

  async function decide(doc: Doc, next: "VERIFIED" | "REJECTED") {
    const name = doc.profile.fullName ?? doc.profile.email ?? "Kaptan";
    let notes: string | undefined;
    if (next === "REJECTED") {
      const reason = await askReason({ title: "Belgeyi reddet", text: name, label: "Reddetme sebebi", confirmLabel: "Reddet" });
      if (!reason) return;
      notes = reason;
    } else if (!(await confirmDialog({ title: "Belgeyi onayla", text: `${name}: ${TYPES[doc.type] ?? doc.type}`, confirmLabel: "Onayla" }))) return;
    setBusy(doc.id);
    try {
      await api.reviewKycDocument(doc.id, { status: next, notes });
      notify(next === "VERIFIED" ? "Belge onaylandı." : "Belge reddedildi.", "success");
      reload();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "İşlem yapılamadı.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Kimlik doğrulama" lead="Kaptanların kimlik belgeleri. Tekne belgeleri ilanın kendi sayfasında." />
      <div className="cp-admin-filters">
        <select aria-label="Durum" value={f.status} onChange={(e) => set({ status: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm durumlar</option>
          <option value="PENDING">Bekliyor{data?.pendingCount ? ` (${data.pendingCount})` : ""}</option>
          <option value="VERIFIED">Onaylı</option>
          <option value="REJECTED">Reddedildi</option>
        </select>
      </div>
      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={5} />
      ) : data && data.items.length === 0 ? (
        <EmptyState title="Kimlik belgesi yok" />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Kaptan</th>
                  <th className="px-4 py-3 text-left">Belge</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-left">Tarih</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((doc) => {
                  const st = status(doc.status);
                  return (
                    <tr key={doc.id}>
                      <td className="px-4 py-3">
                        <span className="block font-semibold">{doc.profile.fullName ?? "—"}</span>
                        <span className="cp-admin-stat-label">{doc.profile.email ?? ""}</span>
                      </td>
                      <td data-label="Belge" className="px-4 py-3">
                        {TYPES[doc.type] ?? doc.type}
                        {doc.notes ? <span className="cp-admin-stat-label block">{doc.notes}</span> : null}
                      </td>
                      <td data-label="Durum" className="px-4 py-3">
                        <StatusTag tone={st.tone}>{st.label}</StatusTag>
                      </td>
                      <td data-label="Tarih" className="whitespace-nowrap px-4 py-3">{dateTr(doc.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {doc.publicUrl ? (
                            <a href={doc.publicUrl} target="_blank" rel="noopener noreferrer" className="cp-btn cp-btn--secondary cp-btn--sm">
                              Aç
                            </a>
                          ) : null}
                          {manages && doc.status !== "VERIFIED" ? (
                            <Button size="sm" disabled={busy !== null} onClick={() => void decide(doc, "VERIFIED")}>
                              Onayla
                            </Button>
                          ) : null}
                          {manages && doc.status !== "REJECTED" ? (
                            <Button size="sm" variant="danger" disabled={busy !== null} onClick={() => void decide(doc, "REJECTED")}>
                              Reddet
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={LIMIT} total={data.total} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}

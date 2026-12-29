"use client";

import { useCallback, useState } from "react";
import { conversationReportLabel } from "@ahoy/shared";
import { Alert, Button, EmptyState, Modal, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError, type ConversationReportRow } from "../../../lib/api";
import { dateTimeTr } from "../../../lib/labels";
import { useLoad, useUrlFilters } from "../../../lib/use-list";
import { Pager } from "../../../components/Pager";

const LIMIT = 25;

const captainOf = (r: ConversationReportRow) => `${r.captain.fullName ?? "Kaptan"} (kaptan)`;
const guestOf = (r: ConversationReportRow) => `${r.guestName} (misafir)`;
/** Sistem kayıtlarında şikayet edilen taraf nedenin içinde yazar. */
const reporter = (r: ConversationReportRow) =>
  r.reportedBy === "SYSTEM" ? "AhoyBoat (otomatik)" : r.reportedBy === "CAPTAIN" ? captainOf(r) : guestOf(r);
const reported = (r: ConversationReportRow) =>
  r.reportedBy === "SYSTEM" ? (r.reason === "OFF_PLATFORM_CAPTAIN" ? captainOf(r) : guestOf(r)) : r.reportedBy === "CAPTAIN" ? guestOf(r) : captainOf(r);

/** Kaptan ya da misafirin şikayet ettiği, ya da platform dışına çıkma denemeleri yüzünden kendiliğinden açılan kayıtlar. */
export default function ConversationReportsPage() {
  const { values: f, page, set, setPage, clear, active } = useUrlFilters(["status"]);
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page]), () =>
    api.listConversationReports({ status: f.status || undefined, page, limit: LIMIT })
  );
  const [open, setOpen] = useState<ConversationReportRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);

  async function toggle(row: ConversationReportRow) {
    setSaving(true);
    setSaveError(null);
    try {
      await api.setConversationReportStatus(row.id, row.status === "NEW" ? "REVIEWED" : "NEW");
      setOpen(null);
      reload();
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Kaydedilemedi. Tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Sohbet şikayetleri" lead="Yeni şikayetler 24 saat içinde incelenmeli." />
      <div className="cp-admin-filters">
        <select aria-label="Durum" value={f.status} onChange={(e) => set({ status: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm durumlar</option>
          <option value="NEW">Yeni</option>
          <option value="REVIEWED">İncelendi</option>
        </select>
        {active ? (
          <Button variant="link" onClick={clear}>
            Temizle
          </Button>
        ) : null}
      </div>
      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={6} />
      ) : data && data.items.length === 0 ? (
        <EmptyState title={active ? "Bu durumda şikayet yok" : "Henüz şikayet yok"} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Neden</th>
                  <th className="px-4 py-3 text-left">Şikayet eden</th>
                  <th className="px-4 py-3 text-left">Şikayet edilen</th>
                  <th className="px-4 py-3 text-left">Tarih</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-left">
                    <span className="sr-only">İşlem</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Neden" className="px-4 py-3">
                      {conversationReportLabel(r.reason)}
                    </td>
                    <td data-label="Şikayet eden" className="px-4 py-3">
                      {reporter(r)}
                    </td>
                    <td data-label="Şikayet edilen" className="px-4 py-3">
                      {reported(r)}
                    </td>
                    <td data-label="Tarih" className="px-4 py-3">
                      {dateTimeTr(r.createdAt)}
                    </td>
                    <td data-label="Durum" className="px-4 py-3">
                      <StatusTag tone={r.status === "NEW" ? "warning" : "success"}>
                        {r.status === "NEW" ? "Yeni" : "İncelendi"}
                      </StatusTag>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="link"
                        onClick={() => {
                          setSaveError(null);
                          setOpen(r);
                        }}
                      >
                        Sohbeti gör
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={LIMIT} total={data.total} onPage={setPage} />
        </>
      ) : null}

      <Modal
        open={open !== null}
        onClose={close}
        title={open ? conversationReportLabel(open.reason) : undefined}
        footer={
          open ? (
            <Button variant="primary" loading={saving} onClick={() => void toggle(open)}>
              {open.status === "NEW" ? "İncelendi olarak işaretle" : "Yeniden aç"}
            </Button>
          ) : undefined
        }
      >
        {open ? (
          <div className="space-y-4">
            <p>
              Şikayet eden: {reporter(open)}
              <br />
              Şikayet edilen: {reported(open)}
              <br />
              Misafir e-postası: {open.guestEmail}
              <br />
              Kaptan e-postası: {open.captain.email ?? "yok"}
            </p>
            {open.messages.length === 0 ? <p>Sohbette mesaj yok.</p> : null}
            {open.messages.map((m, i) => (
              <div key={i}>
                <p className="cp-admin-stat-label">
                  {m.senderName}, {dateTimeTr(m.createdAt)}
                </p>
                <p className="whitespace-pre-line break-words">{m.content}</p>
              </div>
            ))}
            {saveError ? <Alert>{saveError}</Alert> : null}
          </div>
        ) : null}
      </Modal>
    </>
  );
}

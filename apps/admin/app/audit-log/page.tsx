"use client";

import { useState } from "react";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows } from "@ahoy/ui/panel";
import { DateRangeField } from "@ahoy/ui/panel/date-picker";
import { api } from "../../lib/api";
import { ACTION_OPTIONS, actionLabel } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { Pager } from "../../components/Pager";

const LIMIT = 50;

export default function AuditLogPage() {
  const { values: f, page, set, setPage, clear, active } = useUrlFilters(["action", "dateFrom", "dateTo"]);
  const { data, error, loading } = useLoad(JSON.stringify([f, page]), () => api.listAuditLog({ ...f, page, limit: LIMIT }));
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <PageHeader title="Denetim kaydı" lead="Ekibin panelde yaptığı işlemler." />
      <div className="cp-admin-filters">
        <select aria-label="İşlem" value={f.action} onChange={(e) => set({ action: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm işlemler</option>
          {ACTION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <DateRangeField from={f.dateFrom} to={f.dateTo} onChange={(dateFrom, dateTo) => set({ dateFrom, dateTo })} />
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
        <EmptyState title={active ? "Bu filtrede kayıt yok" : "Henüz kayıt yok"} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">İşlem</th>
                  <th className="px-4 py-3 text-left">Yönetici</th>
                  <th className="px-4 py-3 text-left">Tarih</th>
                  <th className="px-4 py-3 text-left">IP</th>
                  <th className="px-4 py-3 text-right">Ayrıntı</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 align-top">
                      {actionLabel(log.action)}
                      {log.targetId ? <span className="cp-admin-stat-label block">No {log.targetId.slice(-8)}</span> : null}
                      {open === log.id && log.metadata ? (
                        <pre className="mt-2 max-h-48 max-w-xl overflow-auto rounded-[8px] bg-gray-100 p-3 text-xs">{JSON.stringify(log.metadata, null, 2)}</pre>
                      ) : null}
                    </td>
                    <td data-label="Yönetici" className="px-4 py-3 align-top">{log.admin.fullName}</td>
                    <td data-label="Tarih" className="whitespace-nowrap px-4 py-3 align-top">
                      {new Date(log.createdAt).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" })}
                    </td>
                    <td data-label="IP" className="px-4 py-3 align-top">{log.ip ?? "—"}</td>
                    <td data-label="Ayrıntı" className="px-4 py-3 text-right align-top">
                      {log.metadata ? (
                        <Button variant="link" aria-expanded={open === log.id} onClick={() => setOpen(open === log.id ? null : log.id)}>
                          {open === log.id ? "Gizle" : "Göster"}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={LIMIT} total={data.total} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}

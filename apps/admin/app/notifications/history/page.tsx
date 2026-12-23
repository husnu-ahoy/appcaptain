"use client";

import { useState } from "react";
import { Alert, Button, EmptyState, Modal, PageHeader, SkeletonRows } from "@ahoy/ui/panel";
import { api, ApiError } from "../../../lib/api";
import { dateTr } from "../../../lib/labels";
import { useLoad, useUrlFilters } from "../../../lib/use-list";
import { notify } from "../../../components/dialogs";
import { Stats } from "../../../components/Facts";
import { Pager } from "../../../components/Pager";

const LIMIT = 20;
const TARGETS: Record<string, string> = { ALL: "Herkes", CAPTAIN: "Kaptanlar", OWNER: "Tekne sahipleri", GUEST: "Misafirler" };
type Campaign = Awaited<ReturnType<typeof api.getCampaign>>["campaign"];

export default function NotificationHistoryPage() {
  const { page, setPage } = useUrlFilters([]);
  const { data, error, loading } = useLoad(String(page), () => api.listCampaigns({ page, limit: LIMIT }));
  const [open, setOpen] = useState<Campaign | null>(null);

  async function show(id: string) {
    try {
      setOpen((await api.getCampaign(id)).campaign);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "Gönderim açılamadı.");
    }
  }

  return (
    <>
      <PageHeader title="Gönderim geçmişi" />
      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={5} />
      ) : data && data.items.length === 0 ? (
        <EmptyState title="Henüz toplu e-posta gönderilmemiş" />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Konu</th>
                  <th className="px-4 py-3 text-left">Kime</th>
                  <th className="px-4 py-3 text-right">Alıcı</th>
                  <th className="px-4 py-3 text-right">Açan</th>
                  <th className="px-4 py-3 text-left">Tarih</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <span className="block min-w-[12rem] font-semibold">{c.subject}</span>
                      <span className="cp-admin-stat-label">{c.admin.fullName}</span>
                    </td>
                    <td data-label="Kime" className="whitespace-nowrap px-4 py-3">{TARGETS[c.targetGroup] ?? c.targetGroup}</td>
                    <td data-label="Alıcı" className="px-4 py-3 text-right">{c.recipientCount}</td>
                    <td data-label="Açan" className="px-4 py-3 text-right">{c.openCount}</td>
                    <td data-label="Tarih" className="whitespace-nowrap px-4 py-3">{dateTr(c.sentAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => void show(c.id)}>
                        Aç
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
      <Modal open={open !== null} onClose={() => setOpen(null)} title={open?.subject}>
        {open ? (
          <>
            <Stats
              items={[
                { label: "Alıcı", value: open.recipientCount },
                { label: "Denenen", value: open.deliveries.length },
                { label: "Açan", value: open.openCount },
              ]}
            />
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{open.body}</p>
            <h3 className="cp-admin-h mt-8">Alıcılar</h3>
            <ul className="cp-list">
              {open.deliveries.map((d) => (
                <li key={d.id} className="flex justify-between gap-4 py-2">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{d.recipientName ?? d.recipientEmail}</span>
                  <span className="cp-admin-stat-label shrink-0">{d.openedAt ? `${dateTr(d.openedAt)} açtı` : "Açmadı"}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Modal>
    </>
  );
}

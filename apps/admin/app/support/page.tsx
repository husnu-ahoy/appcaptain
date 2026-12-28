"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, EmptyState, Field, Input, Modal, PageHeader, SkeletonRows, StatusTag, Textarea } from "@ahoy/ui/panel";
import { limitPhoneText } from "@ahoy/shared";
import { api, ApiError } from "../../lib/api";
import { dateTr, PRIORITY_LABELS, TICKET_STATUS, ticketStatus } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { notify } from "../../components/dialogs";
import { Pager } from "../../components/Pager";
import { SearchInput } from "../../components/SearchInput";

const LIMIT = 25;
const EMPTY = { subject: "", body: "", guestEmail: "", guestName: "", guestPhone: "", priority: "NORMAL" };

export default function SupportPage() {
  const router = useRouter();
  const { values: f, page, set, setPage, clear, active } = useUrlFilters(["search", "status", "priority", "assignedTo"]);
  const { data, error, loading } = useLoad(JSON.stringify([f, page]), () => api.listTickets({ ...f, page, limit: LIMIT }));
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = !!form && [form.subject, form.body, form.guestName].every((v) => v.trim()) && form.guestEmail.includes("@");

  async function create() {
    if (!form || !ready) return;
    setBusy(true);
    try {
      const { ticket } = await api.createTicketAdmin({ ...form, guestPhone: form.guestPhone || undefined });
      router.push(`/support/${ticket.id}`);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Talep açılamadı.");
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Destek talepleri" actions={<Button onClick={() => setForm(EMPTY)}>Yeni talep</Button>} />
      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="Konu, isim ya da e-posta ara" />
        <select aria-label="Durum" value={f.status} onChange={(e) => set({ status: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm durumlar</option>
          {Object.entries(TICKET_STATUS).map(([v, s]) => (
            <option key={v} value={v}>
              {s.label}
              {data?.counts[v] ? ` (${data.counts[v]})` : ""}
            </option>
          ))}
        </select>
        <select aria-label="Öncelik" value={f.priority} onChange={(e) => set({ priority: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm öncelikler</option>
          {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select aria-label="İlgilenen" value={f.assignedTo} onChange={(e) => set({ assignedTo: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm ilgilenenler</option>
          <option value="me">Bende olanlar</option>
          <option value="unassigned">Kimsede olmayanlar</option>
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
        <EmptyState title={active ? "Bu filtrede talep yok" : "Henüz destek talebi yok"} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Konu</th>
                  <th className="px-4 py-3 text-left">Kimden</th>
                  <th className="px-4 py-3 text-left">Öncelik</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-left">İlgilenen</th>
                  <th className="px-4 py-3 text-left">Tarih</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => {
                  const st = ticketStatus(t.status);
                  return (
                    <tr key={t.id}>
                      <td className="px-4 py-3">
                        <Link href={`/support/${t.id}`} className="block min-w-[13rem] max-w-md">
                          <span className="line-clamp-2 font-semibold">{t.subject}</span>
                          <span className="cp-admin-stat-label">{t._count.messages} mesaj</span>
                        </Link>
                      </td>
                      <td data-label="Kimden" className="px-4 py-3">
                        {t.guestName}
                        <span className="cp-admin-stat-label block [overflow-wrap:anywhere]">{t.guestEmail}</span>
                      </td>
                      <td data-label="Öncelik" className="px-4 py-3">{PRIORITY_LABELS[t.priority] ?? t.priority}</td>
                      <td data-label="Durum" className="px-4 py-3">
                        <StatusTag tone={st.tone}>{st.label}</StatusTag>
                      </td>
                      <td data-label="İlgilenen" className="px-4 py-3">{t.assignedTo?.fullName ?? "—"}</td>
                      <td data-label="Tarih" className="whitespace-nowrap px-4 py-3">{dateTr(t.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={LIMIT} total={data.total} onPage={setPage} />
        </>
      ) : null}
      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title="Yeni talep"
        footer={
          <Button loading={busy} disabled={!ready} onClick={() => void create()}>
            Talebi aç
          </Button>
        }
      >
        {form ? (
          <div className="space-y-4">
            <Field label="Ad soyad">
              <Input value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} />
            </Field>
            <Field label="E-posta">
              <Input type="email" value={form.guestEmail} onChange={(e) => setForm({ ...form, guestEmail: e.target.value })} />
            </Field>
            <Field label="Telefon (isteğe bağlı)">
              <Input type="tel" value={form.guestPhone} onChange={(e) => setForm({ ...form, guestPhone: limitPhoneText(e.target.value) })} />
            </Field>
            <Field label="Öncelik">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="cp-input">
                {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Konu">
              <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </Field>
            <Field label="Açıklama">
              <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </>
  );
}

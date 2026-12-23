"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Checkbox, Icon, PageHeader, SkeletonRows, StatusTag, Textarea } from "@ahoy/ui/panel";
import { api, ApiError } from "../../../lib/api";
import { useAdmin } from "../../../lib/admin-role";
import { dateTimeTr, dateTr, PRIORITY_LABELS, TICKET_STATUS, ticketStatus } from "../../../lib/labels";
import { useLoad } from "../../../lib/use-list";
import { confirmDialog, notify } from "../../../components/dialogs";
import { Fact, FactBox } from "../../../components/Facts";

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const me = useAdmin();
  const { data, error, reload } = useLoad(id, () => api.getTicket(id));
  const templates = useLoad("templates", () => api.listTemplates());
  const [reply, setReply] = useState("");
  const [byEmail, setByEmail] = useState(true);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <SkeletonRows count={5} />;
  const t = data.ticket;
  const st = ticketStatus(t.status);
  const closed = t.status === "CLOSED";

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    try {
      await action();
      reload();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "İşlem yapılamadı.");
    } finally {
      setBusy(null);
    }
  }
  const sendReply = () =>
    run("reply", async () => {
      const { emailSent } = await api.replyTicket(id, reply.trim(), byEmail);
      setReply("");
      if (!byEmail) notify("Yanıt kaydedildi, e-posta gönderilmedi.", "info");
      else notify(emailSent ? "Yanıt e-postayla gitti." : "Yanıt kaydedildi ama e-posta gönderilemedi.", emailSent ? "success" : "danger");
    });
  const addNote = () =>
    run("note", async () => {
      await api.addTicketNote(id, note.trim());
      setNote("");
    });
  async function dropNote(noteId: string) {
    if (await confirmDialog({ title: "Notu sil", confirmLabel: "Sil", danger: true })) await run("note", () => api.deleteTicketNote(id, noteId));
  }

  return (
    <>
      <Link href="/support" className="cp-link mb-3">
        <Icon name="arrow-left" className="cp-icon--sm" />
        Destek talepleri
      </Link>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone={st.tone}>{st.label}</StatusTag>
            {`No ${t.id.slice(-8)} · ${dateTr(t.createdAt)}`}
          </span>
        }
        title={t.subject}
      />
      <div className="cp-split">
        <div className="min-w-0 space-y-8">
          <ul className="space-y-3">
            {t.messages.map((m) => (
              <li key={m.id} className={`flex ${m.fromAdmin ? "justify-end" : ""}`}>
                <div className={`max-w-[85%] rounded-[16px] px-4 py-3 ${m.fromAdmin ? "bg-brand-50" : "border border-gray-200"}`}>
                  <p className="cp-admin-stat-label">
                    {m.fromAdmin ? (m.admin?.fullName ?? "Ekip") : t.guestName}, {dateTimeTr(m.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p>
                </div>
              </li>
            ))}
          </ul>
          {closed ? (
            <Alert variant="info">Talep kapalı. Yanıtlamak için durumunu değiştir.</Alert>
          ) : (
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="cp-admin-h">Yanıtla</h2>
                {templates.data && templates.data.templates.length > 0 ? (
                  <select
                    aria-label="Şablon"
                    value=""
                    onChange={(e) => setReply(templates.data?.templates.find((x) => x.id === e.target.value)?.body ?? reply)}
                    className="cp-input w-auto"
                  >
                    <option value="">Şablondan doldur</option>
                    {templates.data.templates.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
              <Textarea aria-label="Yanıt" rows={5} value={reply} onChange={(e) => setReply(e.target.value)} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <Checkbox checked={byEmail} onChange={(e) => setByEmail(e.target.checked)}>
                  E-postayla da gönder
                </Checkbox>
                <Button loading={busy === "reply"} disabled={!reply.trim() || busy !== null} onClick={() => void sendReply()}>
                  Yanıtla
                </Button>
              </div>
            </section>
          )}
        </div>
        <aside className="space-y-4">
          <FactBox title="Talep">
            <Fact label="Kimden">{t.guestName}</Fact>
            <Fact label="E-posta">{t.guestEmail}</Fact>
            {t.guestPhone ? <Fact label="Telefon">{t.guestPhone}</Fact> : null}
            <Fact label="İlgilenen">{t.assignedTo?.fullName ?? "Kimse"}</Fact>
            <div>
              {t.assignedTo?.id === me?.id ? (
                <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void run("assign", () => api.updateTicket(id, { assignedToId: null }))}>
                  Üzerimden bırak
                </Button>
              ) : (
                <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void run("assign", () => api.assignTicketToMe(id))}>
                  Üzerime al
                </Button>
              )}
            </div>
            <label className="block">
              <span className="cp-label">Durum</span>
              <select value={t.status} disabled={busy !== null} onChange={(e) => void run("status", () => api.updateTicket(id, { status: e.target.value }))} className="cp-input">
                {Object.entries(TICKET_STATUS).map(([v, s]) => (
                  <option key={v} value={v}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="cp-label">Öncelik</span>
              <select value={t.priority} disabled={busy !== null} onChange={(e) => void run("priority", () => api.updateTicket(id, { priority: e.target.value }))} className="cp-input">
                {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </FactBox>
          <section className="cp-card">
            <h2 className="cp-admin-h">Ekip notları</h2>
            <ul className="cp-list">
              {t.notes.map((n) => (
                <li key={n.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="cp-admin-stat-label">
                      {n.admin.fullName}, {dateTimeTr(n.createdAt)}
                    </p>
                    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{n.body}</p>
                  </div>
                  {n.admin.id === me?.id || me?.role === "SUPER_ADMIN" ? (
                    <button type="button" aria-label="Notu sil" className="cp-icon-btn !h-9 !w-9" onClick={() => void dropNote(n.id)}>
                      <Icon name="trash-2" className="cp-icon--sm" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
            <Textarea aria-label="Not" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Yalnızca ekip görür" />
            <Button size="sm" variant="secondary" className="mt-2" loading={busy === "note"} disabled={!note.trim() || busy !== null} onClick={() => void addNote()}>
              Not ekle
            </Button>
          </section>
        </aside>
      </div>
    </>
  );
}

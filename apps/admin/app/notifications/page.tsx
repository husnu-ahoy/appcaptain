"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Field, Input, PageHeader, Textarea } from "@ahoy/ui/panel";
import { api, ApiError } from "../../lib/api";
import { useAdminCan } from "../../lib/admin-role";
import { useLoad } from "../../lib/use-list";
import { confirmDialog } from "../../components/dialogs";

/** Misafirlerin kayıtlı pazarlama izni yok; toplu e-posta yalnızca kaptanlara gider. */
const GROUPS = [
  { value: "CAPTAIN", label: "Tüm kaptan hesapları" },
  { value: "OWNER", label: "Yalnızca tekne sahipleri" },
];

export default function NotificationsPage() {
  const canSend = useAdminCan()("notifications.send");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [group, setGroup] = useState("CAPTAIN");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const templates = useLoad("templates", () => api.listNotificationTemplates());
  const recipients = useLoad(group, () => api.getRecipientCount(group));
  const count = recipients.loading ? null : (recipients.data?.count ?? null);
  const ready = subject.trim() !== "" && message.trim() !== "" && !!count;

  async function send() {
    const ok = await confirmDialog({
      title: `${count} kişiye e-posta gönder`,
      text: `Konu: ${subject}. Gönderim geri alınamaz.`,
      confirmLabel: "Gönder",
    });
    if (!ok) return;
    setSending(true);
    setError(null);
    setSent(null);
    try {
      const r = await api.sendBroadcast({ subject: subject.trim(), message: message.trim(), targetGroup: group, channel: "EMAIL" });
      setSent(r.recipientCount);
      setSubject("");
      setMessage("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "E-posta gönderilemedi.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Toplu e-posta" />
      <div className="space-y-5">
        <Field label="Kime" hint={recipients.error ?? (count === null ? "Sayılıyor" : `${count} kişi`)}>
          <select value={group} onChange={(e) => setGroup(e.target.value)} className="cp-input">
            {GROUPS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </Field>
        {templates.data && templates.data.templates.length > 0 ? (
          <Field label="Şablon">
            <select
              value=""
              onChange={(e) => {
                const t = templates.data?.templates.find((x) => x.id === e.target.value);
                if (!t) return;
                setSubject(t.subject);
                setMessage(t.body);
              }}
              className="cp-input"
            >
              <option value="">Şablondan doldur</option>
              {templates.data.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label="Konu">
          <Input value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="Mesaj">
          <Textarea rows={10} value={message} maxLength={10000} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        {error ? <Alert>{error}</Alert> : null}
        {sent !== null ? (
          <Alert variant="success">
            {sent} kişiye gönderildi.{" "}
            <Link href="/notifications/history" className="cp-link">
              Geçmişte gör
            </Link>
          </Alert>
        ) : null}
        {canSend ? (
          <Button loading={sending} disabled={!ready} onClick={() => void send()}>
            Gönder
          </Button>
        ) : (
          <Alert variant="info">Toplu e-postayı yalnızca Süper Admin gönderebilir.</Alert>
        )}
      </div>
    </div>
  );
}

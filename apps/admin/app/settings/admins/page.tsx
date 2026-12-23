"use client";

import { useState } from "react";
import { Alert, Button, Field, Input, Modal, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError } from "../../../lib/api";
import { ADMIN_ROLE_LABELS, useAdmin } from "../../../lib/admin-role";
import { useLoad } from "../../../lib/use-list";
import { confirmDialog, notify } from "../../../components/dialogs";

const MIN_LENGTH = 12;
const ROLE_HINTS: Record<string, string> = {
  SUPER_ADMIN: "Tam yetki",
  ADMIN: "İlan, rezervasyon, finansı görme, kaptan adına tekne ekleme",
  MODERATOR: "İlan, deneyim ve yorum onayı",
  SUPPORT: "Destek talepleri ve rezervasyonları görme",
};
type Admin = Awaited<ReturnType<typeof api.listAdmins>>["items"][number];
const EMPTY = { email: "", fullName: "", password: "", role: "MODERATOR" };

export default function AdminsPage() {
  const me = useAdmin();
  const { data, error, reload } = useLoad("admins", () => api.listAdmins({ limit: 100 }));
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [passwordFor, setPasswordFor] = useState<Admin | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      notify(done, "success");
      reload();
      return true;
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "İşlem yapılamadı.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function changeRole(admin: Admin, role: string) {
    const ok = await confirmDialog({
      title: "Yetkiyi değiştir",
      text: `${admin.fullName}: ${ADMIN_ROLE_LABELS[role]}. ${ROLE_HINTS[role]}.`,
      confirmLabel: "Değiştir",
    });
    if (ok) await run(() => api.updateAdmin(admin.id, { role }), "Yetki değişti.");
  }
  async function toggle(admin: Admin) {
    if (!admin.isActive) {
      await run(() => api.updateAdmin(admin.id, { isActive: true }), "Yönetici yeniden etkin.");
      return;
    }
    const ok = await confirmDialog({
      title: "Yöneticiyi devre dışı bırak",
      text: `${admin.fullName} panele giremez.`,
      confirmLabel: "Devre dışı bırak",
      danger: true,
    });
    if (ok) await run(() => api.deactivateAdmin(admin.id), "Yönetici devre dışı.");
  }

  const formReady = !!form && form.fullName.trim() !== "" && form.email.includes("@") && form.password.length >= MIN_LENGTH;
  return (
    <>
      <PageHeader title="Yöneticiler" actions={<Button onClick={() => setForm(EMPTY)}>Yönetici ekle</Button>} />
      {error ? <Alert>{error}</Alert> : null}
      {!data && !error ? <SkeletonRows count={4} /> : null}
      {data ? (
        <ul className="cp-list">
          {data.items.map((admin) => {
            const self = admin.id === me?.id;
            return (
              <li key={admin.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="flex items-center gap-2 font-semibold">
                    {admin.fullName}
                    {self ? <StatusTag>Sen</StatusTag> : null}
                    {!admin.isActive ? <StatusTag tone="danger">Devre dışı</StatusTag> : null}
                  </p>
                  <p className="cp-admin-stat-label [overflow-wrap:anywhere]">{admin.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`${admin.fullName} yetkisi`}
                    value={admin.role}
                    disabled={busy || self}
                    onChange={(e) => void changeRole(admin, e.target.value)}
                    className="cp-input w-auto"
                  >
                    {Object.entries(ADMIN_ROLE_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      setNewPassword("");
                      setPasswordFor(admin);
                    }}
                  >
                    Şifre belirle
                  </Button>
                  {!self ? (
                    <Button size="sm" variant={admin.isActive ? "danger" : "secondary"} disabled={busy} onClick={() => void toggle(admin)}>
                      {admin.isActive ? "Devre dışı bırak" : "Etkinleştir"}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title="Yönetici ekle"
        footer={
          <Button
            loading={busy}
            disabled={!formReady}
            onClick={async () => {
              if (form && (await run(() => api.createAdmin(form), "Yönetici eklendi."))) setForm(null);
            }}
          >
            Ekle
          </Button>
        }
      >
        {form ? (
          <div className="space-y-4">
            <Field label="Ad soyad">
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </Field>
            <Field label="E-posta">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Şifre" hint={`En az ${MIN_LENGTH} karakter`}>
              <Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
            <Field label="Yetki" hint={ROLE_HINTS[form.role]}>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="cp-input">
                {Object.entries(ADMIN_ROLE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={passwordFor !== null}
        onClose={() => setPasswordFor(null)}
        title="Şifre belirle"
        footer={
          <Button
            loading={busy}
            disabled={newPassword.length < MIN_LENGTH}
            onClick={async () => {
              if (passwordFor && (await run(() => api.updateAdmin(passwordFor.id, { password: newPassword }), "Şifre değişti."))) setPasswordFor(null);
            }}
          >
            Kaydet
          </Button>
        }
      >
        <Field label={`${passwordFor?.fullName ?? ""} için yeni şifre`} hint={`En az ${MIN_LENGTH} karakter`}>
          <Input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}

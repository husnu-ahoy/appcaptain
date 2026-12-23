"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError } from "../../lib/api";
import { useAdminCan, useCaptainManager } from "../../lib/admin-role";
import { dateTr } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { AddBoatDialog } from "../../components/AddBoatDialog";
import { confirmDialog, notify } from "../../components/dialogs";
import { Pager } from "../../components/Pager";
import { SearchInput } from "../../components/SearchInput";

type User = Awaited<ReturnType<typeof api.listUsers>>["items"][number];

const STATUS_OPTIONS = [
  { value: "", label: "Tüm durumlar" },
  { value: "active", label: "Aktif" },
  { value: "suspended", label: "Askıda" },
];

const LIMIT = 20;

export default function AdminUsersPage() {
  const { values: f, page, set, setPage } = useUrlFilters(["search", "status", "location"]);
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page]), () => api.listUsers({ ...f, page, limit: LIMIT }));
  const { data: places } = useLoad("places", () => api.getPublicDestinations());
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const can = useAdminCan();
  const { canManage } = useCaptainManager();
  const [boatFor, setBoatFor] = useState<{ id: string; name: string; address: string | null } | undefined>();
  const closeAdd = useCallback(() => setBoatFor(undefined), []);

  async function toggleSuspend(user: User) {
    const name = user.fullName ?? user.email ?? "Bu kaptan";
    const suspend = user.isVerified;
    const ok = await confirmDialog(
      suspend
        ? { title: "Kaptanı askıya al", text: `${name} paneline giremez.`, confirmLabel: "Askıya al", danger: true }
        : { title: "Askıyı kaldır", text: `${name} yeniden paneline girebilir.`, confirmLabel: "Askıyı kaldır" }
    );
    if (!ok) return;
    setActionBusy(user.id);
    try {
      await api.suspendUser(user.id, suspend);
      notify(suspend ? "Kaptan askıya alındı." : "Askı kaldırıldı.", "success");
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Kaptan hesapları"
        actions={
          // Shown to every role: /users/new explains when the role is too low.
          <Link href="/users/new" className="cp-btn cp-btn--primary">
            Yeni kaptan
          </Link>
        }
      />
      <AddBoatDialog open={!!boatFor} captain={boatFor} onClose={closeAdd} />
      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="Ad, e-posta, telefon ya da konum ara" />
        <select aria-label="Konum" value={f.location} onChange={(e) => set({ location: e.target.value })} className="cp-input w-auto max-w-[200px]">
          <option value="">Tüm konumlar</option>
          {[...new Set([...(places?.items.map((d) => d.name) ?? []), ...(f.location ? [f.location] : [])])].map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select aria-label="Durum" value={f.status} onChange={(e) => set({ status: e.target.value })} className="cp-input w-auto">
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={6} />
      ) : data && data.items.length === 0 ? (
        <EmptyState title="Kaptan bulunamadı" text="Aramayı ya da durumu değiştirip tekrar dene." />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Kaptan</th>
                  <th className="px-4 py-3 text-left">Konum</th>
                  <th className="px-4 py-3 text-left">İlan</th>
                  <th className="px-4 py-3 text-left">Kayıt</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((user) => (
                  <tr key={user.id}>
                    <td className="px-4 py-3">
                      <Link href={`/users/${user.id}`} className="block min-w-[11rem]">
                        <span className="flex items-center gap-2 font-semibold">
                          {user.fullName ?? "—"}
                          {user.badge ? <StatusTag tone="info">{user.badge}</StatusTag> : null}
                        </span>
                        <span className="cp-admin-stat-label block [overflow-wrap:anywhere]">{user.email ?? "—"}</span>
                        {user.phone ? <span className="cp-admin-stat-label block">{user.phone}</span> : null}
                        {user.companyName ? <span className="cp-admin-stat-label block">{user.companyName}</span> : null}
                      </Link>
                    </td>
                    <td data-label="Konum" className="px-4 py-3">
                      <span className="block min-w-[8rem] [overflow-wrap:anywhere]">{user.address ?? "—"}</span>
                    </td>
                    <td data-label="İlan" className="px-4 py-3">{user._count.boats}</td>
                    <td data-label="Kayıt" className="whitespace-nowrap px-4 py-3">{dateTr(user.createdAt)}</td>
                    <td data-label="Durum" className="px-4 py-3">
                      {!user.isVerified ? (
                        <StatusTag tone="danger">Askıda</StatusTag>
                      ) : user.role === "OWNER" && !user.activated ? (
                        <StatusTag tone="warning">Şifre bekleniyor</StatusTag>
                      ) : (
                        <StatusTag tone="success">Aktif</StatusTag>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {canManage && user.role === "OWNER" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon="plus"
                            onClick={() => setBoatFor({ id: user.id, name: user.fullName ?? user.email ?? "bu kaptanın", address: user.address })}
                          >
                            Tekne ekle
                          </Button>
                        ) : null}
                        {can("users.manage") ? (
                          <Button
                            size="sm"
                            variant={user.isVerified ? "danger" : "secondary"}
                            loading={actionBusy === user.id}
                            onClick={() => void toggleSuspend(user)}
                          >
                            {user.isVerified ? "Askıya al" : "Askıyı kaldır"}
                          </Button>
                        ) : null}
                        <Link href={`/users/${user.id}`} className="cp-btn cp-btn--secondary cp-btn--sm">
                          Detay
                        </Link>
                      </div>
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

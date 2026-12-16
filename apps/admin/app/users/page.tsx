"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { useCaptainManager } from "../../lib/admin-role";

type User = Awaited<ReturnType<typeof api.listUsers>>["items"][number];

const STATUS_OPTIONS = [
  { value: "", label: "Tüm Durumlar" },
  { value: "active", label: "Aktif" },
  { value: "suspended", label: "Askıda" },
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const router = useRouter();
  const { canManage } = useCaptainManager();
  const [addingBoatFor, setAddingBoatFor] = useState<string | null>(null);

  async function addBoatFor(user: User) {
    setAddingBoatFor(user.id);
    try {
      const boat = await api.createBoatForCaptain(user.id);
      router.push(`/boat-wizard/${boat.id}`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "İlan oluşturulamadı");
      setAddingBoatFor(null);
    }
  }

  const limit = 20;
  const totalPages = Math.ceil(total / limit);

  async function load(p = page) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listUsers({ search: search || undefined, status: status || undefined, page: p, limit });
      setUsers(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Yüklenemedi");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(page); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleSuspend(user: User) {
    const isSuspended = !user.isVerified;
    const confirmMsg = isSuspended
      ? `${user.fullName ?? user.email} kullanıcısının askıyı kaldırmak istediğinizden emin misiniz?`
      : `${user.fullName ?? user.email} kullanıcısını askıya almak istediğinizden emin misiniz?`;
    if (!window.confirm(confirmMsg)) return;
    setActionBusy(user.id);
    try {
      await api.suspendUser(user.id, !isSuspended);
      await load(page);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "İşlem başarısız");
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Kaptan Hesapları</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500">{total} kullanıcı</span>
          {/* Shown to every role: /users/new explains when the role is too low. */}
          <Link
            href="/users/new"
            className="whitespace-nowrap rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            + Yeni kaptan
          </Link>
        </div>
      </div>

      <div className="mb-4 flex gap-3">
        <input
          type="text"
          placeholder="Ad, e-posta, şirket veya telefon ara..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); load(1); } }}
          className="flex-1 rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/15 focus:border-brand-400 bg-white"
        />
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); setTimeout(() => load(1), 0); }}
          className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/15 focus:border-brand-400 bg-white"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => { setPage(1); load(1); }}
          className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-50"
        >
          Ara
        </button>
      </div>

      {error ? (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</div>
      ) : loading ? (
        <div className="py-12 text-center text-gray-400">Yükleniyor…</div>
      ) : users.length === 0 ? (
        <div className="py-12 text-center text-gray-400">Kullanıcı bulunamadı.</div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-gray-200/70 bg-white shadow-card">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200/70 bg-cream-100/60 text-[12.5px] font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Kullanıcı</th>
                <th className="px-4 py-3 text-left">Şirket / Adres</th>
                <th className="px-4 py-3 text-left">Rozet</th>
                <th className="px-4 py-3 text-left">Telefon</th>
                <th className="px-4 py-3 text-left">İlanlar</th>
                <th className="px-4 py-3 text-left">Kayıt Tarihi</th>
                <th className="px-4 py-3 text-left">Durum</th>
                <th className="px-4 py-3 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="min-w-[10.5rem]">
                      <div className="font-medium text-gray-900">{user.fullName ?? "—"}</div>
                      <div className="text-xs text-gray-400 [overflow-wrap:anywhere]">{user.email ?? "—"}</div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {user.companyName ? (
                      <div className="text-sm font-medium text-gray-800">{user.companyName}</div>
                    ) : null}
                    {user.address ? (
                      <div className="text-xs text-gray-400">{user.address}</div>
                    ) : null}
                    {!user.companyName && !user.address ? (
                      <span className="text-gray-400">—</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {user.badge ? (
                      <span className="inline-flex items-center rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800">
                        {user.badge}
                      </span>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">{user.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-500">{user._count.boats}</td>
                  <td className="px-4 py-3 text-gray-400">
                    {new Date(user.createdAt).toLocaleDateString("tr-TR")}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${user.isVerified ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                        {user.isVerified ? "Aktif" : "Askıda"}
                      </span>
                      {user.role === "OWNER" && !user.activated ? (
                        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                          Şifre bekleniyor
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <Link
                        href={`/users/${user.id}`}
                        className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                      >
                        Detay
                      </Link>
                      {canManage && user.role === "OWNER" ? (
                        <button
                          type="button"
                          disabled={addingBoatFor !== null}
                          onClick={() => addBoatFor(user)}
                          className="whitespace-nowrap rounded-md bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50"
                        >
                          {addingBoatFor === user.id ? "Açılıyor…" : "+ Tekne ekle"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={actionBusy === user.id}
                        onClick={() => toggleSuspend(user)}
                        className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50 ${user.isVerified ? "bg-orange-600 hover:bg-orange-700" : "bg-blue-600 hover:bg-blue-700"}`}
                      >
                        {user.isVerified ? "Askıya Al" : "Askıyı Kaldır"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
          <span>{(page - 1) * limit + 1}–{Math.min(page * limit, total)} / {total}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-full border px-3 py-1 disabled:opacity-40 hover:bg-gray-100 bg-white"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-full border px-3 py-1 disabled:opacity-40 hover:bg-gray-100 bg-white"
            >
              →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

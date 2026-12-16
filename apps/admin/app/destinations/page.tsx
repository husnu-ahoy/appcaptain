"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert } from "@ahoy/ui";
import { DESTINATION_KIND_LABELS } from "@ahoy/shared";
import { api, ApiError, CAPTAIN_MANAGER_ROLES } from "../../lib/api";
import { destinationsApi, type AdminDestinationSummary } from "../../lib/destinations-api";

/** Destinations: places with their own page; boats match by area, nobody assigns them. */
export default function DestinationsPage() {
  const [items, setItems] = useState<AdminDestinationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);

  async function load() {
    try {
      setItems((await destinationsApi.list()).items);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Destinasyonlar yüklenemedi.");
    }
  }

  useEffect(() => {
    api
      .me()
      .then(({ admin }) => {
        const ok = CAPTAIN_MANAGER_ROLES.includes(admin.role);
        setAllowed(ok);
        if (ok) void load();
      })
      .catch(() => setAllowed(false));
  }, []);

  async function act(id: string, fn: () => Promise<unknown>) {
    setBusy(id);
    try {
      await fn();
      await load();
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "İşlem başarısız");
    } finally {
      setBusy(null);
    }
  }

  function move(index: number, by: -1 | 1) {
    if (!items) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved!);
    setItems(next);
    void act(moved!.id, () => destinationsApi.reorder(next.map((d) => d.id)));
  }

  async function preview(id: string) {
    setBusy(id);
    try {
      const { url } = await destinationsApi.previewLink(id);
      window.open(url, "_blank", "noopener");
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Önizleme bağlantısı alınamadı");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-[1100px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Destinasyonlar</h1>
          <p className="mt-1 max-w-[680px] text-sm text-gray-500">
            Her destinasyonun kendi sayfası var (/tekne-kiralama/…). Tekneler kalkış noktası destinasyonun alanındaysa
            otomatik eşleşir; elle atama yok. Sıra, ana sayfadaki sırayı da belirler.
          </p>
        </div>
        {allowed ? (
          <Link href="/destinations/new" className="whitespace-nowrap rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600">
            + Yeni destinasyon
          </Link>
        ) : null}
      </div>

      {allowed === false ? (
        <Alert variant="warning">Destinasyonları yönetmek için Admin veya Süper Admin yetkisi gerekiyor.</Alert>
      ) : error ? (
        <Alert>{error}</Alert>
      ) : !items ? (
        <div className="py-12 text-center text-gray-400">Yükleniyor…</div>
      ) : items.length === 0 ? (
        <div className="rounded-card border border-gray-200/70 bg-white p-8 text-center text-sm text-gray-500 shadow-card">
          Henüz destinasyon yok. İlkini eklemek için “Yeni destinasyon”a bas.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-gray-200/70 bg-white shadow-card">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200/70 bg-cream-100/60 text-[12.5px] font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Sıra</th>
                <th className="px-4 py-3 text-left">Destinasyon</th>
                <th className="px-4 py-3 text-left">Tür</th>
                <th className="px-4 py-3 text-left">Tekne</th>
                <th className="px-4 py-3 text-left">Ana sayfa</th>
                <th className="px-4 py-3 text-left">Durum</th>
                <th className="px-4 py-3 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((d, i) => {
                const parent = d.parentId ? items.find((p) => p.id === d.parentId) : undefined;
                return (
                  <tr key={d.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button type="button" aria-label={`${d.name} yukarı`} disabled={i === 0 || busy !== null} onClick={() => move(i, -1)} className="rounded-md border border-gray-200 px-2 py-0.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30">
                          ↑
                        </button>
                        <button type="button" aria-label={`${d.name} aşağı`} disabled={i === items.length - 1 || busy !== null} onClick={() => move(i, 1)} className="rounded-md border border-gray-200 px-2 py-0.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30">
                          ↓
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/destinations/${d.id}`} className="font-medium text-gray-900 hover:underline">
                        {d.name}
                      </Link>
                      <div className="text-xs text-gray-400">
                        /tekne-kiralama/{d.slug}
                        {parent ? ` · ${parent.name} altında` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{DESTINATION_KIND_LABELS[d.kind]}</td>
                    <td className="px-4 py-3">
                      <span className={d.boatCount > 0 ? "font-semibold text-gray-900" : "text-gray-400"}>{d.boatCount}</span>
                    </td>
                    <td className="px-4 py-3">{d.showOnHomepage ? <span className="text-brand-700">Gösteriliyor</span> : <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${d.status === "PUBLISHED" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                        {d.status === "PUBLISHED" ? "Yayında" : "Taslak"}
                      </span>
                      {d.status === "PUBLISHED" && d.boatCount === 0 ? (
                        <div className="mt-1 text-[11.5px] text-amber-700">Tekne yok: arama motorlarına kapalı</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Link href={`/destinations/${d.id}`} className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100">
                          Düzenle
                        </Link>
                        <button type="button" disabled={busy !== null} onClick={() => void preview(d.id)} className="rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50">
                          Önizle
                        </button>
                        {d.status === "PUBLISHED" ? (
                          <button type="button" disabled={busy !== null} onClick={() => void act(d.id, () => destinationsApi.unpublish(d.id))} className="whitespace-nowrap rounded-md bg-orange-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-orange-700 disabled:opacity-50">
                            Yayından kaldır
                          </button>
                        ) : (
                          <button type="button" disabled={busy !== null} onClick={() => void act(d.id, () => destinationsApi.publish(d.id))} className="rounded-md bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50">
                            Yayınla
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

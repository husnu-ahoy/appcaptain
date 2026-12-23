"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, EmptyState, Icon, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { confirmDialog, notify } from "../../components/dialogs";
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
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
    } finally {
      // Also after a failure: a refused reorder must not stay on the screen.
      await load();
      setBusy(null);
    }
  }

  async function setPublished(d: AdminDestinationSummary, publish: boolean) {
    const ok = await confirmDialog(
      publish
        ? { title: `${d.name} yayınlansın mı?`, text: "Sayfa sitede herkese açılır.", confirmLabel: "Yayınla" }
        : { title: `${d.name} yayından kalksın mı?`, text: "Sayfa sitede görünmez olur.", confirmLabel: "Yayından kaldır", danger: true }
    );
    if (ok) await act(d.id, () => (publish ? destinationsApi.publish(d.id) : destinationsApi.unpublish(d.id)));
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
      notify(err instanceof ApiError ? err.message : "Önizleme bağlantısı alınamadı");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Destinasyonlar"
        lead="Tekneler, kalkış noktası destinasyonun alanındaysa kendiliğinden eşleşir. Sıra, ana sayfadaki sıradır."
        actions={
          allowed ? (
            <Link href="/destinations/new" className="cp-btn cp-btn--primary">
              Yeni destinasyon
            </Link>
          ) : null
        }
      />

      {allowed === false ? (
        <Alert variant="warning">Destinasyonları yönetmek için Admin veya Süper Admin yetkisi gerekiyor.</Alert>
      ) : error ? (
        <Alert>{error}</Alert>
      ) : !items ? (
        <SkeletonRows count={6} />
      ) : items.length === 0 ? (
        <EmptyState title="Henüz destinasyon yok" />
      ) : (
        <div className="cp-admin-table">
          <table className="w-full text-sm">
            <thead className="text-left">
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
                        <button type="button" aria-label={`${d.name} yukarı`} disabled={i === 0 || busy !== null} onClick={() => move(i, -1)} className="cp-icon-btn !h-9 !w-9 disabled:opacity-30"><Icon name="chevron-down" className="cp-icon--sm rotate-180" /></button>
                        <button type="button" aria-label={`${d.name} aşağı`} disabled={i === items.length - 1 || busy !== null} onClick={() => move(i, 1)} className="cp-icon-btn !h-9 !w-9 disabled:opacity-30"><Icon name="chevron-down" className="cp-icon--sm" /></button>
                      </div>
                    </td>
                    <td data-label="Destinasyon" className="px-4 py-3">
                      <Link href={`/destinations/${d.id}`} className="font-medium text-gray-900 hover:underline">
                        {d.name}
                      </Link>
                      <div className="text-xs text-gray-400">
                        /tekne-kiralama/{d.slug}
                        {parent ? ` · ${parent.name} altında` : ""}
                      </div>
                    </td>
                    <td data-label="Tür" className="px-4 py-3 text-gray-500">{DESTINATION_KIND_LABELS[d.kind]}</td>
                    <td data-label="Tekne" className="px-4 py-3">
                      <span className={d.boatCount > 0 ? "font-semibold text-gray-900" : "text-gray-400"}>{d.boatCount}</span>
                    </td>
                    <td data-label="Ana sayfa" className="px-4 py-3">{d.showOnHomepage ? <span className="text-brand-700">Gösteriliyor</span> : <span className="text-gray-300">—</span>}</td>
                    <td data-label="Durum" className="px-4 py-3">
                      <StatusTag tone={d.status === "PUBLISHED" ? "success" : "neutral"}>{d.status === "PUBLISHED" ? "Yayında" : "Taslak"}</StatusTag>
                      {d.status === "PUBLISHED" && d.boatCount === 0 ? (
                        <div className="mt-1 text-[11.5px] text-amber-700">Tekne yok: arama motorlarına kapalı</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Link href={`/destinations/${d.id}`} className="cp-btn cp-btn--secondary cp-btn--sm">
                          Düzenle
                        </Link>
                        <button type="button" disabled={busy !== null} onClick={() => void preview(d.id)} className="cp-btn cp-btn--secondary cp-btn--sm">
                          Önizle
                        </button>
                        {d.status === "PUBLISHED" ? (
                          <button type="button" disabled={busy !== null} onClick={() => void setPublished(d, false)} className="cp-btn cp-btn--secondary cp-btn--sm whitespace-nowrap">
                            Yayından kaldır
                          </button>
                        ) : (
                          <button type="button" disabled={busy !== null} onClick={() => void setPublished(d, true)} className="cp-btn cp-btn--primary cp-btn--sm">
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

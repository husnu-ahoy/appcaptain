"use client";

import Link from "next/link";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api } from "../lib/api";
import { dateTr } from "../lib/labels";
import { useLoad, useUrlFilters } from "../lib/use-list";
import { Pager } from "./Pager";
import { ReviewActions, Stars } from "./ReviewActions";
import { SearchInput } from "./SearchInput";

const LIMIT = 20;

/** Tüm yorumlar ve şikayet edilenler aynı liste; ikincisi yalnızca şikayetlileri getirir. */
export function ReviewList({ reported = false }: { reported?: boolean }) {
  const { values: f, page, set, setPage, clear, active } = useUrlFilters(["search", "rating", "hidden"]);
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page, reported]), () =>
    api.listReviews({
      search: f.search || undefined,
      minRating: f.rating ? Number(f.rating) : undefined,
      maxRating: f.rating ? Number(f.rating) : undefined,
      hidden: f.hidden ? f.hidden === "true" : undefined,
      reported: reported || undefined,
      page,
      limit: LIMIT,
    })
  );

  return (
    <>
      <PageHeader title={reported ? "Şikayet edilen yorumlar" : "Yorumlar"} />
      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="Yorum, misafir ya da tekne ara" />
        <select aria-label="Puan" value={f.rating} onChange={(e) => set({ rating: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm puanlar</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} puan
            </option>
          ))}
        </select>
        <select aria-label="Görünürlük" value={f.hidden} onChange={(e) => set({ hidden: e.target.value })} className="cp-input w-auto">
          <option value="">Görünen ve gizli</option>
          <option value="false">Görünen</option>
          <option value="true">Gizli</option>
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
        <EmptyState title={active ? "Bu filtrede yorum yok" : reported ? "Şikayet edilen yorum yok" : "Henüz yorum yok"} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Yorum</th>
                  <th className="px-4 py-3 text-left">Misafir</th>
                  <th className="px-4 py-3 text-left">Tekne</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <Link href={`/reviews/${r.id}`} className="block min-w-[14rem] max-w-sm">
                        <Stars rating={r.rating} />
                        <span className="mt-1 line-clamp-2">{r.comment ?? "Yalnızca puan vermiş"}</span>
                        {r.ownerResponse && !r.ownerResponseApproved ? (
                          <span className="cp-admin-stat-label">Kaptan yanıtı onay bekliyor</span>
                        ) : null}
                      </Link>
                    </td>
                    <td data-label="Misafir" className="px-4 py-3">
                      {r.customer.name}
                      <span className="cp-admin-stat-label block">{dateTr(r.createdAt)}</span>
                    </td>
                    <td data-label="Tekne" className="px-4 py-3">
                      <Link href={`/boats/${r.boat.id}`}>{r.boat.title ?? "—"}</Link>
                    </td>
                    <td data-label="Durum" className="px-4 py-3">
                      <span className="flex flex-col items-start gap-1">
                        <StatusTag tone={r.isHidden ? "neutral" : "success"}>{r.isHidden ? "Gizli" : "Görünüyor"}</StatusTag>
                        {r.reportCount > 0 ? <StatusTag tone="danger">{r.reportCount} şikayet</StatusTag> : null}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <ReviewActions review={r} onChanged={reload} size="sm" />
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

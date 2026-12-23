"use client";

import Link from "next/link";
import { Alert, EmptyState, PageHeader, SkeletonRows } from "@ahoy/ui/panel";
import { api } from "../../../lib/api";
import { dateTr, moneyTr } from "../../../lib/labels";
import { useLoad, useUrlFilters } from "../../../lib/use-list";
import { Pager } from "../../../components/Pager";
import { SearchInput } from "../../../components/SearchInput";

const LIMIT = 20;

/** Rezervasyon isteği gönderen misafirler; e-posta adresine göre tek satır. */
export default function GuestsPage() {
  const { values: f, page, set, setPage } = useUrlFilters(["search"]);
  const { data, error, loading } = useLoad(JSON.stringify([f, page]), () => api.listGuests({ ...f, page, limit: LIMIT }));

  return (
    <>
      <PageHeader title="Misafirler" lead="Siteden rezervasyon isteği gönderenler." />
      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="Ad, e-posta ya da telefon ara" />
      </div>
      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={6} />
      ) : data && data.items.length === 0 ? (
        <EmptyState title={f.search ? "Misafir bulunamadı" : "Henüz rezervasyon isteği yok"} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Misafir</th>
                  <th className="px-4 py-3 text-left">Telefon</th>
                  <th className="px-4 py-3 text-right">Rezervasyon</th>
                  <th className="px-4 py-3 text-right">Ödediği</th>
                  <th className="px-4 py-3 text-left">Son istek</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3">
                      <Link href={`/users/guests/${g.id}`} className="block min-w-[11rem]">
                        <span className="block font-semibold">{g.name}</span>
                        <span className="cp-admin-stat-label [overflow-wrap:anywhere]">{g.email}</span>
                      </Link>
                    </td>
                    <td data-label="Telefon" className="whitespace-nowrap px-4 py-3">{g.phone ?? "—"}</td>
                    <td data-label="Rezervasyon" className="px-4 py-3 text-right">{g.bookingCount}</td>
                    <td data-label="Ödediği" className="whitespace-nowrap px-4 py-3 text-right">{moneyTr(g.paid)}</td>
                    <td data-label="Son istek" className="whitespace-nowrap px-4 py-3">{dateTr(g.lastBookingAt)}</td>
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

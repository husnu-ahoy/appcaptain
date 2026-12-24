"use client";

import { useEffect, useState } from "react";
import { Alert, cx, EmptyState, PageHeader, SkeletonRows } from "@ahoy/ui/panel";
import { Pager } from "../../components/Pager";
import { api, ApiError, type SubscriberSource } from "../../lib/api";

type Result = Awaited<ReturnType<typeof api.listSubscribers>>;

const TABS: { source: SubscriberSource; label: string; empty: string }[] = [
  { source: "newsletter", label: "Deniz Bülteni", empty: "Henüz bülten abonesi yok." },
  { source: "app", label: "Uygulama haberi", empty: "Henüz uygulama haberi isteyen yok." },
];
const WHEN = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const TH = "px-4 py-3 text-left";

export default function SubscribersPage() {
  const [source, setSource] = useState<SubscriberSource>("newsletter");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Result | null>(null);
  const [counts, setCounts] = useState<Result["counts"] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    api
      .listSubscribers(source, page)
      .then((r) => {
        if (!alive) return;
        setData(r);
        setCounts(r.counts);
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : "Yüklenemedi"));
    return () => {
      alive = false;
    };
  }, [source, page]);

  return (
    <div className="space-y-5">
      <PageHeader title="Aboneler" lead="Siteden e-posta adresini bırakanlar. Bültenden ayrılan kişi listeden silinir." />

      <div className="cp-tabs cp-admin-tabs" role="tablist" aria-label="Abone listesi">
        {TABS.map((tab) => (
          <button
            key={tab.source}
            type="button"
            role="tab"
            aria-selected={source === tab.source}
            onClick={() => {
              setSource(tab.source);
              setPage(1);
            }}
            className={cx("cp-tab", source === tab.source && "is-active")}
          >
            {tab.label}
            {counts ? ` (${counts[tab.source].toLocaleString("tr-TR")})` : null}
          </button>
        ))}
      </div>

      {error ? (
        <Alert>{error}</Alert>
      ) : !data ? (
        <SkeletonRows count={5} />
      ) : data.items.length === 0 ? (
        <EmptyState title={TABS.find((tab) => tab.source === source)?.empty ?? ""} />
      ) : (
        <div className="cp-admin-table">
          <table className="w-full text-sm">
            <thead className="text-left">
              <tr>
                <th className={TH}>E-posta</th>
                <th className={TH}>Kayıt tarihi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.items.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900 [overflow-wrap:anywhere]">{row.email}</td>
                  <td data-label="Kayıt tarihi" className="whitespace-nowrap px-4 py-3 text-gray-500">{WHEN.format(new Date(row.createdAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data ? <Pager page={page} limit={data.limit} total={data.total} onPage={setPage} /> : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, cx, EmptyState, PageHeader, SkeletonRows, StatusTag, type Tone } from "@ahoy/ui/panel";
import { ticketStatus } from "../../lib/labels";
import { Pager } from "../../components/Pager";
import { api, ApiError, type SignupType } from "../../lib/api";

type Result = Awaited<ReturnType<typeof api.listSignups>>;

const TABS: { type: SignupType; label: string }[] = [
  { type: "owner", label: "Tekne sahipleri" },
  { type: "affiliate", label: "Tanıtım ortakları" },
];
const WHEN = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const TH = "px-4 py-3 text-left";
function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <StatusTag tone={tone}>{children}</StatusTag>;
}

export default function SignupsPage() {
  const [type, setType] = useState<SignupType>("owner");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    api
      .listSignups(type, page)
      .then((r) => alive && setData(r))
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : "Yüklenemedi"));
    return () => {
      alive = false;
    };
  }, [type, page]);

  return (
    <div className="space-y-5">
      <PageHeader title="Yeni kayıtlar" lead="Siteden kendisi kaydolan tekne sahipleri ve tanıtım ortakları." />

      <div className="cp-tabs cp-admin-tabs" role="tablist" aria-label="Kayıt türü">
        {TABS.map((tab) => (
          <button
            key={tab.type}
            type="button"
            role="tab"
            aria-selected={type === tab.type}
            onClick={() => {
              setType(tab.type);
              setPage(1);
            }}
            className={cx("cp-tab", type === tab.type && "is-active")}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <Alert>{error}</Alert>
      ) : !data ? (
        <SkeletonRows count={5} />
      ) : data.items.length === 0 ? (
        <EmptyState title={type === "owner" ? "Henüz kaydolan tekne sahibi yok." : "Henüz tanıtım ortağı kaydı yok."} />
      ) : (
        <div className="cp-admin-table">
          <table className="w-full text-sm">
            <thead className="text-left">
              <tr>
                <th className={TH}>Kişi</th>
                <th className={TH}>{type === "owner" ? "Telefon" : "Kanal"}</th>
                <th className={TH}>{type === "owner" ? "İlan" : "Not"}</th>
                <th className={TH}>Kayıt tarihi</th>
                <th className={TH}>Durum</th>
                <th className="px-4 py-3">
                  <span className="sr-only">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.items.map((row) => (
                <tr key={row.id} className="align-top hover:bg-gray-50">
                  <td className="min-w-[11rem] px-4 py-3">
                    <div className="font-medium text-gray-900">{row.name || "İsimsiz"}</div>
                    <div className="text-xs text-gray-500 [overflow-wrap:anywhere]">{row.email}</div>
                  </td>
                  <td data-label={type === "owner" ? "Telefon" : "Kanal"} className="px-4 py-3 text-gray-700">
                    {row.type === "owner" ? (
                      <span className="whitespace-nowrap">{row.phone ?? "Yok"}</span>
                    ) : (
                      <>
                        <div>{row.channel ?? "Belirtilmedi"}</div>
                        {/* Plain text on purpose: the address is whatever the visitor typed. */}
                        <div className="max-w-[16rem] text-xs text-gray-500 [overflow-wrap:anywhere]">{row.link}</div>
                      </>
                    )}
                  </td>
                  <td data-label={type === "owner" ? "İlan" : "Not"} className="px-4 py-3 text-gray-700">
                    {row.type === "owner" ? row.boats : <span className="line-clamp-3 max-w-[18rem] [overflow-wrap:anywhere]">{row.note ?? "Yok"}</span>}
                  </td>
                  <td data-label="Kayıt tarihi" className="whitespace-nowrap px-4 py-3 text-gray-500">{WHEN.format(new Date(row.createdAt))}</td>
                  <td data-label="Durum" className="px-4 py-3">
                    {row.type === "affiliate" ? (
                      <Chip tone={ticketStatus(row.status).tone}>{ticketStatus(row.status).label}</Chip>
                    ) : row.suspended ? (
                      <Chip tone="danger">Askıda</Chip>
                    ) : row.boats === 0 ? (
                      <Chip tone="warning">İlan eklemedi</Chip>
                    ) : (
                      <Chip tone="success">İlan ekledi</Chip>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={row.type === "owner" ? `/users/${row.id}` : `/support/${row.id}`}
                      className="cp-btn cp-btn--secondary cp-btn--sm whitespace-nowrap"
                    >
                      {row.type === "owner" ? "Detay" : "Aç ve yanıtla"}
                    </Link>
                  </td>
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

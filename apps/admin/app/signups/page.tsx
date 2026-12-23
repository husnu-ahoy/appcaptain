"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@ahoy/ui";
import { api, ApiError, type SignupType } from "../../lib/api";

type Result = Awaited<ReturnType<typeof api.listSignups>>;

const TABS: { type: SignupType; label: string }[] = [
  { type: "owner", label: "Tekne sahipleri" },
  { type: "affiliate", label: "Tanıtım ortakları" },
];
const STATUS: Record<string, { label: string; tone: string }> = {
  OPEN: { label: "Yanıt bekliyor", tone: "bg-amber-100 text-amber-800" },
  IN_PROGRESS: { label: "İşlemde", tone: "bg-blue-50 text-blue-700" },
  RESOLVED: { label: "Çözüldü", tone: "bg-green-100 text-green-700" },
  CLOSED: { label: "Kapatıldı", tone: "bg-gray-100 text-gray-600" },
};
const WHEN = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const TH = "px-4 py-3 text-left";
const PAGE_BUTTON = "rounded-full border bg-white px-3 py-1 hover:bg-gray-100 disabled:opacity-40";

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", tone)}>{children}</span>;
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

  const pages = data ? Math.ceil(data.total / data.limit) : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Yeni Kayıtlar</h1>
        <p className="mt-1 text-sm text-gray-500">Siteden kendisi kaydolan tekne sahipleri ve tanıtım ortakları, en yenisi üstte.</p>
      </div>

      <div className="flex gap-6 border-b border-gray-200" role="tablist" aria-label="Kayıt türü">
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
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition-colors",
              type === tab.type ? "border-brand-600 text-brand-700" : "border-transparent text-gray-500 hover:text-gray-700"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</p>
      ) : !data ? (
        <p className="py-12 text-center text-gray-500">Yükleniyor…</p>
      ) : data.items.length === 0 ? (
        <p className="py-12 text-center text-gray-500">
          {type === "owner" ? "Henüz kaydolan tekne sahibi yok." : "Henüz tanıtım ortağı kaydı yok."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-gray-200/70 bg-white shadow-card">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200/70 bg-cream-100/60 text-[12.5px] font-semibold text-gray-500">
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
                  <td className="px-4 py-3 text-gray-700">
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
                  <td className="px-4 py-3 text-gray-700">
                    {row.type === "owner" ? row.boats : <span className="line-clamp-3 max-w-[18rem] [overflow-wrap:anywhere]">{row.note ?? "Yok"}</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">{WHEN.format(new Date(row.createdAt))}</td>
                  <td className="px-4 py-3">
                    {row.type === "affiliate" ? (
                      <Chip tone={STATUS[row.status]?.tone ?? "bg-gray-100 text-gray-600"}>{STATUS[row.status]?.label ?? row.status}</Chip>
                    ) : row.suspended ? (
                      <Chip tone="bg-red-100 text-red-700">Askıda</Chip>
                    ) : row.boats === 0 ? (
                      <Chip tone="bg-amber-100 text-amber-800">İlan eklemedi</Chip>
                    ) : (
                      <Chip tone="bg-green-100 text-green-700">İlan ekledi</Chip>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={row.type === "owner" ? `/users/${row.id}` : `/support/${row.id}`}
                      className="whitespace-nowrap rounded-md bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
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

      {data && pages > 1 ? (
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>
            {(page - 1) * data.limit + 1}–{Math.min(page * data.limit, data.total)} / {data.total}
          </span>
          <div className="flex gap-2">
            <button type="button" aria-label="Önceki sayfa" disabled={page <= 1} onClick={() => setPage(page - 1)} className={PAGE_BUTTON}>
              ←
            </button>
            <button type="button" aria-label="Sonraki sayfa" disabled={page >= pages} onClick={() => setPage(page + 1)} className={PAGE_BUTTON}>
              →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Alert, Icon, PageHeader, SkeletonRows } from "@ahoy/ui/panel";
import { DateRangeField } from "@ahoy/ui/panel/date-picker";
import { api } from "../../../lib/api";
import { moneyTr, PAYMENT_METHOD_LABELS } from "../../../lib/labels";
import { useLoad } from "../../../lib/use-list";
import { Bars, Fact, FactBox, Stats } from "../../../components/Facts";

export default function ReportsPage() {
  const [period, setPeriod] = useState("monthly");
  const [range, setRange] = useState({ from: "", to: "" });
  const query = { dateFrom: range.from || undefined, dateTo: range.to || undefined };
  const { data, error, loading } = useLoad(JSON.stringify([period, range]), () => api.getFinanceReports({ period, ...query }));

  return (
    <>
      <PageHeader
        title="Raporlar"
        actions={
          <a href={api.getFinanceReportsExportUrl(query)} target="_blank" rel="noopener noreferrer" className="cp-btn cp-btn--secondary">
            <Icon name="file-text" />
            CSV indir
          </a>
        }
      />
      <div className="cp-admin-filters">
        <DateRangeField
          from={range.from || (data?.dateFrom ?? "")}
          to={range.to || (data?.dateTo ?? "")}
          clearable={range.from !== ""}
          onChange={(from, to) => setRange({ from, to })}
        />
        <select aria-label="Gruplama" value={period} onChange={(e) => setPeriod(e.target.value)} className="cp-input w-auto">
          <option value="daily">Günlere göre</option>
          <option value="weekly">Haftalara göre</option>
          <option value="monthly">Aylara göre</option>
        </select>
      </div>
      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={5} />
      ) : data ? (
        <>
          <Stats
            items={[
              { label: "Tahsil edilen", value: moneyTr(data.totals.revenue) },
              { label: "Komisyonumuz", value: moneyTr(data.totals.commission) },
              { label: "Kaptanların payı", value: moneyTr(data.totals.net) },
              { label: "Ödeme", value: data.totals.count },
            ]}
          />
          {data.trend.length === 0 ? (
            <p className="cp-admin-text">Bu tarihlerde tahsil edilmiş ödeme yok.</p>
          ) : (
            <div className="space-y-4">
              <div className="cp-card">
                <h2 className="cp-admin-h mb-6">Tahsil edilen</h2>
                <Bars title="Tahsil edilen" points={data.trend.map((r) => ({ label: r.date, value: r.revenue }))} format={(n) => moneyTr(n)} />
              </div>
              <div className="cp-admin-table">
                <table>
                  <thead>
                    <tr>
                      <th className="px-4 py-3 text-left">Dönem</th>
                      <th className="px-4 py-3 text-right">Ödeme</th>
                      <th className="px-4 py-3 text-right">Tahsil edilen</th>
                      <th className="px-4 py-3 text-right">Komisyon</th>
                      <th className="px-4 py-3 text-right">Kaptan payı</th>
                      <th className="px-4 py-3 text-right">İade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.trend.map((r) => (
                      <tr key={r.date}>
                        <td className="whitespace-nowrap px-4 py-3">{r.date}</td>
                        <td data-label="Ödeme" className="px-4 py-3 text-right">{r.count}</td>
                        <td data-label="Tahsil edilen" className="whitespace-nowrap px-4 py-3 text-right">{moneyTr(r.revenue)}</td>
                        <td data-label="Komisyon" className="whitespace-nowrap px-4 py-3 text-right">{moneyTr(r.commission)}</td>
                        <td data-label="Kaptan payı" className="whitespace-nowrap px-4 py-3 text-right">{moneyTr(r.net)}</td>
                        <td data-label="İade" className="whitespace-nowrap px-4 py-3 text-right">{moneyTr(r.refunds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <FactBox title="Ödeme yöntemi">
                {data.methodBreakdown.map((m) => (
                  <Fact key={m.method} label={`${PAYMENT_METHOD_LABELS[m.method] ?? m.method} (${m.count})`}>
                    {moneyTr(m.amount)}
                  </Fact>
                ))}
              </FactBox>
            </div>
          )}
        </>
      ) : null}
    </>
  );
}

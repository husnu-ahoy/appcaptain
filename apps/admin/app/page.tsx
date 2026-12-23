"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Overview, PageHeader, Section, SkeletonRows } from "@ahoy/ui/panel";
import { dayLabel } from "@ahoy/ui/panel/dates";
import { api } from "../lib/api";
import { useAdminCan } from "../lib/admin-role";
import { actionLabel, dateTr, moneyTr } from "../lib/labels";
import { useLoad } from "../lib/use-list";
import { Bars, Stats } from "../components/Facts";

export default function DashboardPage() {
  const can = useAdminCan();
  const [days, setDays] = useState(30);
  const { data, error } = useLoad("dashboard", () => api.getDashboard());
  if (error && !data) return <Alert>{error}</Alert>;

  const s = data?.stats;
  const count = (n: number | undefined) => (s ? (n ?? 0) : null);
  const queue = [
    { label: "Onay bekleyen ilan", value: count(s?.pendingListings), hint: "İlanları incele", href: "/boats?status=PENDING_REVIEW", show: true },
    { label: "Onay bekleyen deneyim", value: count(s?.pendingExperiences), hint: "Deneyimleri incele", href: "/experiences?status=PENDING_REVIEW", show: true },
    { label: "Yanıt bekleyen rezervasyon", value: count(s?.pendingBookings), hint: "Rezervasyonlara git", href: "/reservations?status=PENDING", show: can("bookings.read") },
    { label: "Açık destek talebi", value: count(s?.pendingSupportTickets), hint: "Taleplere git", href: "/support", show: can("support.manage") },
  ].filter((q) => q.show);
  const trend = data?.weeklyTrend.slice(-days) ?? [];

  return (
    <>
      <PageHeader title="Genel bakış" />
      <Overview items={queue.map(({ show: _show, ...q }) => ({ ...q, attention: true }))} />

      {!data || !s ? (
        <SkeletonRows count={4} />
      ) : (
        <div className="mt-12">
          <Section title="Rakamlar">
            <Stats
              items={[
                { label: "Yayındaki ilan", value: s.activeListings },
                { label: "Kaptan hesabı", value: s.totalOwners },
                { label: "Rezervasyon", value: s.totalBookings, hint: `Bugün ${s.todayBookings}` },
                ...(data.access.finance
                  ? [
                      { label: "Tahsil edilen", value: moneyTr(s.totalRevenue ?? 0) },
                      { label: "Komisyonumuz", value: moneyTr(s.platformCommission ?? 0) },
                    ]
                  : []),
              ]}
            />
          </Section>

          <div className="mb-4 flex justify-end">
            <select aria-label="Dönem" value={days} onChange={(e) => setDays(Number(e.target.value))} className="cp-input w-auto">
              <option value={7}>Son 7 gün</option>
              <option value={30}>Son 30 gün</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="cp-card">
              <h2 className="cp-admin-h mb-6">Gelen rezervasyon isteği: {trend.reduce((n, d) => n + d.count, 0)}</h2>
              <Bars title="Rezervasyon isteği" points={trend.map((d) => ({ label: dayLabel(d.date), value: d.count }))} format={String} />
            </div>
            {data.access.finance ? (
              <div className="cp-card">
                <h2 className="cp-admin-h mb-6">Tahsil edilen: {moneyTr(trend.reduce((n, d) => n + d.revenue, 0))}</h2>
                <Bars title="Tahsil edilen" points={trend.map((d) => ({ label: dayLabel(d.date), value: d.revenue }))} format={(n) => moneyTr(n)} />
              </div>
            ) : null}
          </div>

          {data.access.audit && data.recentActivity.length > 0 ? (
            <div className="mt-14">
              <Section
                title="Son işlemler"
                action={
                  <Link href="/audit-log" className="cp-link">
                    Tümü
                  </Link>
                }
              >
                <ul className="cp-list">
                  {data.recentActivity.slice(0, 6).map((log) => (
                    <li key={log.id} className="flex items-center justify-between gap-4 py-3">
                      <span className="min-w-0">
                        <span className="block">{actionLabel(log.action)}</span>
                        <span className="cp-admin-stat-label">{log.admin.fullName}</span>
                      </span>
                      <span className="cp-admin-stat-label shrink-0">{dateTr(log.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}

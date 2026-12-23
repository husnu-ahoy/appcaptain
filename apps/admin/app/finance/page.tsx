"use client";

import Link from "next/link";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { DateRangeField } from "@ahoy/ui/panel/date-picker";
import { api } from "../../lib/api";
import { bookingDay, dateTr, moneyTr, PAYMENT_STATUS, paymentStatus, RENTAL_TYPE_LABELS } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { PaymentActions } from "../../components/BookingActions";
import { Pager } from "../../components/Pager";
import { SearchInput } from "../../components/SearchInput";

const LIMIT = 20;

export default function FinancePage() {
  const { values: f, page, set, setPage, clear, active } = useUrlFilters(["search", "status", "dateFrom", "dateTo"]);
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page]), () => api.listPayments({ ...f, page, limit: LIMIT }));

  return (
    <>
      <PageHeader title="Ödemeler" />
      {data ? (
        <div className="cp-admin-stats mb-8">
          {[
            { label: "Tahsil edilen", value: data.summary.totalRevenue },
            { label: "Komisyonumuz", value: data.summary.totalCommission },
            { label: "Kaptanların payı", value: data.summary.totalNetAmount },
          ].map((s) => (
            <div key={s.label} className="cp-admin-stat">
              <div className="cp-admin-stat-label">{s.label}</div>
              <div className="cp-admin-stat-value">{moneyTr(s.value)}</div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="Misafir, e-posta ya da tekne ara" />
        <select aria-label="Durum" value={f.status} onChange={(e) => set({ status: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm durumlar</option>
          {Object.entries(PAYMENT_STATUS).map(([v, s]) => (
            <option key={v} value={v}>
              {s.label}
            </option>
          ))}
        </select>
        <DateRangeField
          label="Kayıt tarihi"
          placeholder="Kayıt tarihi"
          from={f.dateFrom}
          to={f.dateTo}
          onChange={(dateFrom, dateTo) => set({ dateFrom, dateTo })}
        />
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
        <EmptyState title={active ? "Bu filtrede ödeme yok" : "Henüz ödeme kaydı yok"} text="Kaptan bir isteği onaylayınca ödeme kaydı burada açılır." />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Misafir</th>
                  <th className="px-4 py-3 text-left">Tekne</th>
                  <th className="px-4 py-3 text-left">Kiralama</th>
                  <th className="px-4 py-3 text-right">Tutar</th>
                  <th className="px-4 py-3 text-right">Kaptanın payı</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => {
                  const st = paymentStatus(p.status);
                  const owner = p.booking.boat.owner;
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <Link href={`/reservations/${p.bookingId}`} className="block min-w-[10rem]">
                          <span className="block font-semibold">{p.guestName}</span>
                          <span className="cp-admin-stat-label block [overflow-wrap:anywhere]">{p.guestEmail}</span>
                        </Link>
                      </td>
                      <td data-label="Tekne" className="px-4 py-3">
                        <Link href={`/boats/${p.booking.boat.id}`} className="block min-w-[9rem]">
                          {p.boatName}
                        </Link>
                        <span className="cp-admin-stat-label">{owner.fullName ?? owner.email}</span>
                      </td>
                      <td data-label="Kiralama" className="whitespace-nowrap px-4 py-3">
                        {bookingDay(p.booking.startDate)}
                        <span className="cp-admin-stat-label block">{RENTAL_TYPE_LABELS[p.booking.rentalType] ?? p.booking.rentalType}</span>
                      </td>
                      <td data-label="Tutar" className="whitespace-nowrap px-4 py-3 text-right">
                        {moneyTr(p.amount, p.currency)}
                        <span className="cp-admin-stat-label block">Komisyon {moneyTr(p.commission, p.currency)}</span>
                      </td>
                      <td data-label="Kaptanın payı" className="whitespace-nowrap px-4 py-3 text-right">{moneyTr(p.netAmount, p.currency)}</td>
                      <td data-label="Durum" className="px-4 py-3">
                        <StatusTag tone={st.tone}>{st.label}</StatusTag>
                        {p.payoutAt || p.paidAt ? (
                          <span className="cp-admin-stat-label mt-1 block whitespace-nowrap">{dateTr(p.payoutAt ?? p.paidAt)}</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <PaymentActions
                            size="sm"
                            payment={p}
                            booking={p.booking}
                            captain={owner.fullName ?? owner.email}
                            onChanged={reload}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={LIMIT} total={data.total} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}

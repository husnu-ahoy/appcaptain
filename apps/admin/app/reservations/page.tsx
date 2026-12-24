"use client";

import Link from "next/link";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { DateRangeField } from "@ahoy/ui/panel/date-picker";
import { api } from "../../lib/api";
import { BOOKING_STATUS, bookingDay, bookingStatus, moneyTr, paymentStatus, RENTAL_TYPE_LABELS } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { CancelBookingButton } from "../../components/BookingActions";
import { Pager } from "../../components/Pager";
import { SearchInput } from "../../components/SearchInput";

const LIMIT = 20;

export default function ReservationsPage() {
  const { values: f, page, set, setPage, clear, active } = useUrlFilters(["search", "status", "dateFrom", "dateTo"]);
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page]), () => api.listReservations({ ...f, page, limit: LIMIT }));

  return (
    <>
      <PageHeader title="Rezervasyonlar" />
      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="Misafir, e-posta ya da tekne ara" />
        <select aria-label="Durum" value={f.status} onChange={(e) => set({ status: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm durumlar</option>
          {Object.entries(BOOKING_STATUS).map(([v, s]) => (
            <option key={v} value={v}>
              {s.label}
            </option>
          ))}
        </select>
        <DateRangeField
          label="Kiralama tarihi"
          placeholder="Kiralama tarihi"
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
        <EmptyState title={active ? "Bu filtrede rezervasyon yok" : "Henüz rezervasyon yok"} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Misafir</th>
                  <th className="px-4 py-3 text-left">Tekne</th>
                  <th className="px-4 py-3 text-left">Tarih</th>
                  <th className="px-4 py-3 text-left">Tutar</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-left">Ödeme</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => {
                  const st = bookingStatus(r.status);
                  const pay = r.bookingPayment ? paymentStatus(r.bookingPayment.status) : null;
                  return (
                    <tr key={r.id}>
                      <td className="px-4 py-3">
                        <Link href={`/reservations/${r.id}`} className="block min-w-[10rem]">
                          <span className="block font-semibold">{r.guestName ?? "—"}</span>
                          <span className="cp-admin-stat-label block [overflow-wrap:anywhere]">{r.guestEmail ?? ""}</span>
                        </Link>
                      </td>
                      <td data-label="Tekne" className="px-4 py-3">
                        <Link href={`/boats/${r.boat.id}`} className="block min-w-[9rem]">
                          {r.boat.title ?? "—"}
                        </Link>
                        <span className="cp-admin-stat-label">{r.boat.owner.fullName ?? ""}</span>
                      </td>
                      <td data-label="Tarih" className="whitespace-nowrap px-4 py-3">
                        {bookingDay(r.startDate)}
                        <span className="cp-admin-stat-label block">
                          {r.startTime && r.endTime
                            ? `${r.startTime}–${r.endTime}`
                            : r.endDate && r.endDate !== r.startDate
                            ? `${bookingDay(r.endDate)} bitiş`
                            : (RENTAL_TYPE_LABELS[r.rentalType] ?? r.rentalType)}
                        </span>
                      </td>
                      <td data-label="Tutar" className="whitespace-nowrap px-4 py-3">{r.totalPrice != null ? moneyTr(r.totalPrice, r.currency ?? "TRY") : "—"}</td>
                      <td data-label="Durum" className="px-4 py-3">
                        <StatusTag tone={st.tone}>{st.label}</StatusTag>
                      </td>
                      <td data-label="Ödeme" className="px-4 py-3">{pay ? <StatusTag tone={pay.tone}>{pay.label}</StatusTag> : "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <CancelBookingButton booking={r} onChanged={reload} size="sm" />
                          <Link href={`/reservations/${r.id}`} className="cp-btn cp-btn--secondary cp-btn--sm">
                            Detay
                          </Link>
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

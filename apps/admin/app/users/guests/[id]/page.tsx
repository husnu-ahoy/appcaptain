"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Alert, Icon, PageHeader, Section, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api } from "../../../../lib/api";
import { bookingDay, bookingStatus, moneyTr } from "../../../../lib/labels";
import { useLoad } from "../../../../lib/use-list";
import { Stats } from "../../../../components/Facts";

export default function GuestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useLoad(id, () => api.getGuest(id));
  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <SkeletonRows count={5} />;
  const { guest, bookings } = data;

  return (
    <>
      <Link href="/users/guests" className="cp-link mb-3">
        <Icon name="arrow-left" className="cp-icon--sm" />
        Misafirler
      </Link>
      <PageHeader title={guest.name} lead={[guest.email, guest.phone].filter(Boolean).join(" · ")} />
      <Stats
        items={[
          { label: "Rezervasyon", value: guest.bookingCount },
          { label: "Ödediği", value: moneyTr(guest.paid) },
        ]}
      />
      <Section title="Rezervasyonları">
        <div className="cp-admin-table">
          <table>
            <thead>
              <tr>
                <th className="px-4 py-3 text-left">Tekne</th>
                <th className="px-4 py-3 text-left">Tarih</th>
                <th className="px-4 py-3 text-right">Kişi</th>
                <th className="px-4 py-3 text-right">Tutar</th>
                <th className="px-4 py-3 text-left">Durum</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const st = bookingStatus(b.status);
                return (
                  <tr key={b.id}>
                    <td className="px-4 py-3">
                      <Link href={`/reservations/${b.id}`} className="font-semibold">
                        {b.boat.title ?? "İsimsiz ilan"}
                      </Link>
                    </td>
                    <td data-label="Tarih" className="whitespace-nowrap px-4 py-3">{bookingDay(b.startDate)}</td>
                    <td data-label="Kişi" className="px-4 py-3 text-right">{b.guestCount}</td>
                    <td data-label="Tutar" className="whitespace-nowrap px-4 py-3 text-right">{b.totalPrice != null ? moneyTr(b.totalPrice, b.currency) : "—"}</td>
                    <td data-label="Durum" className="px-4 py-3">
                      <StatusTag tone={st.tone}>{st.label}</StatusTag>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

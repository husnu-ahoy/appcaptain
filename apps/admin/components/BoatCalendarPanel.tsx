"use client";

import { useMemo } from "react";
import { Alert, Skeleton } from "@ahoy/ui/panel";
import { BoatCalendar, type BoatCalendarApi } from "@ahoy/ui/panel/calendar";
import type { DayPriceDTO } from "@ahoy/shared";
import { api, request } from "../lib/api";
import { useAdminCan } from "../lib/admin-role";
import { useLoad } from "../lib/use-list";

/** Bir teknenin takvimi, kaptan panelindeki ekranın aynısı; kayıtlar admin uçlarından gider. */
export function BoatCalendarPanel({ boatId }: { boatId: string }) {
  const can = useAdminCan();
  const { data, error } = useLoad(boatId, () => api.getBoatCalendar(boatId));

  const calendarApi = useMemo<BoatCalendarApi>(() => {
    const base = `/admin/boats/${boatId}/calendar`;
    // Üç liste tek yanıtta gelir; takvim üçünü birlikte istediğinde tek istek gider.
    let pending: ReturnType<typeof api.getBoatCalendar> | null = null;
    const read = () => {
      pending ??= api.getBoatCalendar(boatId).finally(() => {
        pending = null;
      });
      return pending;
    };
    return {
      listBlocks: () => read().then((d) => d.blocks),
      listMockReservations: () => read().then((d) => d.mockReservations),
      listDayPrices: () => read().then((d) => d.dayPrices),
      createBlock: (_id, body) => request(`${base}/blocks`, { method: "POST", body }),
      deleteBlock: (id) => request(`${base}/blocks/${id}`, { method: "DELETE" }),
      deleteMockReservation: (id) => request(`${base}/mock-reservations/${id}`, { method: "DELETE" }),
      setDayPrices: (_id, body) => request<DayPriceDTO[]>(`${base}/day-prices`, { method: "PUT", body }),
      clearDayPrices: (_id, body) => request(`${base}/day-prices/clear`, { method: "POST", body }),
      updateCalendarPrice: (_id, body) => request(`${base}/pricing`, { method: "PATCH", body }),
    };
  }, [boatId]);

  if (error) return <Alert>{error}</Alert>;
  if (!data || data.boat.id !== boatId) return <Skeleton className="cp-cal-skeleton" />;
  return (
    <BoatCalendar
      key={boatId}
      boat={data.boat}
      bookings={data.bookings}
      api={calendarApi}
      bookingLink={(b) => ({ href: `/reservations/${b.id}`, label: "Rezervasyonu aç" })}
      canClose={can("listings.moderate")}
      canPrice={can("listings.pricing")}
    />
  );
}

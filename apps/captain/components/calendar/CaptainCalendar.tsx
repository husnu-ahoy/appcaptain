"use client";

import { useEffect, useState } from "react";
import { BoatCalendar } from "@ahoy/ui/panel/calendar";
import { BookingStatus, isIstanbulBoat, istanbulHourPriceList, type CaptainBookingDTO } from "@ahoy/shared";
import { Alert, Icon, Skeleton, StatusDot, type Tone } from "../ds";
import { api, ApiError } from "../../lib/api";
import { STATUS_LABELS } from "../../lib/onboarding";
import type { BoatListItem, SerializedBoat } from "../../lib/types";

// ─── Tekne seçici ───────────────────────────────────────────────────────────────────────────

function cover(b: BoatListItem): string | undefined {
  return b.photos?.find((p) => p.isCover)?.publicUrl ?? b.photos?.[0]?.publicUrl ?? undefined;
}

function BoatThumb({ boat }: { boat: BoatListItem }) {
  const src = cover(boat);
  const [broken, setBroken] = useState(false);
  return (
    <span className="cp-thumb cp-cal-thumb">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" onError={() => setBroken(true)} />
      ) : (
        <Icon name="anchor" />
      )}
    </span>
  );
}

const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: "success",
  PENDING_REVIEW: "warning",
  DRAFT: "neutral",
  REJECTED: "danger",
  SUSPENDED: "danger",
};

/** Takvimin yanında sürekli görünen tekne listesi (telefonda yatay kaydırılır). */
function BoatRail({ boats, value, onChange }: { boats: BoatListItem[]; value: string; onChange: (id: string) => void }) {
  return (
    <nav aria-label="Tekneler" className="cp-cal-rail">
      <p className="cp-cal-rail-title">Teknelerin ({boats.length})</p>
      <ul className="cp-cal-rail-list">
        {boats.map((b) => {
          const on = b.id === value;
          return (
            <li key={b.id}>
              <button
                type="button"
                aria-current={on ? "true" : undefined}
                onClick={() => onChange(b.id)}
                className="cp-cal-boat"
              >
                <BoatThumb boat={b} />
                <span className="cp-cal-boat-main">
                  <span className="cp-cal-boat-name cp-truncate">
                    {b.title || "İsimsiz taslak"}
                  </span>
                  <span className="cp-cal-boat-sub">
                    <StatusDot tone={STATUS_TONE[b.status]} />
                    {STATUS_LABELS[b.status]}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// ─── Sayfa içeriği: tekne seçimi + veriler ──────────────────────────────────────────────────

/** Varsayılan tekne: adresteki ?tekne= (eski bağlantılarda ?boat=), yoksa yayındaki ilk tekne, yoksa ilk tekne. */
function defaultBoatId(boats: BoatListItem[]): string {
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const wanted = params?.get("tekne") ?? params?.get("boat") ?? null;
  if (wanted && boats.some((b) => b.id === wanted)) return wanted;
  const order = ["ACTIVE", "PENDING_REVIEW", "DRAFT", "REJECTED", "SUSPENDED"];
  return [...boats].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))[0]?.id ?? "";
}

const bookingLink = (b: { status: string }) => ({
  href: "/rezervasyonlar",
  label: b.status === BookingStatus.PENDING ? "Talebi yanıtla" : "Rezervasyona git",
});

export function CaptainCalendar({ boats }: { boats: BoatListItem[] }) {
  const [boatId, setBoatId] = useState(() => defaultBoatId(boats));
  const [boat, setBoat] = useState<SerializedBoat | null>(null);
  const [boatError, setBoatError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<CaptainBookingDTO[]>([]);

  useEffect(() => {
    // Kaptanın rezervasyonları bir kez yüklenir; takvim seçili teknenin olanlarını gösterir.
    api
      .listCaptainBookings({ limit: 100 })
      .then((r) => setBookings(r.bookings))
      .catch(() => setBookings([]));
  }, []);

  useEffect(() => {
    if (!boatId) return;
    let active = true;
    setBoat(null);
    setBoatError(null);
    api
      .getBoat(boatId)
      .then((b) => active && setBoat(b))
      .catch((err) => active && setBoatError(err instanceof ApiError ? err.message : "Tekne yüklenemedi."));
    const url = new URL(window.location.href);
    url.searchParams.delete("boat");
    url.searchParams.set("tekne", boatId);
    window.history.replaceState(null, "", url.toString());
    return () => {
      active = false;
    };
  }, [boatId]);

  return (
    <div className="cp-cal">
      <BoatRail boats={boats} value={boatId} onChange={setBoatId} />
      <div className="min-w-0">
        {boatError ? (
          <Alert variant="danger">{boatError}</Alert>
        ) : !boat ? (
          <Skeleton className="cp-cal-skeleton" />
        ) : (
          <BoatCalendar
            key={boat.id}
            boat={boat}
            bookings={bookings}
            api={api}
            bookingLink={bookingLink}
            specialDays={isIstanbulBoat(boat.structuredRules) ? { packagePrices: istanbulHourPriceList(boat.structuredRules).length > 0 } : undefined}
          />
        )}
      </div>
    </div>
  );
}

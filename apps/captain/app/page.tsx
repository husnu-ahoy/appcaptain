"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  FontAwesomeIcon,
  Skeleton,
  cn,
  faAnchor,
  faArrowRight,
  faCalendarDays,
  faChevronRight,
  faClock,
  faInbox,
  faPlus,
  faShip,
  faUsers,
} from "@ahoy/ui";
import { BookingStatus, readBoatMarket, type BookingDTO } from "@ahoy/shared";
import { wizardProgress } from "@ahoy/boat-wizard/progress";
import { useAuth } from "../components/auth-provider";
import { CoastArt, IstanbulArt } from "../components/boats/RegionArt";
import { AppShell } from "../components/layout/AppShell";
import { api } from "../lib/api";
import { useMyBoats } from "../lib/hooks";
import { STATUS_LABELS } from "../lib/onboarding";
import type { BoatListItem } from "../lib/types";

// Ana sayfa yalnızca gerçek verileri gösterir: kaptanın tekneleri ve rezervasyonları.

const MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const DATE_LONG = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long" });

const pad = (n: number) => String(n).padStart(2, "0");
function todayYmd(): string {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
}
const dateOnly = (v: string | Date) => (typeof v === "string" ? v.slice(0, 10) : v.toISOString().slice(0, 10));
const money = (amount: number, currency = "TRY") =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

function firstName(fullName: string | null | undefined, email: string | null | undefined): string {
  const source = fullName?.trim() || email?.split("@")[0] || "";
  const first = source.split(/[\s._-]+/)[0] ?? "";
  return first ? first.charAt(0).toLocaleUpperCase("tr-TR") + first.slice(1) : "Kaptan";
}

function dayDiffLabel(start: string, today: string): string {
  const [y1, m1, d1] = today.split("-").map(Number);
  const [y2, m2, d2] = start.split("-").map(Number);
  const diff = Math.round((Date.UTC(y2!, m2! - 1, d2!) - Date.UTC(y1!, m1! - 1, d1!)) / 86_400_000);
  if (diff === 0) return "Bugün";
  if (diff === 1) return "Yarın";
  if (diff > 1) return `${diff} gün sonra`;
  return "Tarihi geçti";
}

const STATUS_DOT: Record<string, string> = {
  ACTIVE: "bg-success-500",
  PENDING_REVIEW: "bg-amber-400",
  DRAFT: "bg-gray-400",
  REJECTED: "bg-danger-500",
  SUSPENDED: "bg-danger-500",
};

// ─── Parçalar ───────────────────────────────────────────────────────────────────────────────

function StatTile({ label, value, href, hint, tone }: { label: string; value: number | null; href: string; hint: string; tone?: "attention" }) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center justify-between gap-4 rounded-[22px] border bg-white px-5 py-4 transition hover:border-ink sm:flex-col sm:items-stretch sm:p-5",
        tone === "attention" && value ? "border-amber-300" : "border-gray-200"
      )}
    >
      <span className="text-[14px] font-semibold text-gray-600">{label}</span>
      <span className="flex items-center gap-3 sm:mt-3 sm:items-end sm:justify-between">
        {value === null ? (
          <Skeleton className="h-9 w-12 rounded-lg" />
        ) : (
          <span className="text-[26px] font-extrabold leading-none tracking-tight text-ink sm:text-[34px]">{value}</span>
        )}
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-gray-500 group-hover:text-ink">
          <span className="hidden sm:inline">{hint}</span>
          <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" aria-hidden />
        </span>
      </span>
    </Link>
  );
}

function BookingRow({ booking, today }: { booking: BookingDTO; today: string }) {
  const start = dateOnly(booking.startDate);
  const end = dateOnly(booking.endDate);
  const [, m, d] = start.split("-").map(Number);
  const pending = booking.status === BookingStatus.PENDING;
  return (
    <li>
      <Link href="/bookings" className="flex items-center gap-4 rounded-2xl px-2 py-3 transition hover:bg-gray-50 sm:px-3">
        <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#EEF3F8] text-ink">
          <span className="text-[20px] font-extrabold leading-none">{d}</span>
          <span className="mt-0.5 text-[12px] font-semibold uppercase text-gray-500">{MONTHS_SHORT[m! - 1]}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[15px] font-semibold text-ink">{booking.guestName}</span>
            {pending ? <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11.5px] font-semibold text-amber-800">Onay bekliyor</span> : null}
          </span>
          <span className="mt-0.5 block truncate text-[13px] text-gray-500">
            {booking.boat?.name ?? "Tekne"}
            {booking.startTime && booking.endTime ? ` · ${booking.startTime}–${booking.endTime}` : end !== start ? ` · ${end.slice(8)}.${end.slice(5, 7)} tarihine kadar` : ""}
          </span>
          <span className="mt-1 flex items-center gap-3 text-[12.5px] text-gray-500">
            <span className="inline-flex items-center gap-1">
              <FontAwesomeIcon icon={faClock} className="text-[11px] text-gray-400" aria-hidden />
              {dayDiffLabel(start, today)}
            </span>
            <span className="inline-flex items-center gap-1">
              <FontAwesomeIcon icon={faUsers} className="text-[11px] text-gray-400" aria-hidden />
              {booking.guestCount} kişi
            </span>
          </span>
        </span>
        {booking.totalPrice != null ? (
          <span className="hidden shrink-0 text-[15px] font-bold text-ink sm:block">{money(booking.totalPrice, booking.currency)}</span>
        ) : null}
        <FontAwesomeIcon icon={faChevronRight} className="shrink-0 text-[11px] text-gray-400" aria-hidden />
      </Link>
    </li>
  );
}

function BookingsCard({ bookings, today, loading, failed }: { bookings: BookingDTO[]; today: string; loading: boolean; failed: boolean }) {
  const pending = useMemo(
    () => bookings.filter((b) => b.status === BookingStatus.PENDING).sort((a, b) => dateOnly(a.startDate).localeCompare(dateOnly(b.startDate))),
    [bookings]
  );
  const upcoming = useMemo(
    () =>
      bookings
        .filter((b) => b.status === BookingStatus.APPROVED && dateOnly(b.endDate) >= today)
        .sort((a, b) => dateOnly(a.startDate).localeCompare(dateOnly(b.startDate))),
    [bookings, today]
  );
  const [tab, setTab] = useState<"pending" | "upcoming">("pending");
  // Bekleyen talep yoksa doğrudan yaklaşanları aç.
  useEffect(() => {
    if (!loading && pending.length === 0 && upcoming.length > 0) setTab("upcoming");
  }, [loading, pending.length, upcoming.length]);
  const list = (tab === "pending" ? pending : upcoming).slice(0, 5);

  return (
    <section className="rounded-[24px] border border-gray-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <h2 className="text-[20px] font-bold tracking-tight text-ink">Rezervasyonlar</h2>
        <Link href="/bookings" className="text-[14px] font-semibold text-ink underline-offset-4 hover:underline">
          Tümünü gör
        </Link>
      </div>
      <div role="tablist" aria-label="Rezervasyonlar" className="mt-4 flex gap-2 px-1">
        {(
          [
            ["pending", "Onay bekleyen", pending.length],
            ["upcoming", "Yaklaşan", upcoming.length],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold transition",
              tab === key ? "border-ink bg-ink text-white" : "border-gray-300 bg-white text-ink hover:border-ink"
            )}
          >
            {label}
            {loading ? null : (
              <span className={cn("rounded-full px-1.5 text-[12px]", tab === key ? "bg-white/20" : "bg-gray-100")}>{count}</span>
            )}
          </button>
        ))}
      </div>
      <div className="mt-3">
        {loading ? (
          <div className="space-y-3 p-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-2xl" />
            ))}
          </div>
        ) : failed ? (
          <p className="px-2 py-8 text-center text-[14px] text-gray-500">Rezervasyonlar yüklenemedi. Sayfayı yenileyip tekrar dene.</p>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[#EEF3F8] text-gray-500">
              <FontAwesomeIcon icon={tab === "pending" ? faInbox : faCalendarDays} aria-hidden />
            </span>
            <p className="mt-3 text-[15px] font-semibold text-ink">{tab === "pending" ? "Bekleyen talep yok" : "Yaklaşan rezervasyon yok"}</p>
            <p className="mt-1 max-w-sm text-[13.5px] text-gray-500">
              {tab === "pending"
                ? "Misafirler rezervasyon isteği gönderdiğinde burada görünür."
                : "Onayladığın rezervasyonlar tarih sırasıyla burada görünür."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {list.map((b) => (
              <BookingRow key={b.id} booking={b} today={today} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function BoatThumb({ boat }: { boat: BoatListItem }) {
  const src = boat.photos?.find((p) => p.isCover)?.publicUrl ?? boat.photos?.[0]?.publicUrl;
  const [broken, setBroken] = useState(false);
  const Art = readBoatMarket(boat.structuredRules) === "istanbul" ? IstanbulArt : CoastArt;
  return (
    <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#EEF3F8]">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <Art className="h-9 w-auto" />
      )}
    </span>
  );
}

// Önce düzeltme isteyenler, sonra yayındakiler ve incelemedekiler, en son taslaklar.
const BOAT_ORDER = ["REJECTED", "SUSPENDED", "ACTIVE", "PENDING_REVIEW", "DRAFT"];

function BoatsCard({ boats }: { boats: BoatListItem[] | null }) {
  const sorted = useMemo(
    () => (boats ? [...boats].sort((a, b) => BOAT_ORDER.indexOf(a.status) - BOAT_ORDER.indexOf(b.status)).slice(0, 5) : []),
    [boats]
  );

  return (
    <section className="rounded-[24px] border border-gray-200 bg-white p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="text-[20px] font-bold tracking-tight text-ink">Teknelerin</h2>
        {boats && boats.length > 0 ? (
          <Link href="/boats" className="text-[14px] font-semibold text-ink underline-offset-4 hover:underline">
            Tümü ({boats.length})
          </Link>
        ) : null}
      </div>
      {boats === null ? (
        <div className="mt-4 space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      ) : boats.length === 0 ? (
        <div className="mt-4 rounded-2xl bg-[#EEF3F8] p-5">
          <p className="text-[15px] font-semibold text-ink">İlk tekneni ekle</p>
          <p className="mt-1 text-[13.5px] text-gray-600">Birkaç adımda ilanını hazırla; ekibimiz inceledikten sonra yayına alınır.</p>
          <Link href="/boats/new" className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-brand-500 px-5 text-[14.5px] font-semibold text-white hover:bg-brand-600">
            <FontAwesomeIcon icon={faPlus} className="text-[12px]" aria-hidden />
            Tekne ekle
          </Link>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-gray-100">
          {sorted.map((b) => {
            const draft = b.status === "DRAFT";
            const progress = draft ? wizardProgress({ completedSteps: b.completedSteps ?? [], structuredRules: b.structuredRules }) : null;
            const line = draft
              ? progress?.nextLabel
                ? `Sıradaki adım: ${progress.nextLabel}`
                : "Göndermeye hazır"
              : b.status === "PENDING_REVIEW"
                ? "Ekibimiz inceliyor"
                : b.status === "REJECTED"
                  ? "Düzeltme gerekiyor"
                  : STATUS_LABELS[b.status];
            return (
              <li key={b.id}>
                <Link href={`/boats/${b.id}`} className="flex items-center gap-3.5 rounded-2xl px-1 py-3 transition hover:bg-gray-50 sm:px-2">
                  <BoatThumb boat={b} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-ink">{b.title || "İsimsiz taslak"}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-gray-500">
                      <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[b.status])} aria-hidden />
                      <span className="truncate">{line}</span>
                    </span>
                    {progress ? (
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden>
                        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${progress.percent}%` }} />
                      </span>
                    ) : null}
                  </span>
                  {draft ? (
                    <span className="shrink-0 text-[13px] font-semibold text-ink">Devam et</span>
                  ) : (
                    <FontAwesomeIcon icon={faChevronRight} className="shrink-0 text-[11px] text-gray-400" aria-hidden />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ─── Sayfa ──────────────────────────────────────────────────────────────────────────────────

function DashboardContent() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const enabled = !authLoading && isAuthenticated;
  const { data: boats } = useMyBoats(enabled);
  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsFailed, setBookingsFailed] = useState(false);
  const today = todayYmd();

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    api
      .listCaptainBookings({ limit: 100 })
      .then((r) => {
        if (!active) return;
        setBookings(r.bookings);
        setPendingCount(r.pendingCount);
      })
      .catch(() => active && setBookingsFailed(true))
      .finally(() => active && setBookingsLoading(false));
    return () => {
      active = false;
    };
  }, [enabled]);

  const upcomingCount = bookingsLoading
    ? null
    : bookings.filter((b) => b.status === BookingStatus.APPROVED && dateOnly(b.endDate) >= today).length;
  const liveCount = boats ? boats.filter((b) => b.status === "ACTIVE").length : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[14px] font-semibold capitalize text-gray-500">{DATE_LONG.format(new Date())}</p>
          <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-tight text-ink sm:text-[34px]">
            Merhaba, {firstName(user?.fullName, user?.email)}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link href="/calendar" className="inline-flex h-11 items-center gap-2 rounded-full border border-gray-300 bg-white px-4 text-[14.5px] font-semibold text-ink transition hover:border-ink">
            <FontAwesomeIcon icon={faCalendarDays} className="text-[13px] text-gray-500" aria-hidden />
            Takvim
          </Link>
          <Link href="/boats" className="inline-flex h-11 items-center gap-2 rounded-full border border-gray-300 bg-white px-4 text-[14.5px] font-semibold text-ink transition hover:border-ink">
            <FontAwesomeIcon icon={faShip} className="text-[13px] text-gray-500" aria-hidden />
            Teknelerim
          </Link>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Onay bekleyen talep" value={bookingsFailed ? null : pendingCount} href="/bookings" hint="Yanıtla" tone="attention" />
        <StatTile label="Yaklaşan rezervasyon" value={bookingsFailed ? null : upcomingCount} href="/calendar" hint="Takvimde gör" />
        <StatTile label="Yayındaki tekne" value={liveCount} href="/boats" hint="Teknelerim" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <BookingsCard bookings={bookings} today={today} loading={bookingsLoading} failed={bookingsFailed} />
        <div className="space-y-6">
          <BoatsCard boats={boats} />
          <Link
            href="/calendar"
            className="group flex items-center gap-4 rounded-[24px] border border-gray-200 bg-white p-5 transition hover:border-ink"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#EEF3F8] text-ink">
              <FontAwesomeIcon icon={faAnchor} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-ink">Müsait olmadığın günler mi var?</span>
              <span className="mt-0.5 block text-[13.5px] text-gray-500">Takvimden kapat; misafirler o günlere istek gönderemez.</span>
            </span>
            <FontAwesomeIcon icon={faArrowRight} className="shrink-0 text-[13px] text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell active="dashboard">
      <DashboardContent />
    </AppShell>
  );
}

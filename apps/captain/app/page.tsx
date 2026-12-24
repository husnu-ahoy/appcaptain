"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookingStatus, type BookingDTO } from "@ahoy/shared";
import { wizardProgress } from "@ahoy/boat-wizard/progress";
import { useAuth } from "../components/auth-provider";
import {
  Button,
  ButtonLink,
  Callout,
  Card,
  DateMark,
  EmptyState,
  Icon,
  List,
  Overview,
  PageHeader,
  Progress,
  Section,
  SkeletonRows,
  StatusDot,
  StatusTag,
  Tabs,
  TextLink,
  Thumb,
  type Tone,
} from "../components/ds";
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

const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: "success",
  PENDING_REVIEW: "warning",
  DRAFT: "neutral",
  REJECTED: "danger",
  SUSPENDED: "danger",
};

// ─── Parçalar ───────────────────────────────────────────────────────────────────────────────

function BookingRow({ booking, today }: { booking: BookingDTO; today: string }) {
  const start = dateOnly(booking.startDate);
  const end = dateOnly(booking.endDate);
  const [, m, d] = start.split("-").map(Number);
  const pending = booking.status === BookingStatus.PENDING;
  return (
    <li>
      <Link href="/rezervasyonlar" className="cp-row">
        <DateMark day={d} month={MONTHS_SHORT[m! - 1]} />
        <span className="cp-row-main">
          <span className="cp-row-title">
            <span className="cp-truncate">{booking.guestName}</span>
            {pending ? <StatusTag tone="warning">Onay bekliyor</StatusTag> : null}
          </span>
          <span className="cp-row-sub">
            <span className="cp-truncate">
              {booking.boat?.name ?? "Tekne"}
              {booking.startTime && booking.endTime ? ` · ${booking.startTime}–${booking.endTime}` : end !== start ? ` · ${end.slice(8)}.${end.slice(5, 7)} tarihine kadar` : ""}
            </span>
          </span>
          <span className="cp-row-meta">
            <span>
              <Icon name="clock" />
              {dayDiffLabel(start, today)}
            </span>
            <span>
              <Icon name="users" />
              {booking.guestCount} kişi
            </span>
          </span>
        </span>
        {booking.totalPrice != null ? (
          <span className="cp-row-end cp-hide-phone">{money(booking.totalPrice, booking.currency)}</span>
        ) : null}
        <Icon name="chevron-right" className="cp-row-go cp-icon--sm" />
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
    <Section title="Rezervasyonlar" action={<TextLink href="/rezervasyonlar">Tümünü gör</TextLink>}>
      <Tabs
        label="Rezervasyonlar"
        value={tab}
        onChange={setTab}
        items={[
          { key: "pending", label: "Onay bekleyen", count: loading ? null : pending.length },
          { key: "upcoming", label: "Yaklaşan", count: loading ? null : upcoming.length },
        ]}
      />
      {loading ? (
        <div className="cp-note">
          <SkeletonRows />
        </div>
      ) : failed ? (
        <p className="cp-note">Rezervasyonlar yüklenemedi. Sayfayı yenileyip tekrar dene.</p>
      ) : list.length === 0 ? (
        <EmptyState
          title={tab === "pending" ? "Bekleyen talep yok" : "Yaklaşan rezervasyon yok"}
          text={
            tab === "pending"
              ? "Misafirler rezervasyon isteği gönderdiğinde burada görünür."
              : "Onayladığın rezervasyonlar tarih sırasıyla burada görünür."
          }
        />
      ) : (
        <List>
          {list.map((b) => (
            <BookingRow key={b.id} booking={b} today={today} />
          ))}
        </List>
      )}
    </Section>
  );
}

function BoatThumb({ boat }: { boat: BoatListItem }) {
  const src = boat.photos?.find((p) => p.isCover)?.publicUrl ?? boat.photos?.[0]?.publicUrl;
  const [broken, setBroken] = useState(false);
  return <Thumb src={src && !broken ? src : null} icon="sailboat" onError={() => setBroken(true)} />;
}

// Önce düzeltme isteyenler, sonra yayındakiler ve incelemedekiler, en son taslaklar.
const BOAT_ORDER = ["REJECTED", "SUSPENDED", "ACTIVE", "PENDING_REVIEW", "DRAFT"];

function BoatsCard({ boats }: { boats: BoatListItem[] | null }) {
  const sorted = useMemo(
    () => (boats ? [...boats].sort((a, b) => BOAT_ORDER.indexOf(a.status) - BOAT_ORDER.indexOf(b.status)).slice(0, 5) : []),
    [boats]
  );

  return (
    <Section
      title="Teknelerin"
      action={boats && boats.length > 0 ? <TextLink href="/teknelerim">Tümü ({boats.length})</TextLink> : null}
    >
      {boats === null ? (
        <SkeletonRows count={2} />
      ) : boats.length === 0 ? (
        <EmptyState
          title="İlk tekneni ekle"
          text="Birkaç adımda ilanını hazırla; ekibimiz inceledikten sonra yayına alınır."
          action={
            <ButtonLink href="/teknelerim/yeni" variant="primary" icon="plus">
              Tekne ekle
            </ButtonLink>
          }
        />
      ) : (
        <List>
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
                <Link href={`/teknelerim/${b.id}`} className="cp-row">
                  <BoatThumb boat={b} />
                  <span className="cp-row-main">
                    <span className="cp-row-title">
                      <span className="cp-truncate">{b.title || "İsimsiz taslak"}</span>
                    </span>
                    <span className="cp-row-sub">
                      <StatusDot tone={STATUS_TONE[b.status]} />
                      <span className="cp-truncate">{line}</span>
                    </span>
                    {progress ? <Progress percent={progress.percent} /> : null}
                  </span>
                  {draft ? (
                    <span className="cp-link">Devam et</span>
                  ) : (
                    <Icon name="chevron-right" className="cp-row-go cp-icon--sm" />
                  )}
                </Link>
              </li>
            );
          })}
        </List>
      )}
    </Section>
  );
}

/** Google Takvim davetleri canlıda çalışınca açılır (NEXT_PUBLIC_CALENDAR_PROMO=on). */
const CALENDAR_PROMO = process.env.NEXT_PUBLIC_CALENDAR_PROMO === "on";
const CALENDAR_PROMO_KEY = "ahoy_calendar_promo_closed";

/** Yeni özellik kartı; kapatılınca bu tarayıcıda bir daha görünmez. */
function CalendarPromo() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(CALENDAR_PROMO_KEY) === null);
    } catch {
      setOpen(true);
    }
  }, []);
  if (!open) return null;

  function close() {
    setOpen(false);
    try {
      localStorage.setItem(CALENDAR_PROMO_KEY, "1");
    } catch {
      // Tarayıcı saklamaya izin vermiyorsa kart bir sonraki açılışta yine görünür.
    }
  }

  return (
    <div className="cp-section-gap">
      <Card className="cp-callout">
        <Icon name="calendar-days" className="cp-icon--lg" />
        <span className="cp-callout-body">
          <span className="cp-callout-title">Rezervasyonların artık takviminde.</span>
          <span className="cp-callout-text">Onayladığın her rezervasyon Google Takvim’ine davet olarak gelir.</span>
        </span>
        <Button variant="ghost" size="icon" icon="x" onClick={close} aria-label="Kapat" />
      </Card>
    </div>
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
    <>
      <PageHeader
        eyebrow={DATE_LONG.format(new Date())}
        eyebrowClassName="cp-capitalize"
        title={<>Merhaba, {firstName(user?.fullName, user?.email)}</>}
        actions={
          <>
            <ButtonLink href="/takvim" icon="calendar-days">
              Takvim
            </ButtonLink>
            <ButtonLink href="/teknelerim" icon="sailboat">
              Teknelerim
            </ButtonLink>
          </>
        }
      />

      {CALENDAR_PROMO ? <CalendarPromo /> : null}

      <Overview
        items={[
          { label: "Onay bekleyen talep", value: bookingsFailed ? null : pendingCount, href: "/rezervasyonlar", hint: "Yanıtla", attention: true },
          { label: "Yaklaşan rezervasyon", value: bookingsFailed ? null : upcomingCount, href: "/takvim", hint: "Takvimde gör" },
          { label: "Yayındaki tekne", value: liveCount, href: "/teknelerim", hint: "Teknelerim" },
        ]}
      />

      <div className="cp-split">
        <BookingsCard bookings={bookings} today={today} loading={bookingsLoading} failed={bookingsFailed} />
        <div>
          <BoatsCard boats={boats} />
          <div className="cp-section">
            <Callout
              href="/takvim"
              icon="calendar-days"
              title="Müsait olmadığın günler mi var?"
              text="Takvimden kapat; misafirler o günlere istek gönderemez."
            />
          </div>
        </div>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <AppShell active="dashboard">
      <DashboardContent />
    </AppShell>
  );
}

"use client";

/**
 * Bir teknenin takvimi: rezervasyonlar, kapalı günler, gün fiyatları. Kaptan paneli ve admin paneli
 * aynı ekranı kullanır; veriyi hangi oturumla okuyup yazacağını `api` belirler.
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Icon, Input, Select, Skeleton, StatusDot, StatusTag, type Tone } from "./index";
import {
  BlockReason,
  BookingModel,
  BookingStatus,
  type BlockResponseDTO,
  type BookingDTO,
  type DayPriceDTO,
  type CreateBlockInput,
  type MockReservationDTO,
} from "@ahoy/shared";
import { SpecialDayPrices } from "./SpecialDayPrices";
import { MONTHS, WEEKDAYS, pad, ymd, todayYmd, parts, addDays, dayCount, weekdayIndex, dayLabel, rangeLabel, dateOnly } from "./dates";

/** Takvimin okuduğu / yazdığı uçlar; kaptan paneli kendi oturumuyla, admin /admin uçlarıyla sağlar. */
export interface BoatCalendarApi {
  listBlocks(boatId: string): Promise<BlockResponseDTO[]>;
  createBlock(boatId: string, body: CreateBlockInput & { model: BookingModel }): Promise<BlockResponseDTO>;
  deleteBlock(id: string): Promise<unknown>;
  listMockReservations(boatId: string): Promise<MockReservationDTO[]>;
  deleteMockReservation(id: string): Promise<unknown>;
  listDayPrices(boatId: string): Promise<DayPriceDTO[]>;
  setDayPrices(
    boatId: string,
    body: { listingModelKey: string; startDate: string; endDate: string; price: number; currency: string }
  ): Promise<DayPriceDTO[]>;
  clearDayPrices(boatId: string, body: { listingModelKey: string; startDate: string; endDate: string }): Promise<unknown>;
  updateCalendarPrice(boatId: string, body: { listingModelKey: string; price: number; currency: string }): Promise<unknown>;
}

export interface CalendarBoat {
  id: string;
  status: string;
  listingModels: { key: string; label?: string | null }[];
  pricing: { listingModelKey: string; price: number; currency: string }[];
}

export type CalendarBooking = Pick<
  BookingDTO,
  "id" | "boatId" | "status" | "startDate" | "endDate" | "startTime" | "endTime" | "guestName" | "guestCount" | "totalPrice" | "currency"
>;

/** Bir rezervasyonun kendi sayfası. */
export type BookingLink = (booking: CalendarBooking) => { href: string; label: string };

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "taslak",
  PENDING_REVIEW: "incelemede",
  REJECTED: "reddedildi",
  SUSPENDED: "askıda",
};

/** Kullanıcıya gösterilecek ileti taşıyan API hatası (iki panelin ApiError'ı da böyledir). */
const isApiError = (err: unknown): err is Error & { status: number } =>
  err instanceof Error && typeof (err as { status?: unknown }).status === "number";

const cx = (...p: (string | false | null | undefined)[]) => p.filter(Boolean).join(" ");

const money = (amount: number, currency = "TRY") =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

/** "Ayşe Kaya" → "Ayşe K." */
function shortName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toLocaleUpperCase("tr-TR")}.` : first ?? "Misafir";
}

// ─── Takvim kayıtları ───────────────────────────────────────────────────────────────────────

const MODEL_INFO: Record<string, { label: string; unit: string }> = {
  hourly: { label: "Saatlik", unit: "saat" },
  daily: { label: "Günlük", unit: "gün" },
  overnight: { label: "Konaklamalı", unit: "gece" },
  weekly_charter: { label: "Haftalık", unit: "hafta" },
};

export type Entry =
  | { kind: "booking"; id: string; start: string; end: string; booking: CalendarBooking }
  | { kind: "block"; id: string; start: string; end: string; block: BlockResponseDTO }
  | { kind: "test"; id: string; start: string; end: string; test: MockReservationDTO };

/** Saat aralığı olan blok: günü tümüyle kapatmaz. */
const isTimeBlock = (e: Entry) => e.kind === "block" && !!e.block.startTime && !!e.block.endTime;
/** Günü tümüyle dolduran kayıt: günlük rezervasyon, tam gün kapatma, test kaydı. Saatlik tur günün kalanını açık bırakır. */
const fillsDay = (e: Entry) => !isTimeBlock(e) && !(e.kind === "booking" && e.booking.startTime && e.booking.endTime);

const hoursLabel = (b: CalendarBooking) =>
  b.startTime && b.endTime ? `${b.startTime}–${b.endTime}${b.endTime <= b.startTime ? " (ertesi gün)" : ""}` : null;

/** Henüz kesinleşmemiş: kaptanın yanıtını ya da misafirin fiyat onayını bekliyor. */
const isOpenRequest = (b: CalendarBooking) => b.status === BookingStatus.PENDING || b.status === BookingStatus.OFFERED;
const BOOKING_TAGS: Partial<Record<BookingStatus, { label: string; tone: Tone }>> = {
  [BookingStatus.PENDING]: { label: "Onay bekliyor", tone: "warning" },
  [BookingStatus.OFFERED]: { label: "Misafir onayı bekleniyor", tone: "warning" },
  [BookingStatus.COMPLETED]: { label: "Tamamlandı", tone: "neutral" },
};

const TIMES = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? "30" : "00"}`);

function friendlyError(err: unknown, fallback: string): string {
  if (isApiError(err)) {
    if (err.status === 409) return "Seçtiğin zamanda zaten bir rezervasyon ya da kapatma var. Önce onu aç ya da başka bir zaman seç.";
    if (/past/i.test(err.message)) return "Geçmiş günler kapatılamaz.";
    if (/startTime must be before|Bitiş saati/i.test(err.message)) return "Bitiş saati başlangıçtan sonra olmalı.";
    return err.message;
  }
  return fallback;
}

// ─── Ay ızgarası ────────────────────────────────────────────────────────────────────────────

function EntryPill({ entry }: { entry: Entry }) {
  if (entry.kind === "booking") {
    const pending = isOpenRequest(entry.booking);
    return (
      <span className={cx("cp-cal-pill", pending ? "cp-cal-pill--pending" : "cp-cal-pill--approved")}>
        {entry.booking.startTime ? <span className="cp-cal-pill-time">{entry.booking.startTime} </span> : null}
        {shortName(entry.booking.guestName)}
      </span>
    );
  }
  if (entry.kind === "test") {
    return <span className="cp-cal-pill cp-cal-pill--neutral">Test kaydı</span>;
  }
  if (isTimeBlock(entry)) {
    return (
      <span className="cp-cal-pill cp-cal-pill--neutral">
        {entry.block.startTime}–{entry.block.endTime}
      </span>
    );
  }
  return <span className="cp-cal-pill cp-cal-pill--closed">Kapalı</span>;
}

/** Telefonda gün içindeki yazı yerine nokta: işaretlerle aynı tonlar. */
function entryTone(e: Entry): Tone {
  return e.kind === "booking" ? (isOpenRequest(e.booking) ? "warning" : "success") : "neutral";
}

/** Bir ayın ızgarası; kayıtlar günlere göre verilir. */
export function MonthGrid({
  year,
  month,
  today,
  entriesByDay,
  selection,
  priceFor,
  onPick,
  pastSelectable = false,
}: {
  /** Geçmiş günler de seçilebilsin (yalnız bakmak için). */
  pastSelectable?: boolean;
  year: number;
  month: number;
  today: string;
  entriesByDay: Map<string, Entry[]>;
  selection: { start: string; end: string } | null;
  /** Günün fiyatı; `special`: standart fiyattan farklı (kaptanın o güne verdiği fiyat). */
  priceFor: (day: string) => { amount: number; currency: string; unit: string; special: boolean } | null;
  onPick: (day: string) => void;
}) {
  const first = ymd(year, month, 1);
  const lead = weekdayIndex(first);
  const days = dayCount(first, ymd(year, month + 1, 0));
  const total = Math.ceil((lead + days) / 7) * 7;
  const cells = Array.from({ length: total }, (_, i) => ymd(year, month, 1 - lead + i));

  return (
    <div>
      <div className="cp-cal-weekdays">
        {WEEKDAYS.map((d) => (
          <div key={d} className="cp-cal-weekday">
            {d}
          </div>
        ))}
      </div>
      <div className="cp-cal-grid">
        {cells.map((day) => {
          const inMonth = parts(day)[1] === month + 1;
          if (!inMonth) return <div key={day} className="cp-cal-day" aria-hidden />;
          const past = day < today;
          const entries = entriesByDay.get(day) ?? [];
          const closed = entries.some((e) => e.kind === "block" && fillsDay(e));
          const taken = entries.some((e) => e.kind !== "block" && fillsDay(e));
          const selected = !!selection && day >= selection.start && day <= selection.end;
          const dayNum = parts(day)[2];
          const price = !past && !closed && !taken ? priceFor(day) : null;
          const bookings = entries.filter((e) => e.kind === "booking");
          // Hücrenin rengi, önem sırasıyla: kapalı, onaylı rezervasyon, bekleyen talep, özel fiyat.
          const look = closed
            ? "is-closed"
            : bookings.some((e) => !isOpenRequest(e.booking))
              ? "is-booked"
              : bookings.length > 0
                ? "is-pending"
                : price?.special
                  ? "is-special"
                  : null;
          return (
            <button
              key={day}
              type="button"
              disabled={past && !pastSelectable}
              onClick={() => onPick(day)}
              aria-pressed={selected}
              aria-label={`${dayLabel(day)}${closed ? ", kapalı" : taken ? ", dolu" : ""}`}
              className={cx("cp-cal-day", past ? "is-past" : look, selected && "is-selected")}
            >
              <span
                className={cx(
                  "cp-cal-num",
                  day === today ? "is-today" : past ? "is-past" : closed ? "is-closed" : null
                )}
              >
                {dayNum}
              </span>
              <span className="hidden min-w-0 flex-col gap-1 sm:flex">
                {entries.slice(0, 2).map((e) => (
                  <EntryPill key={`${e.kind}-${e.id}`} entry={e} />
                ))}
                {entries.length > 2 ? <span className="cp-cal-more">+{entries.length - 2} kayıt</span> : null}
              </span>
              {/* Telefonda yazı yerine nokta */}
              {entries.length > 0 ? (
                <span className="flex justify-center gap-0.5 sm:hidden" aria-hidden>
                  {entries.slice(0, 3).map((e) => (
                    <StatusDot key={`${e.kind}-${e.id}`} tone={entryTone(e)} />
                  ))}
                </span>
              ) : null}
              {price ? (
                <span className={cx("cp-cal-price mt-auto hidden truncate sm:block", price.special && "is-special")}>
                  {money(price.amount, price.currency)}
                  {price.unit ? <span className="cp-cal-unit hidden 2xl:inline">/{price.unit}</span> : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Yan panel ──────────────────────────────────────────────────────────────────────────────

export function EntryCard({
  entry,
  busy = false,
  onRemove,
  bookingLink,
  boatName,
}: {
  entry: Entry;
  busy?: boolean;
  onRemove?: () => void;
  bookingLink: BookingLink;
  /** Birden fazla teknenin kayıtları bir aradaysa gösterilir. */
  boatName?: string;
}) {
  const when = rangeLabel(entry.start, entry.end);
  if (entry.kind === "booking") {
    const b = entry.booking;
    const link = bookingLink(b);
    const tag = BOOKING_TAGS[b.status] ?? { label: "Onaylandı", tone: "success" as const };
    return (
      <div className="cp-cal-entry">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="cp-cal-entry-title cp-truncate">{b.guestName}</p>
            {boatName ? <p className="cp-cal-note mt-1">{boatName}</p> : null}
            <p className="cp-cal-note mt-1">
              {when}
              {hoursLabel(b) ? ` · ${hoursLabel(b)}` : ""}
            </p>
          </div>
          <StatusTag tone={tag.tone}>{tag.label}</StatusTag>
        </div>
        <div className="cp-cal-entry-facts mt-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="users" />
            {b.guestCount} kişi
          </span>
          {b.totalPrice != null ? <span className="cp-cal-strong">{money(b.totalPrice, b.currency)}</span> : null}
        </div>
        <Link href={link.href} className="cp-link mt-3">
          {link.label}
          <Icon name="arrow-right" className="cp-icon--sm" />
        </Link>
      </div>
    );
  }
  if (entry.kind === "test") {
    return (
      <div className="cp-cal-entry">
        <p className="cp-cal-entry-title">Test kaydı · {entry.test.guestName}</p>
        <p className="cp-cal-note mt-1">
          {when}. Eski deneme aracıyla eklenmiş; bu günler misafirlere dolu görünür.
        </p>
        {onRemove ? (
          <button type="button" disabled={busy} onClick={onRemove} className="cp-link cp-cal-danger mt-3">
            <Icon name="x" className="cp-icon--sm" />
            Test kaydını sil
          </button>
        ) : null}
      </div>
    );
  }
  const b = entry.block;
  const timed = isTimeBlock(entry);
  return (
    <div className="cp-cal-entry">
      <div className="flex items-start gap-3">
        <Icon name={timed ? "clock" : "lock"} className="cp-cal-entry-icon" />
        <div className="min-w-0 flex-1">
          <p className="cp-cal-entry-title">
            {timed ? `${b.startTime}–${b.endTime} kapalı` : "Kapalı"}
          </p>
          <p className="cp-cal-note mt-1">{when}</p>
          {b.note ? <p className="cp-cal-note mt-2">“{b.note}”</p> : null}
        </div>
      </div>
      {onRemove ? (
        <Button variant="secondary" size="sm" disabled={busy} onClick={onRemove} className="mt-4">
          {busy ? "Açılıyor…" : entry.start === entry.end ? "Yeniden aç" : `${dayCount(entry.start, entry.end)} günü yeniden aç`}
        </Button>
      ) : null}
    </div>
  );
}

function CloseForm({
  selection,
  hourly,
  timesOnly,
  busy,
  onSubmit,
}: {
  selection: { start: string; end: string };
  hourly: boolean;
  /** Günde saatlik bir tur var: gün bütünüyle kapatılamaz, boş saatleri kapatılabilir. */
  timesOnly: boolean;
  busy: boolean;
  onSubmit: (input: { time: { start: string; end: string } | null }) => void;
}) {
  const single = selection.start === selection.end;
  const [mode, setMode] = useState<"day" | "time">(timesOnly ? "time" : "day");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const timed = hourly && single && mode === "time";
  const badTime = timed && start >= end;
  const days = dayCount(selection.start, selection.end);

  return (
    <div className="space-y-5">
      {hourly && single && !timesOnly ? (
        <div role="radiogroup" aria-label="Ne kadar kapansın?" className="cp-cal-seg grid grid-cols-2 gap-2">
          {(
            [
              ["day", "Tüm gün"],
              ["time", "Belirli saatler"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => setMode(value)}
              className={cx("cp-chip", mode === value && "is-active")}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {timed ? (
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ["Başlangıç", start, setStart],
              ["Bitiş", end, setEnd],
            ] as const
          ).map(([label, value, set]) => (
            <label key={label} className="block">
              <span className="cp-label">{label}</span>
              <Select value={value} onChange={(e) => set(e.target.value)}>
                {(label === "Bitiş" ? [...TIMES.slice(1), "23:59"] : TIMES).map((t) => (
                  <option key={t} value={t}>
                    {t === "23:59" ? "24:00" : t}
                  </option>
                ))}
              </Select>
            </label>
          ))}
          {badTime ? <p className="cp-error col-span-2">Bitiş saati başlangıçtan sonra olmalı.</p> : null}
        </div>
      ) : null}

      <Button
        size="lg"
        block
        disabled={busy || badTime}
        onClick={() => onSubmit({ time: timed ? { start, end } : null })}
      >
        {busy ? "Kaydediliyor…" : timed ? `${start}–${end === "23:59" ? "24:00" : end} arasını kapat` : days > 1 ? `${days} günü kapat` : "Bu günü kapat"}
      </Button>
      <p className="cp-cal-note">Kapattığın zamanlarda misafirler bu tekne için rezervasyon isteği gönderemez.</p>
    </div>
  );
}

function PriceSection({ api, boat, onSaved }: { api: BoatCalendarApi; boat: CalendarBoat; onSaved: (key: string, price: number) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (boat.listingModels.length === 0) return null;

  async function save(key: string, currency: string) {
    const price = Number(value.replace(/\D/g, ""));
    if (!price || price <= 0) {
      setError("Fiyat 0’dan büyük olmalı.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.updateCalendarPrice(boat.id, { listingModelKey: key, price, currency });
      onSaved(key, price);
      setEditing(null);
    } catch (err) {
      setError(isApiError(err) ? err.message : "Fiyat kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h3 className="cp-cal-h">Standart fiyat</h3>
      <p className="cp-cal-text">
        Özel fiyat vermediğin tüm günlerde geçerli. Belirli günlerin fiyatını değiştirmek için takvimden o günleri seç.
      </p>
      {error ? <p className="cp-error mt-2">{error}</p> : null}
      <div className="cp-cal-rows mt-2">
        {boat.listingModels.map((m) => {
          const info = MODEL_INFO[m.key] ?? { label: m.label ?? m.key, unit: "" };
          const p = boat.pricing.find((x) => x.listingModelKey === m.key);
          const currency = p?.currency ?? "TRY";
          const open = editing === m.key;
          return (
            <div key={m.key} className="cp-cal-price-row">
              <div className="flex items-center justify-between gap-3">
                <span className="cp-cal-model">{info.label}</span>
                {open ? null : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(m.key);
                      setValue(p ? String(Math.round(p.price)) : "");
                      setError(null);
                    }}
                    className="cp-cal-price-btn"
                  >
                    {p && p.price > 0 ? money(p.price, currency) : "Fiyat yok"}
                    {info.unit ? <span className="cp-cal-price-unit">/{info.unit}</span> : null}
                    <Icon name="pencil" className="cp-icon--sm cp-cal-subtle" />
                  </button>
                )}
              </div>
              {open ? (
                <div className="mt-3 flex items-center gap-2">
                  <div className="cp-cal-money">
                    <span className="cp-cal-money-prefix">₺</span>
                    <Input
                      autoFocus
                      inputMode="numeric"
                      aria-label={`${info.label} fiyat`}
                      value={value ? Number(value.replace(/\D/g, "") || 0).toLocaleString("tr-TR") : ""}
                      onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void save(m.key, currency);
                        if (e.key === "Escape") setEditing(null);
                      }}
                    />
                  </div>
                  <Button variant="secondary" size="lg" disabled={busy} onClick={() => void save(m.key, currency)}>
                    Kaydet
                  </Button>
                  <Button variant="ghost" size="lg" onClick={() => setEditing(null)}>
                    Vazgeç
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DayPriceForm({
  selection,
  base,
  specials,
  unit,
  busy,
  onSave,
  onReset,
}: {
  selection: { start: string; end: string };
  base: { price: number; currency: string } | null;
  specials: DayPriceDTO[];
  unit: string;
  busy: boolean;
  onSave: (price: number) => void;
  onReset: () => void;
}) {
  const days = dayCount(selection.start, selection.end);
  const uniform = specials.length === days && specials.every((d) => d.price === specials[0]!.price);
  const shown = uniform ? specials[0]!.price : specials.length === 0 ? base?.price ?? 0 : 0;
  const [value, setValue] = useState(shown ? String(Math.round(shown)) : "");
  const currency = base?.currency ?? specials[0]?.currency ?? "TRY";
  const amount = Number(value || 0);
  const tooMany = days > 62;
  const suffix = unit ? `/${unit}` : "";

  return (
    <div>
      <h4 className="cp-cal-h">{days > 1 ? "Bu günlerin fiyatı" : "Bu günün fiyatı"}</h4>
      <p className="cp-cal-text">
        {specials.length === 0
          ? base
            ? `Standart fiyat geçerli: ${money(base.price, currency)}${suffix}. Değiştirirsen yalnızca seçtiğin ${days > 1 ? `${days} gün` : "gün"} değişir.`
            : "Bu günlere özel bir fiyat verebilirsin."
          : uniform
            ? `Özel fiyat: ${money(specials[0]!.price, currency)}${suffix}. Diğer günler etkilenmez.`
            : `${specials.length} gün özel fiyatlı, diğerleri standart fiyatta.`}
      </p>
      {tooMany ? (
        <p className="cp-error mt-3">Fiyat için en fazla 62 gün seçebilirsin.</p>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-2">
            <div className={cx("cp-cal-money", unit && "cp-cal-money--unit")}>
              <span className="cp-cal-money-prefix">₺</span>
              <Input
                inputMode="numeric"
                aria-label="Seçili günlerin fiyatı"
                value={value ? Number(value).toLocaleString("tr-TR") : ""}
                onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="Fiyat"
              />
              {unit ? (
                <span className="cp-cal-money-suffix">{suffix}</span>
              ) : null}
            </div>
            <Button
              variant="secondary"
              size="lg"
              disabled={busy || amount <= 0}
              onClick={() => onSave(amount)}
              className="shrink-0"
            >
              {busy ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
          {specials.length > 0 ? (
            <Button variant="link" disabled={busy} onClick={onReset} className="mt-3">
              Standart fiyata döndür
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

// ─── Bir teknenin takvimi ───────────────────────────────────────────────────────────────────

export function BoatCalendar({
  boat: initialBoat,
  bookings,
  api,
  bookingLink,
  canClose = true,
  canPrice = true,
  specialDays,
  headerSlot,
}: {
  boat: CalendarBoat;
  bookings: CalendarBooking[];
  /** Sabit bir nesne olmalı (her çizimde yeniden üretilirse takvim yeniden yüklenir). */
  api: BoatCalendarApi;
  bookingLink: BookingLink;
  /** Gün kapatıp açabilir mi, fiyat değiştirebilir mi (admin panelinde yetkiye bağlı). */
  canClose?: boolean;
  canPrice?: boolean;
  /** Verilirse takvimin altında özel gün fiyatları açılır (İstanbul tekneleri). */
  specialDays?: { packagePrices: boolean };
  headerSlot?: React.ReactNode;
}) {
  const [boat, setBoat] = useState(initialBoat);
  const today = todayYmd();
  const [cursor, setCursor] = useState(() => {
    const [y, m] = parts(today);
    return { year: y, month: m - 1 };
  });
  const [blocks, setBlocks] = useState<BlockResponseDTO[]>([]);
  const [tests, setTests] = useState<MockReservationDTO[]>([]);
  const [dayPrices, setDayPrices] = useState<DayPriceDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ start: string; end: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => setBoat(initialBoat), [initialBoat]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [b, t, d] = await Promise.all([
        api.listBlocks(boat.id),
        api.listMockReservations(boat.id).catch(() => []),
        api.listDayPrices(boat.id).catch(() => []),
      ]);
      setBlocks(b);
      setTests(t);
      setDayPrices(d);
    } catch (err) {
      setLoadError(isApiError(err) ? err.message : "Takvim yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [api, boat.id]);

  useEffect(() => {
    setSelection(null);
    void load();
  }, [load]);

  const hourly = boat.listingModels.some((m) => m.key === "hourly");
  const primary = boat.listingModels[0];
  const primaryPrice = primary ? boat.pricing.find((p) => p.listingModelKey === primary.key) : undefined;
  const priceKey = primary?.key ?? "";
  const unit = MODEL_INFO[priceKey]?.unit ?? "";
  const dayPriceMap = useMemo(
    () => new Map(dayPrices.filter((d) => d.listingModelKey === priceKey).map((d) => [d.date, d])),
    [dayPrices, priceKey]
  );
  const priceFor = useCallback(
    (day: string) => {
      const special = dayPriceMap.get(day);
      if (special) return { amount: special.price, currency: special.currency, unit, special: true };
      return primaryPrice && primaryPrice.price > 0
        ? { amount: primaryPrice.price, currency: primaryPrice.currency, unit, special: false }
        : null;
    },
    [dayPriceMap, primaryPrice, unit]
  );

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [];
    for (const b of bookings) {
      if (b.boatId !== boat.id) continue;
      if (!isOpenRequest(b) && b.status !== BookingStatus.APPROVED) continue;
      list.push({ kind: "booking", id: b.id, start: dateOnly(b.startDate), end: dateOnly(b.endDate), booking: b });
    }
    for (const b of blocks) list.push({ kind: "block", id: b.id, start: b.startDate, end: b.endDate, block: b });
    for (const t of tests) list.push({ kind: "test", id: t.id, start: t.startDate, end: t.endDate, test: t });
    return list.sort((a, b) => a.start.localeCompare(b.start) || (a.kind === "booking" ? -1 : 1));
  }, [bookings, blocks, tests, boat.id]);

  const entriesByDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    const first = ymd(cursor.year, cursor.month, 1);
    const last = ymd(cursor.year, cursor.month + 1, 0);
    for (const e of entries) {
      let d = e.start < first ? first : e.start;
      const stop = e.end > last ? last : e.end;
      while (d <= stop) {
        const arr = map.get(d) ?? [];
        arr.push(e);
        map.set(d, arr);
        d = addDays(d, 1);
      }
    }
    return map;
  }, [entries, cursor]);

  const inSelection = useMemo(
    () => (selection ? entries.filter((e) => e.start <= selection.end && e.end >= selection.start) : []),
    [entries, selection]
  );
  const upcoming = useMemo(() => entries.filter((e) => e.end >= today).slice(0, 6), [entries, today]);
  const selectionSpecials = useMemo(
    () => (selection ? [...dayPriceMap.values()].filter((d) => d.date >= selection.start && d.date <= selection.end) : []),
    [dayPriceMap, selection]
  );

  async function writeDayPrices(range: { start: string; end: string }, price: number) {
    const saved = await api.setDayPrices(boat.id, {
      listingModelKey: priceKey,
      startDate: range.start,
      endDate: range.end,
      price,
      currency: primaryPrice?.currency ?? "TRY",
    });
    const days = new Set(saved.map((d) => d.date));
    setDayPrices((prev) => [...prev.filter((d) => !(d.listingModelKey === priceKey && days.has(d.date))), ...saved]);
  }

  async function removeDayPrices(range: { start: string; end: string }) {
    await api.clearDayPrices(boat.id, { listingModelKey: priceKey, startDate: range.start, endDate: range.end });
    setDayPrices((prev) => prev.filter((d) => !(d.listingModelKey === priceKey && d.date >= range.start && d.date <= range.end)));
  }

  async function saveDayPrice(price: number) {
    if (!selection || !primary) return;
    setBusy("price");
    setActionError(null);
    try {
      await writeDayPrices(selection, price);
      setNotice("Fiyat yalnızca seçtiğin günler için kaydedildi.");
    } catch (err) {
      setActionError(friendlyError(err, "Fiyat kaydedilemedi."));
    } finally {
      setBusy(null);
    }
  }

  async function resetDayPrice() {
    if (!selection || !primary) return;
    setBusy("price");
    setActionError(null);
    try {
      await removeDayPrices(selection);
      setNotice("Seçtiğin günler standart fiyata döndü.");
    } catch (err) {
      setActionError(friendlyError(err, "İşlem yapılamadı."));
    } finally {
      setBusy(null);
    }
  }

  function pick(day: string) {
    setActionError(null);
    setNotice(null);
    setSelection((s) => {
      if (!s || s.start !== s.end) return { start: day, end: day };
      if (day === s.start) return null;
      return day < s.start ? { start: day, end: s.start } : { start: s.start, end: day };
    });
    // Telefonda panel ızgaranın altında; seçimden sonra oraya kaydır.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  function goTo(day: string) {
    const [y, m] = parts(day);
    setCursor({ year: y, month: m - 1 });
    setSelection({ start: day, end: day });
  }

  function shiftMonth(n: number) {
    setCursor((c) => {
      const d = new Date(Date.UTC(c.year, c.month + n, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });
  }

  /** Kaptan yalnızca kapalı / açık seçer; neden sorulmaz, API'ye varsayılan neden gider. */
  async function closeDays(input: { time: { start: string; end: string } | null }) {
    if (!selection) return;
    setBusy("close");
    setActionError(null);
    try {
      const block = input.time
        ? await api.createBlock(boat.id, {
            boatId: boat.id,
            model: BookingModel.HOURLY,
            reason: BlockReason.MANUAL,
            date: selection.start,
            startTime: input.time.start,
            endTime: input.time.end,
          })
        : await api.createBlock(boat.id, {
            boatId: boat.id,
            model: BookingModel.DAILY,
            reason: BlockReason.MANUAL,
            startDate: selection.start,
            endDate: selection.end,
          });
      setBlocks((prev) => [...prev, block]);
      setNotice(input.time ? "Saatler kapatıldı." : "Günler kapatıldı.");
    } catch (err) {
      setActionError(friendlyError(err, "Kapatılamadı. Lütfen tekrar dene."));
    } finally {
      setBusy(null);
    }
  }

  async function removeEntry(entry: Entry) {
    setBusy(entry.id);
    setActionError(null);
    try {
      if (entry.kind === "block") {
        await api.deleteBlock(entry.id);
        setBlocks((prev) => prev.filter((b) => b.id !== entry.id));
        setNotice("Yeniden açıldı.");
      } else if (entry.kind === "test") {
        await api.deleteMockReservation(entry.id);
        setTests((prev) => prev.filter((t) => t.id !== entry.id));
        setNotice("Test kaydı silindi.");
      }
    } catch (err) {
      setActionError(friendlyError(err, "İşlem yapılamadı."));
    } finally {
      setBusy(null);
    }
  }

  const fullyTaken = inSelection.some(fillsDay);
  const pastInSelection = !!selection && selection.start < today;

  return (
    <div ref={topRef} className="cp-cal-top space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="cp-cal-month">
            {MONTHS[cursor.month]} {cursor.year}
          </h2>
          <Button variant="secondary" size="icon" aria-label="Önceki ay" onClick={() => shiftMonth(-1)}>
            <Icon name="chevron-left" />
          </Button>
          <Button variant="secondary" size="icon" aria-label="Sonraki ay" onClick={() => shiftMonth(1)}>
            <Icon name="chevron-right" />
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              const [y, m] = parts(today);
              setCursor({ year: y, month: m - 1 });
            }}
            className="ml-1"
          >
            Bugün
          </Button>
        </div>
        {headerSlot}
      </div>

      {boat.status !== "ACTIVE" ? (
        <Alert variant="info">
          Bu ilan henüz yayında değil ({STATUS_LABELS[boat.status] ?? boat.status}). Şimdi kapattığın günler, ilan yayına girdiğinde misafirlere kapalı görünür.
        </Alert>
      ) : null}

      <div className="cp-cal-body">
        <div className="min-w-0">
          {loading ? (
            <Skeleton className="cp-cal-skeleton" />
          ) : loadError ? (
            <Alert variant="danger">{loadError}</Alert>
          ) : (
            <MonthGrid year={cursor.year} month={cursor.month} today={today} entriesByDay={entriesByDay} selection={selection} priceFor={priceFor} onPick={pick} />
          )}
          <div className="cp-cal-legend">
            <span>
              <span className="cp-cal-swatch cp-cal-swatch--open" aria-hidden />
              Açık
            </span>
            <span>
              <span className="cp-cal-swatch cp-cal-swatch--closed" aria-hidden />
              Kapalı
            </span>
            <span>
              <span className="cp-cal-swatch cp-cal-swatch--approved" aria-hidden />
              Rezervasyon
            </span>
            <span>
              <span className="cp-cal-swatch cp-cal-swatch--pending" aria-hidden />
              Onay bekleyen talep
            </span>
            <span>
              <span className="cp-cal-swatch cp-cal-swatch--special" aria-hidden />
              Özel fiyatlı gün
            </span>
          </div>
        </div>

        <aside ref={panelRef} className="cp-cal-panel space-y-6">
          {notice ? (
            <Alert variant="success" role="status">
              {notice}
            </Alert>
          ) : null}
          {actionError ? <Alert variant="danger">{actionError}</Alert> : null}

          {selection ? (
            <section>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="cp-section-title">{rangeLabel(selection.start, selection.end)}</h3>
                  <p className="cp-cal-note mt-1">
                    {selection.start === selection.end
                      ? "Birden fazla gün için başka bir güne de tıkla."
                      : `${dayCount(selection.start, selection.end)} gün seçili`}
                  </p>
                </div>
                <button type="button" aria-label="Seçimi kaldır" onClick={() => setSelection(null)} className="cp-icon-btn shrink-0">
                  <Icon name="x" />
                </button>
              </div>

              {inSelection.length > 0 ? (
                <div className="mt-2">
                  {inSelection.map((e) => (
                    <EntryCard key={`${e.kind}-${e.id}`} entry={e} busy={busy === e.id} bookingLink={bookingLink} onRemove={e.kind === "booking" || !canClose ? undefined : () => void removeEntry(e)} />
                  ))}
                </div>
              ) : null}

              {pastInSelection || !canClose ? null : fullyTaken || (selection.start !== selection.end && inSelection.some((e) => e.kind === "booking")) ? (
                inSelection.every((e) => e.kind === "block") ? null : (
                <p className="cp-cal-note mt-4">
                  Seçtiğin günlerde dolu bir kayıt var. Yeni bir kapatma için yalnızca boş günleri seç.
                </p>
                )
              ) : (
                <div className="cp-cal-divided">
                  <h4 className="cp-cal-h mb-4">
                    {inSelection.length > 0 ? "Başka saatleri de kapat" : selection.start === selection.end ? "Bu günü kapat" : "Bu günleri kapat"}
                  </h4>
                  <CloseForm key={`${selection.start}-${selection.end}`} selection={selection} hourly={hourly} timesOnly={inSelection.some((e) => e.kind === "booking")} busy={busy === "close"} onSubmit={(i) => void closeDays(i)} />
                </div>
              )}

              {pastInSelection || !primary || !canPrice ? null : (
                <div className="cp-cal-divided">
                  <DayPriceForm
                    key={`${selection.start}-${selection.end}-${selectionSpecials.map((d) => d.price).join(",")}`}
                    selection={selection}
                    base={primaryPrice && primaryPrice.price > 0 ? { price: primaryPrice.price, currency: primaryPrice.currency } : null}
                    specials={selectionSpecials}
                    unit={unit}
                    busy={busy === "price"}
                    onSave={(price) => void saveDayPrice(price)}
                    onReset={() => void resetDayPrice()}
                  />
                </div>
              )}
            </section>
          ) : (
            <>
              <section>
                <h3 className="cp-cal-h">Günleri yönet</h3>
                <p className="cp-cal-text">
                  Takvimde bir güne tıkla: rezervasyonları gör, günü kapat ya da yeniden aç. Birden fazla gün için başlangıç ve bitiş gününe tıkla.
                </p>
              </section>
              <section>
                <h3 className="cp-cal-h">Yaklaşanlar</h3>
                {upcoming.length === 0 ? (
                  <p className="cp-cal-text">Önümüzdeki günlerde rezervasyon ya da kapatma yok.</p>
                ) : (
                  <ul className="cp-list mt-2">
                    {upcoming.map((e) => (
                      <li key={`${e.kind}-${e.id}`}>
                        <button type="button" onClick={() => goTo(e.start < today ? today : e.start)} className="cp-cal-up">
                          <StatusDot tone={entryTone(e)} />
                          <span className="min-w-0 flex-1">
                            <span className="cp-cal-up-name cp-truncate">
                              {e.kind === "booking"
                                ? e.booking.guestName
                                : e.kind === "test"
                                  ? "Test kaydı"
                                  : isTimeBlock(e)
                                    ? `${e.block.startTime}–${e.block.endTime} kapalı`
                                    : "Kapalı"}
                            </span>
                            <span className="cp-cal-up-when">{rangeLabel(e.start, e.end)}</span>
                          </span>
                          <Icon name="chevron-right" className="cp-icon--sm cp-cal-subtle" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {canPrice ? <div className="cp-cal-divided">
            <PriceSection
              api={api}
              boat={boat}
              onSaved={(key, value) =>
                setBoat((b) => ({
                  ...b,
                  pricing: b.pricing.some((p) => p.listingModelKey === key)
                    ? b.pricing.map((p) => (p.listingModelKey === key ? { ...p, price: value } : p))
                    : [...b.pricing, { listingModelKey: key, price: value, currency: "TRY" } ],
                }))
              }
            />
            {specialDays && primary ? (
              <Button
                variant="link"
                className="mt-2"
                onClick={() => document.getElementById("ozel-gunler")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              >
                Özel günlere fiyat ver
              </Button>
            ) : null}
          </div> : null}
        </aside>
      </div>

      {specialDays && canPrice && primary && !loading && !loadError ? (
        <SpecialDayPrices
          today={today}
          prices={dayPriceMap}
          unit={unit}
          packagePrices={specialDays.packagePrices}
          onShow={(day) => {
            goTo(day);
            topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          onSave={writeDayPrices}
          onReset={removeDayPrices}
        />
      ) : null}
    </div>
  );
}

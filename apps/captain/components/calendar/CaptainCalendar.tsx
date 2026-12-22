"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Icon, Input, Select, Skeleton, StatusDot, StatusTag, type Tone } from "../ds";
import {
  BlockReason,
  BookingModel,
  BookingStatus,
  type BlockResponseDTO,
  type BookingDTO,
  type DayPriceDTO,
  type MockReservationDTO,
} from "@ahoy/shared";
import { api, ApiError } from "../../lib/api";
import { STATUS_LABELS } from "../../lib/onboarding";
import type { BoatListItem, SerializedBoat } from "../../lib/types";

const cx = (...p: (string | false | null | undefined)[]) => p.filter(Boolean).join(" ");

// ─── Tarih yardımcıları (hepsi "YYYY-MM-DD" metinleri üzerinde, saat dilimi kaymasız) ──────────

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const WEEKDAYS_LONG = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m, d));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};
function todayYmd(): string {
  const n = new Date();
  return ymd(n.getFullYear(), n.getMonth(), n.getDate());
}
const parts = (s: string) => s.split("-").map(Number) as [number, number, number];
const addDays = (s: string, n: number) => {
  const [y, m, d] = parts(s);
  return ymd(y, m - 1, d + n);
};
const dayCount = (a: string, b: string) => {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000) + 1;
};
/** 0 = Pazartesi */
const weekdayIndex = (s: string) => {
  const [y, m, d] = parts(s);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};
const dayLabel = (s: string) => {
  const [, m, d] = parts(s);
  return `${d} ${MONTHS[m - 1]}`;
};
function rangeLabel(start: string, end: string): string {
  if (start === end) return `${dayLabel(start)} ${WEEKDAYS_LONG[weekdayIndex(start)]}`;
  const [, m1, d1] = parts(start);
  const [, m2, d2] = parts(end);
  return m1 === m2 ? `${d1}–${d2} ${MONTHS[m2 - 1]}` : `${dayLabel(start)} – ${dayLabel(end)}`;
}
const dateOnly = (v: string | Date) => (typeof v === "string" ? v.slice(0, 10) : v.toISOString().slice(0, 10));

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

const REASONS: { value: BlockReason; label: string }[] = [
  { value: BlockReason.MANUAL, label: "Müsait değilim" },
  { value: BlockReason.MAINTENANCE, label: "Bakım" },
  { value: BlockReason.OWNER_USE, label: "Kendi kullanımım" },
  { value: BlockReason.OTHER, label: "Diğer" },
];
const REASON_LABEL = Object.fromEntries(REASONS.map((r) => [r.value, r.label])) as Record<string, string>;

type Entry =
  | { kind: "booking"; id: string; start: string; end: string; booking: BookingDTO }
  | { kind: "block"; id: string; start: string; end: string; block: BlockResponseDTO }
  | { kind: "test"; id: string; start: string; end: string; test: MockReservationDTO };

/** Saat aralığı olan blok: günü tümüyle kapatmaz. */
const isTimeBlock = (e: Entry) => e.kind === "block" && !!e.block.startTime && !!e.block.endTime;
/** Günü tümüyle dolduran kayıt (rezervasyon, tam gün kapatma, test kaydı). */
const fillsDay = (e: Entry) => !isTimeBlock(e);

const TIMES = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? "30" : "00"}`);

function friendlyError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return "Seçtiğin zamanda zaten bir rezervasyon ya da kapatma var. Önce onu aç ya da başka bir zaman seç.";
    if (/past/i.test(err.message)) return "Geçmiş günler kapatılamaz.";
    if (/startTime must be before|Bitiş saati/i.test(err.message)) return "Bitiş saati başlangıçtan sonra olmalı.";
    return err.message;
  }
  return fallback;
}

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

// ─── Ay ızgarası ────────────────────────────────────────────────────────────────────────────

function EntryPill({ entry }: { entry: Entry }) {
  if (entry.kind === "booking") {
    const pending = entry.booking.status === BookingStatus.PENDING;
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
  return <span className="cp-cal-pill cp-cal-pill--closed">{REASON_LABEL[entry.block.reason] ?? "Kapalı"}</span>;
}

/** Telefonda gün içindeki yazı yerine nokta: işaretlerle aynı tonlar. */
function entryTone(e: Entry): Tone {
  return e.kind === "booking" ? (e.booking.status === BookingStatus.PENDING ? "warning" : "success") : "neutral";
}

function MonthGrid({
  year,
  month,
  today,
  entriesByDay,
  selection,
  priceFor,
  onPick,
}: {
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
          const taken = entries.some((e) => e.kind !== "block");
          const selected = !!selection && day >= selection.start && day <= selection.end;
          const dayNum = parts(day)[2];
          return (
            <button
              key={day}
              type="button"
              disabled={past}
              onClick={() => onPick(day)}
              aria-pressed={selected}
              aria-label={`${dayLabel(day)}${closed ? ", kapalı" : taken ? ", dolu" : ""}`}
              className={cx("cp-cal-day", closed && !past && "is-closed", selected && "is-selected")}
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
              {(() => {
                const price = !past && !closed && !taken ? priceFor(day) : null;
                if (!price) return null;
                return (
                  <span className={cx("cp-cal-price mt-auto hidden truncate sm:block", price.special && "is-special")}>
                    {money(price.amount, price.currency)}
                    {price.unit ? <span className="cp-cal-unit hidden 2xl:inline">/{price.unit}</span> : null}
                  </span>
                );
              })()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Yan panel ──────────────────────────────────────────────────────────────────────────────

function EntryCard({ entry, busy, onRemove }: { entry: Entry; busy: boolean; onRemove?: () => void }) {
  const when = rangeLabel(entry.start, entry.end);
  if (entry.kind === "booking") {
    const b = entry.booking;
    const pending = b.status === BookingStatus.PENDING;
    return (
      <div className="cp-cal-entry">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="cp-cal-entry-title cp-truncate">{b.guestName}</p>
            <p className="cp-cal-note mt-1">
              {when}
              {b.startTime && b.endTime ? ` · ${b.startTime}–${b.endTime}` : ""}
            </p>
          </div>
          <StatusTag tone={pending ? "warning" : "success"}>
            {pending ? "Onay bekliyor" : "Onaylandı"}
          </StatusTag>
        </div>
        <div className="cp-cal-entry-facts mt-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="users" />
            {b.guestCount} kişi
          </span>
          {b.totalPrice != null ? <span className="cp-cal-strong">{money(b.totalPrice, b.currency)}</span> : null}
        </div>
        <Link href="/bookings" className="cp-link mt-3">
          {pending ? "Talebi yanıtla" : "Rezervasyona git"}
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
            {timed ? `${b.startTime}–${b.endTime} kapalı` : "Kapalı"} · {REASON_LABEL[b.reason] ?? "Kapalı"}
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
  busy,
  onSubmit,
}: {
  selection: { start: string; end: string };
  hourly: boolean;
  busy: boolean;
  onSubmit: (input: { reason: BlockReason; note: string; time: { start: string; end: string } | null }) => void;
}) {
  const single = selection.start === selection.end;
  const [mode, setMode] = useState<"day" | "time">("day");
  const [reason, setReason] = useState<BlockReason>(BlockReason.MANUAL);
  const [note, setNote] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const timed = hourly && single && mode === "time";
  const badTime = timed && start >= end;
  const days = dayCount(selection.start, selection.end);

  return (
    <div className="space-y-5">
      {hourly && single ? (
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

      <div>
        <p className="cp-label">Neden?</p>
        <div className="cp-chips">
          {REASONS.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={reason === r.value}
              onClick={() => setReason(r.value)}
              className="cp-chip"
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="cp-label">Not (yalnızca sen görürsün)</span>
        <Input
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Örn. telefonla gelen rezervasyon"
        />
      </label>

      <Button
        size="lg"
        block
        disabled={busy || badTime}
        onClick={() => onSubmit({ reason, note: note.trim(), time: timed ? { start, end } : null })}
      >
        {busy ? "Kaydediliyor…" : timed ? `${start}–${end === "23:59" ? "24:00" : end} arasını kapat` : days > 1 ? `${days} günü kapat` : "Bu günü kapat"}
      </Button>
      <p className="cp-cal-note">Kapattığın zamanlarda misafirler bu tekne için rezervasyon isteği gönderemez.</p>
    </div>
  );
}

function PriceSection({ boat, onSaved }: { boat: SerializedBoat; onSaved: (key: string, price: number) => void }) {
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
      setError(err instanceof ApiError ? err.message : "Fiyat kaydedilemedi.");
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
  headerSlot,
}: {
  boat: SerializedBoat;
  bookings: BookingDTO[];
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
      setLoadError(err instanceof ApiError ? err.message : "Takvim yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [boat.id]);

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
      if (b.status !== BookingStatus.PENDING && b.status !== BookingStatus.APPROVED) continue;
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

  async function saveDayPrice(price: number) {
    if (!selection || !primary) return;
    setBusy("price");
    setActionError(null);
    try {
      const saved = await api.setDayPrices(boat.id, {
        listingModelKey: primary.key,
        startDate: selection.start,
        endDate: selection.end,
        price,
        currency: primaryPrice?.currency ?? "TRY",
      });
      const days = new Set(saved.map((d) => d.date));
      setDayPrices((prev) => [...prev.filter((d) => !(d.listingModelKey === primary.key && days.has(d.date))), ...saved]);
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
      await api.clearDayPrices(boat.id, { listingModelKey: primary.key, startDate: selection.start, endDate: selection.end });
      setDayPrices((prev) =>
        prev.filter((d) => !(d.listingModelKey === primary.key && d.date >= selection.start && d.date <= selection.end))
      );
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

  async function closeDays(input: { reason: BlockReason; note: string; time: { start: string; end: string } | null }) {
    if (!selection) return;
    setBusy("close");
    setActionError(null);
    try {
      const block = input.time
        ? await api.createBlock(boat.id, {
            boatId: boat.id,
            model: BookingModel.HOURLY,
            reason: input.reason,
            note: input.note || undefined,
            date: selection.start,
            startTime: input.time.start,
            endTime: input.time.end,
          })
        : await api.createBlock(boat.id, {
            boatId: boat.id,
            model: BookingModel.DAILY,
            reason: input.reason,
            note: input.note || undefined,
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
    <div className="space-y-5">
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
          Bu ilan henüz yayında değil ({STATUS_LABELS[boat.status].toLocaleLowerCase("tr-TR")}). Şimdi kapattığın günler, ilan yayına girdiğinde misafirlere kapalı görünür.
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
              <span className="cp-cal-legend-price" aria-hidden>₺</span>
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
                    <EntryCard key={`${e.kind}-${e.id}`} entry={e} busy={busy === e.id} onRemove={e.kind === "booking" ? undefined : () => void removeEntry(e)} />
                  ))}
                </div>
              ) : null}

              {pastInSelection ? null : fullyTaken ? (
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
                  <CloseForm key={`${selection.start}-${selection.end}`} selection={selection} hourly={hourly} busy={busy === "close"} onSubmit={(i) => void closeDays(i)} />
                </div>
              )}

              {pastInSelection || !primary ? null : (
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
                                    : `Kapalı · ${REASON_LABEL[e.block.reason] ?? ""}`}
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

          <div className="cp-cal-divided">
            <PriceSection
              boat={boat}
              onSaved={(key, value) =>
                setBoat((b) => ({
                  ...b,
                  pricing: b.pricing.some((p) => p.listingModelKey === key)
                    ? b.pricing.map((p) => (p.listingModelKey === key ? { ...p, price: value } : p))
                    : [...b.pricing, { listingModelKey: key, price: value, currency: "TRY" } as SerializedBoat["pricing"][number]],
                }))
              }
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

// ─── Sayfa içeriği: tekne seçimi + veriler ──────────────────────────────────────────────────

/** Varsayılan tekne: adresteki ?boat=, yoksa yayındaki ilk tekne, yoksa ilk tekne. */
function defaultBoatId(boats: BoatListItem[]): string {
  const wanted = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("boat") : null;
  if (wanted && boats.some((b) => b.id === wanted)) return wanted;
  const order = ["ACTIVE", "PENDING_REVIEW", "DRAFT", "REJECTED", "SUSPENDED"];
  return [...boats].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))[0]?.id ?? "";
}

export function CaptainCalendar({ boats }: { boats: BoatListItem[] }) {
  const [boatId, setBoatId] = useState(() => defaultBoatId(boats));
  const [boat, setBoat] = useState<SerializedBoat | null>(null);
  const [boatError, setBoatError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<BookingDTO[]>([]);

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
    url.searchParams.set("boat", boatId);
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
          <BoatCalendar key={boat.id} boat={boat} bookings={bookings} />
        )}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  FontAwesomeIcon,
  Skeleton,
  cn,
  faAnchor,
  faArrowRight,
  faCheck,
  faChevronLeft,
  faChevronRight,
  faClock,
  faLock,
  faPenToSquare,
  faTrash,
  faUsers,
  faXmark,
} from "@ahoy/ui";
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

function BoatThumb({ boat, size = 40 }: { boat: BoatListItem; size?: number }) {
  const src = cover(boat);
  const [broken, setBroken] = useState(false);
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-[#EEF3F8] text-gray-400" style={{ width: size, height: size }}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <FontAwesomeIcon icon={faAnchor} className="text-[14px]" aria-hidden />
      )}
    </span>
  );
}

const STATUS_DOT: Record<string, string> = {
  ACTIVE: "bg-success-500",
  PENDING_REVIEW: "bg-amber-400",
  DRAFT: "bg-gray-400",
  REJECTED: "bg-danger-500",
  SUSPENDED: "bg-danger-500",
};

/** Takvimin yanında sürekli görünen tekne listesi (telefonda yatay kaydırılır). */
function BoatRail({ boats, value, onChange }: { boats: BoatListItem[]; value: string; onChange: (id: string) => void }) {
  return (
    <nav aria-label="Tekneler" className="min-w-0 xl:sticky xl:top-24">
      <p className="mb-2.5 px-1 text-[13px] font-semibold uppercase tracking-wide text-gray-500">Teknelerin ({boats.length})</p>
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 xl:mx-0 xl:max-h-[calc(100vh-150px)] xl:flex-col xl:overflow-y-auto xl:overflow-x-visible xl:px-0 xl:pb-0">
        {boats.map((b) => {
          const on = b.id === value;
          return (
            <li key={b.id} className="shrink-0 xl:shrink">
              <button
                type="button"
                aria-current={on ? "true" : undefined}
                onClick={() => onChange(b.id)}
                className={cn(
                  "flex w-[230px] items-center gap-3 rounded-2xl border p-2 pr-3 text-left transition xl:w-full",
                  on ? "border-ink bg-white shadow-sm" : "border-gray-200 bg-white/70 hover:border-gray-400 hover:bg-white"
                )}
              >
                <BoatThumb boat={b} size={44} />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-[14px] text-ink", on ? "font-bold" : "font-semibold")}>
                    {b.title || "İsimsiz taslak"}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-gray-500">
                    <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[b.status])} aria-hidden />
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
      <span
        className={cn(
          "block truncate rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold leading-tight",
          pending ? "bg-amber-100 text-amber-800" : "bg-brand-500 text-white"
        )}
      >
        {entry.booking.startTime ? <span className="font-medium opacity-80">{entry.booking.startTime} </span> : null}
        {shortName(entry.booking.guestName)}
      </span>
    );
  }
  if (entry.kind === "test") {
    return <span className="block truncate rounded-md bg-violet-100 px-1.5 py-0.5 text-[11.5px] font-semibold leading-tight text-violet-700">Test kaydı</span>;
  }
  if (isTimeBlock(entry)) {
    return (
      <span className="block truncate rounded-md bg-gray-200 px-1.5 py-0.5 text-[11.5px] font-semibold leading-tight text-gray-700">
        {entry.block.startTime}–{entry.block.endTime}
      </span>
    );
  }
  return <span className="block truncate text-[11.5px] font-semibold leading-tight text-gray-500">{REASON_LABEL[entry.block.reason] ?? "Kapalı"}</span>;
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
      <div className="grid grid-cols-7 border-b border-gray-200 pb-2">
        {WEEKDAYS.map((d) => (
          <div key={d} className="text-center text-[12.5px] font-semibold text-gray-500">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day) => {
          const inMonth = parts(day)[1] === month + 1;
          if (!inMonth) return <div key={day} className="min-h-[64px] border-b border-r border-gray-100 sm:min-h-[104px]" aria-hidden />;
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
              className={cn(
                "relative flex min-h-[64px] flex-col items-stretch gap-1 border-b border-r border-gray-100 p-1.5 text-left transition sm:min-h-[104px] sm:p-2",
                past ? "cursor-default bg-gray-50/60" : "hover:bg-gray-50",
                closed && !past && "bg-[repeating-linear-gradient(135deg,#F3F4F6_0,#F3F4F6_6px,#FFFFFF_6px,#FFFFFF_12px)]",
                selected && "z-10 bg-brand-50 shadow-[inset_0_0_0_2px_#222830] hover:bg-brand-50"
              )}
            >
              <span
                className={cn(
                  "mx-auto grid h-7 w-7 place-items-center rounded-full text-[13.5px] font-semibold sm:mx-0",
                  day === today ? "bg-ink text-white" : past ? "text-gray-300" : closed ? "text-gray-400 line-through" : "text-ink"
                )}
              >
                {dayNum}
              </span>
              <span className="hidden min-w-0 flex-col gap-1 sm:flex">
                {entries.slice(0, 2).map((e) => (
                  <EntryPill key={`${e.kind}-${e.id}`} entry={e} />
                ))}
                {entries.length > 2 ? <span className="text-[11px] font-semibold text-gray-500">+{entries.length - 2} kayıt</span> : null}
              </span>
              {/* Telefonda yazı yerine renkli nokta */}
              {entries.length > 0 ? (
                <span className="flex justify-center gap-0.5 sm:hidden" aria-hidden>
                  {entries.slice(0, 3).map((e) => (
                    <span
                      key={`${e.kind}-${e.id}`}
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        e.kind === "booking" ? (e.booking.status === BookingStatus.PENDING ? "bg-amber-500" : "bg-brand-500") : e.kind === "test" ? "bg-violet-400" : "bg-gray-400"
                      )}
                    />
                  ))}
                </span>
              ) : null}
              {(() => {
                const price = !past && !closed && !taken ? priceFor(day) : null;
                if (!price) return null;
                return (
                  <span
                    className={cn(
                      "mt-auto hidden truncate text-[12px] sm:block",
                      price.special ? "font-bold text-accent-700" : "font-medium text-gray-500"
                    )}
                  >
                    {money(price.amount, price.currency)}
                    {price.unit ? <span className={cn("hidden 2xl:inline", price.special ? "text-accent-600" : "text-gray-400")}>/{price.unit}</span> : null}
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
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-ink">{b.guestName}</p>
            <p className="mt-0.5 text-[13px] text-gray-500">
              {when}
              {b.startTime && b.endTime ? ` · ${b.startTime}–${b.endTime}` : ""}
            </p>
          </div>
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold", pending ? "bg-amber-100 text-amber-800" : "bg-brand-50 text-brand-600")}>
            {pending ? "Onay bekliyor" : "Onaylandı"}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between text-[13px] text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <FontAwesomeIcon icon={faUsers} className="text-[12px] text-gray-400" aria-hidden />
            {b.guestCount} kişi
          </span>
          {b.totalPrice != null ? <span className="font-semibold text-ink">{money(b.totalPrice, b.currency)}</span> : null}
        </div>
        <Link href="/bookings" className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ink underline-offset-4 hover:underline">
          {pending ? "Talebi yanıtla" : "Rezervasyona git"}
          <FontAwesomeIcon icon={faArrowRight} className="text-[11px]" aria-hidden />
        </Link>
      </div>
    );
  }
  if (entry.kind === "test") {
    return (
      <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
        <p className="text-[14.5px] font-semibold text-ink">Test kaydı · {entry.test.guestName}</p>
        <p className="mt-0.5 text-[13px] text-gray-600">
          {when}. Eski deneme aracıyla eklenmiş; bu günler misafirlere dolu görünür.
        </p>
        {onRemove ? (
          <button type="button" disabled={busy} onClick={onRemove} className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-danger-600 hover:underline disabled:opacity-50">
            <FontAwesomeIcon icon={faTrash} className="text-[12px]" aria-hidden />
            Test kaydını sil
          </button>
        ) : null}
      </div>
    );
  }
  const b = entry.block;
  const timed = isTimeBlock(entry);
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-500">
          <FontAwesomeIcon icon={timed ? faClock : faLock} className="text-[12px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-semibold text-ink">
            {timed ? `${b.startTime}–${b.endTime} kapalı` : "Kapalı"} · {REASON_LABEL[b.reason] ?? "Kapalı"}
          </p>
          <p className="mt-0.5 text-[13px] text-gray-500">{when}</p>
          {b.note ? <p className="mt-1.5 text-[13px] text-gray-600">“{b.note}”</p> : null}
        </div>
      </div>
      {onRemove ? (
        <button
          type="button"
          disabled={busy}
          onClick={onRemove}
          className="mt-3 inline-flex h-9 items-center rounded-full border border-gray-300 px-4 text-[13.5px] font-semibold text-ink transition hover:border-ink disabled:opacity-50"
        >
          {busy ? "Açılıyor…" : entry.start === entry.end ? "Yeniden aç" : `${dayCount(entry.start, entry.end)} günü yeniden aç`}
        </button>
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
        <div role="radiogroup" aria-label="Ne kadar kapansın?" className="grid grid-cols-2 gap-1 rounded-full bg-gray-100 p-1">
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
              className={cn("h-10 rounded-full text-[14px] font-semibold transition", mode === value ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink")}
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
              <span className="mb-1.5 block text-[13px] font-semibold text-gray-600">{label}</span>
              <select
                value={value}
                onChange={(e) => set(e.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-[15px] font-semibold text-ink focus:border-ink focus:outline-none"
              >
                {(label === "Bitiş" ? [...TIMES.slice(1), "23:59"] : TIMES).map((t) => (
                  <option key={t} value={t}>
                    {t === "23:59" ? "24:00" : t}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {badTime ? <p className="col-span-2 text-[13px] font-medium text-danger-600">Bitiş saati başlangıçtan sonra olmalı.</p> : null}
        </div>
      ) : null}

      <div>
        <p className="mb-2 text-[13px] font-semibold text-gray-600">Neden?</p>
        <div className="flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={reason === r.value}
              onClick={() => setReason(r.value)}
              className={cn(
                "h-9 rounded-full border px-3.5 text-[13.5px] font-semibold transition",
                reason === r.value ? "border-ink bg-ink text-white" : "border-gray-300 bg-white text-ink hover:border-ink"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold text-gray-600">Not (yalnızca sen görürsün)</span>
        <input
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Örn. telefonla gelen rezervasyon"
          className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-[14.5px] text-ink placeholder:text-gray-400 focus:border-ink focus:outline-none"
        />
      </label>

      <button
        type="button"
        disabled={busy || badTime}
        onClick={() => onSubmit({ reason, note: note.trim(), time: timed ? { start, end } : null })}
        className="flex h-12 w-full items-center justify-center rounded-full bg-brand-500 text-[15px] font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
      >
        {busy ? "Kaydediliyor…" : timed ? `${start}–${end === "23:59" ? "24:00" : end} arasını kapat` : days > 1 ? `${days} günü kapat` : "Bu günü kapat"}
      </button>
      <p className="text-[12.5px] leading-relaxed text-gray-500">Kapattığın zamanlarda misafirler bu tekne için rezervasyon isteği gönderemez.</p>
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
      <h3 className="text-[16px] font-bold text-ink">Standart fiyat</h3>
      <p className="mt-0.5 text-[13px] text-gray-500">
        Özel fiyat vermediğin tüm günlerde geçerli. Belirli günlerin fiyatını değiştirmek için takvimden o günleri seç.
      </p>
      {error ? <p className="mt-2 text-[13px] font-medium text-danger-600">{error}</p> : null}
      <div className="mt-3 divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
        {boat.listingModels.map((m) => {
          const info = MODEL_INFO[m.key] ?? { label: m.label ?? m.key, unit: "" };
          const p = boat.pricing.find((x) => x.listingModelKey === m.key);
          const currency = p?.currency ?? "TRY";
          const open = editing === m.key;
          return (
            <div key={m.key} className="px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[14px] font-medium text-gray-600">{info.label}</span>
                {open ? null : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(m.key);
                      setValue(p ? String(Math.round(p.price)) : "");
                      setError(null);
                    }}
                    className="inline-flex items-center gap-2 text-[15px] font-bold text-ink hover:underline"
                  >
                    {p && p.price > 0 ? money(p.price, currency) : "Fiyat yok"}
                    {info.unit ? <span className="text-[13px] font-medium text-gray-500">/{info.unit}</span> : null}
                    <FontAwesomeIcon icon={faPenToSquare} className="text-[12px] text-gray-400" aria-hidden />
                  </button>
                )}
              </div>
              {open ? (
                <div className="mt-2 flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-gray-500">₺</span>
                    <input
                      autoFocus
                      inputMode="numeric"
                      aria-label={`${info.label} fiyat`}
                      value={value ? Number(value.replace(/\D/g, "") || 0).toLocaleString("tr-TR") : ""}
                      onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void save(m.key, currency);
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="h-11 w-full rounded-xl border border-gray-300 pl-7 pr-3 text-[15px] font-semibold text-ink focus:border-ink focus:outline-none"
                    />
                  </div>
                  <button type="button" disabled={busy} onClick={() => void save(m.key, currency)} className="h-11 rounded-full bg-brand-500 px-4 text-[14px] font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
                    Kaydet
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="h-11 rounded-full px-3 text-[14px] font-semibold text-gray-600 hover:text-ink">
                    Vazgeç
                  </button>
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
      <h4 className="text-[15px] font-bold text-ink">{days > 1 ? "Bu günlerin fiyatı" : "Bu günün fiyatı"}</h4>
      <p className="mt-1 text-[13px] text-gray-500">
        {specials.length === 0
          ? base
            ? `Standart fiyat geçerli: ${money(base.price, currency)}${suffix}. Değiştirirsen yalnızca seçtiğin ${days > 1 ? `${days} gün` : "gün"} değişir.`
            : "Bu günlere özel bir fiyat verebilirsin."
          : uniform
            ? `Özel fiyat: ${money(specials[0]!.price, currency)}${suffix}. Diğer günler etkilenmez.`
            : `${specials.length} gün özel fiyatlı, diğerleri standart fiyatta.`}
      </p>
      {tooMany ? (
        <p className="mt-3 text-[13px] font-medium text-danger-600">Fiyat için en fazla 62 gün seçebilirsin.</p>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-gray-500">₺</span>
              <input
                inputMode="numeric"
                aria-label="Seçili günlerin fiyatı"
                value={value ? Number(value).toLocaleString("tr-TR") : ""}
                onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="Fiyat"
                className="h-11 w-full rounded-xl border border-gray-300 pl-7 pr-14 text-[15px] font-semibold text-ink focus:border-ink focus:outline-none"
              />
              {unit ? (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-gray-500">{suffix}</span>
              ) : null}
            </div>
            <button
              type="button"
              disabled={busy || amount <= 0}
              onClick={() => onSave(amount)}
              className="h-11 shrink-0 rounded-full bg-brand-500 px-4 text-[14px] font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
            >
              {busy ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
          {specials.length > 0 ? (
            <button type="button" disabled={busy} onClick={onReset} className="mt-2 text-[13.5px] font-semibold text-ink underline-offset-4 hover:underline disabled:opacity-50">
              Standart fiyata döndür
            </button>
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
          <h2 className="min-w-[150px] text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">
            {MONTHS[cursor.month]} {cursor.year}
          </h2>
          <button type="button" aria-label="Önceki ay" onClick={() => shiftMonth(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-gray-300 bg-white text-ink transition hover:border-ink">
            <FontAwesomeIcon icon={faChevronLeft} className="text-[12px]" aria-hidden />
          </button>
          <button type="button" aria-label="Sonraki ay" onClick={() => shiftMonth(1)} className="grid h-10 w-10 place-items-center rounded-full border border-gray-300 bg-white text-ink transition hover:border-ink">
            <FontAwesomeIcon icon={faChevronRight} className="text-[12px]" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => {
              const [y, m] = parts(today);
              setCursor({ year: y, month: m - 1 });
            }}
            className="ml-1 h-10 rounded-full border border-gray-300 bg-white px-4 text-[14px] font-semibold text-ink transition hover:border-ink"
          >
            Bugün
          </button>
        </div>
        {headerSlot}
      </div>

      {boat.status !== "ACTIVE" ? (
        <Alert variant="info">
          Bu ilan henüz yayında değil ({STATUS_LABELS[boat.status].toLocaleLowerCase("tr-TR")}). Şimdi kapattığın günler, ilan yayına girdiğinde misafirlere kapalı görünür.
        </Alert>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="overflow-hidden rounded-[24px] border border-gray-200 bg-white p-3 sm:p-5">
          {loading ? (
            <Skeleton className="h-[520px] w-full rounded-2xl" />
          ) : loadError ? (
            <Alert variant="danger">{loadError}</Alert>
          ) : (
            <MonthGrid year={cursor.year} month={cursor.month} today={today} entriesByDay={entriesByDay} selection={selection} priceFor={priceFor} onPick={pick} />
          )}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 px-1 text-[12.5px] text-gray-600">
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded border border-gray-300 bg-white" aria-hidden />
              Açık
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded border border-gray-300 bg-[repeating-linear-gradient(135deg,#E5E7EB_0,#E5E7EB_2px,#FFFFFF_2px,#FFFFFF_4px)]" aria-hidden />
              Kapalı
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-brand-500" aria-hidden />
              Rezervasyon
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-amber-300" aria-hidden />
              Onay bekleyen talep
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="text-[12px] font-bold text-accent-700" aria-hidden>₺</span>
              Özel fiyatlı gün
            </span>
          </div>
        </div>

        <aside ref={panelRef} className="scroll-mt-24 space-y-6 rounded-[24px] border border-gray-200 bg-white p-5 lg:sticky lg:top-24">
          {notice ? (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-success-50 px-3.5 py-2.5 text-[13.5px] font-semibold text-success-700">
              <FontAwesomeIcon icon={faCheck} className="text-[12px]" aria-hidden />
              {notice}
            </p>
          ) : null}
          {actionError ? <Alert variant="danger">{actionError}</Alert> : null}

          {selection ? (
            <section>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[19px] font-bold tracking-tight text-ink">{rangeLabel(selection.start, selection.end)}</h3>
                  <p className="mt-0.5 text-[13px] text-gray-500">
                    {selection.start === selection.end
                      ? "Birden fazla gün için başka bir güne de tıkla."
                      : `${dayCount(selection.start, selection.end)} gün seçili`}
                  </p>
                </div>
                <button type="button" aria-label="Seçimi kaldır" onClick={() => setSelection(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-ink">
                  <FontAwesomeIcon icon={faXmark} aria-hidden />
                </button>
              </div>

              {inSelection.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {inSelection.map((e) => (
                    <EntryCard key={`${e.kind}-${e.id}`} entry={e} busy={busy === e.id} onRemove={e.kind === "booking" ? undefined : () => void removeEntry(e)} />
                  ))}
                </div>
              ) : null}

              {pastInSelection ? null : fullyTaken ? (
                inSelection.every((e) => e.kind === "block") ? null : (
                <p className="mt-4 text-[13px] leading-relaxed text-gray-500">
                  Seçtiğin günlerde dolu bir kayıt var. Yeni bir kapatma için yalnızca boş günleri seç.
                </p>
                )
              ) : (
                <div className="mt-5 border-t border-gray-100 pt-5">
                  <h4 className="mb-4 text-[15px] font-bold text-ink">
                    {inSelection.length > 0 ? "Başka saatleri de kapat" : selection.start === selection.end ? "Bu günü kapat" : "Bu günleri kapat"}
                  </h4>
                  <CloseForm key={`${selection.start}-${selection.end}`} selection={selection} hourly={hourly} busy={busy === "close"} onSubmit={(i) => void closeDays(i)} />
                </div>
              )}

              {pastInSelection || !primary ? null : (
                <div className="mt-5 border-t border-gray-100 pt-5">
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
                <h3 className="text-[17px] font-bold text-ink">Günleri yönet</h3>
                <p className="mt-1 text-[13.5px] leading-relaxed text-gray-600">
                  Takvimde bir güne tıkla: rezervasyonları gör, günü kapat ya da yeniden aç. Birden fazla gün için başlangıç ve bitiş gününe tıkla.
                </p>
              </section>
              <section>
                <h3 className="text-[16px] font-bold text-ink">Yaklaşanlar</h3>
                {upcoming.length === 0 ? (
                  <p className="mt-1 text-[13.5px] text-gray-500">Önümüzdeki günlerde rezervasyon ya da kapatma yok.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-gray-100">
                    {upcoming.map((e) => (
                      <li key={`${e.kind}-${e.id}`}>
                        <button type="button" onClick={() => goTo(e.start < today ? today : e.start)} className="flex w-full items-center gap-3 py-2.5 text-left">
                          <span
                            className={cn(
                              "h-2.5 w-2.5 shrink-0 rounded-full",
                              e.kind === "booking" ? (e.booking.status === BookingStatus.PENDING ? "bg-amber-400" : "bg-brand-500") : e.kind === "test" ? "bg-violet-400" : "bg-gray-400"
                            )}
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-semibold text-ink">
                              {e.kind === "booking"
                                ? e.booking.guestName
                                : e.kind === "test"
                                  ? "Test kaydı"
                                  : isTimeBlock(e)
                                    ? `${e.block.startTime}–${e.block.endTime} kapalı`
                                    : `Kapalı · ${REASON_LABEL[e.block.reason] ?? ""}`}
                            </span>
                            <span className="block text-[12.5px] text-gray-500">{rangeLabel(e.start, e.end)}</span>
                          </span>
                          <FontAwesomeIcon icon={faChevronRight} className="text-[11px] text-gray-400" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          <div className="border-t border-gray-100 pt-5">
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[250px_minmax(0,1fr)] xl:items-start">
      <BoatRail boats={boats} value={boatId} onChange={setBoatId} />
      <div className="min-w-0">
        {boatError ? (
          <Alert variant="danger">{boatError}</Alert>
        ) : !boat ? (
          <Skeleton className="h-[560px] w-full rounded-[24px]" />
        ) : (
          <BoatCalendar key={boat.id} boat={boat} bookings={bookings} />
        )}
      </div>
    </div>
  );
}

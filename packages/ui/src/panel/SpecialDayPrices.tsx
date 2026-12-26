"use client";

/** Takvimin altındaki "Özel günler": bayram, yılbaşı, Sevgililer Günü gibi günlere ayrı fiyat. */

import { useState } from "react";
import { upcomingSpecialDays, type DayPriceDTO, type SpecialDay } from "@ahoy/shared";
import { Button, Icon, Input } from "./index";
import { WEEKDAYS_LONG, addDays, dayCount, dayLabel, rangeLabel, weekdayIndex } from "./dates";

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

/** "31 Aralık 2026, Perşembe" · "16–19 Mayıs 2027" */
const whenLabel = (start: string, end: string) =>
  start === end ? `${dayLabel(end)} ${end.slice(0, 4)}, ${WEEKDAYS_LONG[weekdayIndex(end)]}` : `${rangeLabel(start, end)} ${end.slice(0, 4)}`;

type State = { kind: "none" } | { kind: "one"; price: number; currency: string } | { kind: "mixed" };

/** Günün (ya da bayramın bütün günlerinin) kayıtlı fiyatı. */
function stateOf(day: SpecialDay, from: string, prices: ReadonlyMap<string, DayPriceDTO>): State {
  const list = Array.from({ length: dayCount(from, day.end) }, (_, i) => prices.get(addDays(from, i)));
  const [first] = list;
  if (list.every((p) => !p)) return { kind: "none" };
  return first && list.every((p) => p?.price === first.price) ? { kind: "one", price: first.price, currency: first.currency } : { kind: "mixed" };
}

function Row({
  day,
  from,
  state,
  shares,
  unit,
  onShow,
  onSave,
  onReset,
}: {
  day: SpecialDay;
  from: string;
  state: State;
  /** Aynı güne denk gelen öteki özel gün. */
  shares: string | null;
  unit: string;
  onShow: () => void;
  onSave: (price: number) => Promise<void>;
  onReset: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = Number(value || 0);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Fiyat kaydedilemedi. Lütfen tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="cp-cal-sp-row">
      <div className="flex items-center justify-between gap-4">
        <button type="button" onClick={onShow} className="cp-cal-sp-day" title="Takvimde göster">
          <span className="cp-cal-sp-name">{day.name}</span>
          <span className="cp-cal-sp-when">
            {whenLabel(from, day.end)}
          </span>
        </button>
        {open ? null : (
          <button
            type="button"
            className="cp-cal-price-btn cp-cal-sp-btn"
            aria-label={`${day.name} fiyatı`}
            onClick={() => {
              setValue(state.kind === "one" ? String(Math.round(state.price)) : "");
              setError(null);
              setOpen(true);
            }}
          >
            {state.kind === "one" ? (
              <>
                {money(state.price, state.currency)}
                {unit ? <span className="cp-cal-price-unit">/{unit}</span> : null}
                <Icon name="pencil" className="cp-icon--sm cp-cal-subtle" />
              </>
            ) : state.kind === "mixed" ? (
              <>
                Günlere göre değişiyor
                <Icon name="pencil" className="cp-icon--sm cp-cal-subtle" />
              </>
            ) : (
              <>
                <Icon name="plus" className="cp-icon--sm" />
                Fiyat ekle
              </>
            )}
          </button>
        )}
      </div>
      {open ? (
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <div className={unit ? "cp-cal-money cp-cal-money--unit" : "cp-cal-money"}>
              <span className="cp-cal-money-prefix">₺</span>
              <Input
                autoFocus
                inputMode="numeric"
                aria-label={`${day.name} için fiyat`}
                placeholder="Fiyat"
                value={value ? Number(value).toLocaleString("tr-TR") : ""}
                onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 7))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && amount > 0 && !busy) void run(() => onSave(amount));
                  if (e.key === "Escape") setOpen(false);
                }}
              />
              {unit ? <span className="cp-cal-money-suffix">/{unit}</span> : null}
            </div>
            <Button variant="secondary" size="lg" disabled={busy || amount <= 0} onClick={() => void run(() => onSave(amount))}>
              {busy ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
          {shares ? <p className="cp-cal-note mt-2">{shares} ile aynı güne geliyor. O günde son kaydettiğin fiyat geçerli olur.</p> : null}
          {error ? <p className="cp-error mt-2">{error}</p> : null}
          <div className="mt-3 flex gap-5">
            <Button variant="link" disabled={busy} onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            {state.kind === "none" ? null : (
              <Button variant="link" disabled={busy} onClick={() => void run(onReset)}>
                Standart fiyata döndür
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function SpecialDayPrices({
  today,
  prices,
  unit,
  packagePrices,
  onShow,
  onSave,
  onReset,
}: {
  today: string;
  /** Gün → o güne verilmiş fiyat. */
  prices: ReadonlyMap<string, DayPriceDTO>;
  unit: string;
  /** Teknenin süreye özel toplam fiyatları var (4 saat 12.000 TL gibi): özel fiyatlı günde uygulanmazlar. */
  packagePrices: boolean;
  onShow: (day: string) => void;
  onSave: (range: { start: string; end: string }, price: number) => Promise<void>;
  onReset: (range: { start: string; end: string }) => Promise<void>;
}) {
  const days = upcomingSpecialDays(today);
  return (
    <section id="ozel-gunler" className="cp-cal-special" aria-labelledby="ozel-gunler-baslik">
      <h2 id="ozel-gunler-baslik" className="cp-section-title">
        Özel günler
      </h2>
      <p className="cp-cal-text">
        Bayram, yılbaşı ve Sevgililer Günü gibi günlere ayrı fiyat ver. Fiyat vermediğin günlerde standart fiyatın geçerli.
        {packagePrices ? " Özel fiyat verdiğin günde süreye özel fiyatların uygulanmaz; tutar, saat sayısı × bu fiyat olur." : ""}
      </p>
      <ul className="cp-cal-sp-list">
        {days.map((day) => {
          const from = day.start < today ? today : day.start;
          const range = { start: from, end: day.end };
          return (
            <Row
              key={day.id}
              day={day}
              from={from}
              state={stateOf(day, from, prices)}
              shares={days.find((o) => o.id !== day.id && o.start <= day.end && o.end >= day.start)?.name ?? null}
              unit={unit}
              onShow={() => onShow(from)}
              onSave={(price) => onSave(range, price)}
              onReset={() => onReset(range)}
            />
          );
        })}
      </ul>
    </section>
  );
}

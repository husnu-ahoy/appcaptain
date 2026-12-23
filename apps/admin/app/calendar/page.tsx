"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Alert, Button, Icon, PageHeader, Skeleton, Thumb } from "@ahoy/ui/panel";
import { EntryCard, MonthGrid, type Entry } from "@ahoy/ui/panel/calendar";
import { addDays, dateOnly, MONTHS, parts, rangeLabel, todayYmd, ymd } from "@ahoy/ui/panel/dates";
import { api } from "../../lib/api";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { BoatCalendarPanel } from "../../components/BoatCalendarPanel";
import { SearchInput } from "../../components/SearchInput";
import { boatStatus } from "../../lib/labels";

/** Tüm teknelerin rezervasyonları ay görünümünde; bir tekne seçilince onun takvimi (günler, fiyatlar). */
export default function CalendarPage() {
  const { values, set } = useUrlFilters(["boat"]);
  const [search, setSearch] = useState("");
  const boats = useLoad(`boats:${search}`, () => api.listBoats({ search: search || undefined, limit: 50 }));

  return (
    <>
      <PageHeader title="Takvim" lead="Tüm teknelerin rezervasyonları. Gün kapatmak ya da fiyat vermek için bir tekne seç." />
      <div className="cp-cal">
        <div className="cp-cal-rail">
          <SearchInput value={search} onChange={setSearch} placeholder="Tekne ara" />
          <ul className="cp-cal-rail-list mt-3">
            <li>
              <button type="button" aria-current={!values.boat} onClick={() => set({ boat: "" })} className="cp-cal-boat">
                <span className="cp-thumb cp-cal-thumb">
                  <Icon name="calendar-days" />
                </span>
                <span className="cp-cal-boat-main">
                  <span className="cp-cal-boat-name">Tüm tekneler</span>
                </span>
              </button>
            </li>
            {(boats.data?.items ?? []).map((b) => (
              <li key={b.id}>
                <button type="button" aria-current={values.boat === b.id} onClick={() => set({ boat: b.id })} className="cp-cal-boat">
                  <Thumb src={b.coverUrl} icon="sailboat" />
                  <span className="cp-cal-boat-main">
                    <span className="cp-cal-boat-name cp-truncate">{b.title ?? "İsimsiz ilan"}</span>
                    <span className="cp-cal-boat-sub cp-truncate">{b.status === "ACTIVE" ? (b.owner.fullName ?? "") : boatStatus(b.status).label}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {boats.error ? <Alert>{boats.error}</Alert> : null}
        </div>
        <div className="min-w-0">
          {values.boat ? (
            <>
              <p className="mb-4">
                <Link href={`/boats/${values.boat}`} className="cp-link">
                  İlan sayfasını aç
                </Link>
              </p>
              <BoatCalendarPanel boatId={values.boat} />
            </>
          ) : (
            <AllBoats />
          )}
        </div>
      </div>
    </>
  );
}

function AllBoats() {
  const today = todayYmd();
  const [cursor, setCursor] = useState(() => {
    const [y, m] = parts(today);
    return { y, m: m - 1 };
  });
  const [day, setDay] = useState<string | null>(today);
  const from = ymd(cursor.y, cursor.m, 1);
  const to = ymd(cursor.y, cursor.m + 1, 0);
  const { data, error } = useLoad(from, () => api.getCalendar(from, to));

  const { entries, titles } = useMemo(() => {
    const names = new Map<string, string>();
    const list: Entry[] = (data?.bookings ?? []).map((b) => {
      names.set(b.id, b.boatTitle ?? "İsimsiz ilan");
      return { kind: "booking", id: b.id, start: dateOnly(b.startDate), end: dateOnly(b.endDate), booking: b };
    });
    return { entries: list, titles: names };
  }, [data]);

  const byDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const e of entries) {
      for (let d = e.start < from ? from : e.start; d <= (e.end > to ? to : e.end); d = addDays(d, 1)) {
        map.set(d, [...(map.get(d) ?? []), e]);
      }
    }
    return map;
  }, [entries, from, to]);

  function shift(n: number) {
    const [y, m] = parts(ymd(cursor.y, cursor.m + n, 1));
    setCursor({ y, m: m - 1 });
    setDay(null);
  }

  const shown = day ? (byDay.get(day) ?? []) : entries;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="cp-cal-month">
          {MONTHS[cursor.m]} {cursor.y}
        </h2>
        <Button variant="secondary" size="icon" aria-label="Önceki ay" onClick={() => shift(-1)}>
          <Icon name="chevron-left" />
        </Button>
        <Button variant="secondary" size="icon" aria-label="Sonraki ay" onClick={() => shift(1)}>
          <Icon name="chevron-right" />
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            const [y, m] = parts(today);
            setCursor({ y, m: m - 1 });
            setDay(today);
          }}
        >
          Bugün
        </Button>
      </div>
      {error ? <Alert>{error}</Alert> : null}
      <div className="cp-cal-body">
        <div className="min-w-0">
          {!data && !error ? (
            <Skeleton className="cp-cal-skeleton" />
          ) : (
            <MonthGrid
              year={cursor.y}
              month={cursor.m}
              today={today}
              entriesByDay={byDay}
              selection={day ? { start: day, end: day } : null}
              priceFor={() => null}
              onPick={(d) => setDay((cur) => (cur === d ? null : d))}
              pastSelectable
            />
          )}
        </div>
        <aside aria-live="polite">
          <h3 className="cp-cal-h">{day ? rangeLabel(day, day) : `${MONTHS[cursor.m]} rezervasyonları`}</h3>
          {shown.length === 0 ? (
            <p className="cp-cal-text">{day ? "Bu gün için rezervasyon yok." : "Bu ay rezervasyon yok."}</p>
          ) : (
            <div className="mt-3 space-y-3">
              {shown.map((e) => (
                <EntryCard
                  key={e.id}
                  entry={e}
                  boatName={titles.get(e.id)}
                  bookingLink={(b) => ({ href: `/reservations/${b.id}`, label: "Rezervasyonu aç" })}
                />
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

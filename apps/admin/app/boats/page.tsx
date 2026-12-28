"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, EmptyState, Icon, PageHeader, SkeletonRows, StatusTag, Thumb } from "@ahoy/ui/panel";
import { DateRangeField } from "@ahoy/ui/panel/date-picker";
import { api, ApiError } from "../../lib/api";
import { useAdminCan } from "../../lib/admin-role";
import { BOAT_STATUS, boatStatus, dateTr, MARKET_LABELS } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { AddBoatDialog } from "../../components/AddBoatDialog";
import { BoatActions } from "../../components/BoatActions";
import { askReason, confirmDialog, notify } from "../../components/dialogs";
import { MissingTranslations } from "../../components/MissingTranslations";
import { Pager } from "../../components/Pager";
import { SearchInput } from "../../components/SearchInput";

const LIMIT = 20;
const TABS = ["PENDING_REVIEW", "ACTIVE", "DRAFT", "SUSPENDED", "REJECTED"];

export default function AdminBoatsPage() {
  const { values: f, page, set, setPage, clear } = useUrlFilters([
    "status",
    "search",
    "boatTypeKey",
    "location",
    "priceMin",
    "priceMax",
    "dateFrom",
    "dateTo",
  ]);
  const can = useAdminCan();
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page]), () =>
    api.listBoats({
      ...f,
      priceMin: f.priceMin ? Number(f.priceMin) : undefined,
      priceMax: f.priceMax ? Number(f.priceMax) : undefined,
      page,
      limit: LIMIT,
    })
  );
  const boats = data?.items ?? [];
  const counts = data?.counts ?? {};
  const all = Object.values(counts).reduce((s, n) => s + n, 0);

  const [types, setTypes] = useState<{ key: string; label: string }[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  useEffect(() => {
    api.getBoatTypes().then((r) => setTypes(r.types)).catch(() => {});
    api.getBoatCities().then((r) => setCities(r.cities)).catch(() => {});
  }, []);

  const [adding, setAdding] = useState(false);
  const closeAdd = useCallback(() => setAdding(false), []);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  // Only rows on screen can be selected.
  useEffect(() => setSelected(new Set()), [data]);
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allSelected = boats.length > 0 && boats.every((b) => selected.has(b.id));

  async function bulk(status: "ACTIVE" | "SUSPENDED" | "REJECTED", verb: string) {
    let rejectionReason: string | undefined;
    if (status === "REJECTED") {
      const reason = await askReason({
        title: `${selected.size} ilanı reddet`,
        text: "Yazdığın sebep her kaptana e-postayla gider.",
        label: "Reddetme sebebi",
        confirmLabel: "Reddet",
      });
      if (!reason) return;
      rejectionReason = reason;
    } else if (!(await confirmDialog({ title: `${selected.size} ilan ${verb}`, text: "Devam edilsin mi?", confirmLabel: "Devam et" }))) {
      return;
    }
    setBulkBusy(true);
    try {
      const { updated, skipped } = await api.bulkBoatStatus({ ids: [...selected], status, rejectionReason });
      const why = skipped[0] ? ` ${skipped.length} ilan atlandı: ${skipped[0].reason}` : "";
      notify(`${updated} ilan güncellendi.${why}`, skipped.length ? "info" : "success");
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Toplu işlem yapılamadı.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function bulkDelete() {
    const ok = await confirmDialog({
      title: `${selected.size} ilanı kalıcı olarak sil`,
      text: "Bu işlem geri alınamaz. Yalnızca siteden kaldırmak istiyorsan askıya al.",
      confirmLabel: "Kalıcı olarak sil",
      danger: true,
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const { deleted } = await api.bulkDeleteBoats([...selected]);
      notify(`${deleted} ilan silindi.`, "success");
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Silinemedi.");
    } finally {
      setBulkBusy(false);
    }
  }

  const moderates = can("listings.moderate");
  const filtered = Object.values(f).some(Boolean);

  return (
    <>
      <PageHeader
        title="İlan yönetimi"
        actions={
          <Button icon="plus" onClick={() => setAdding(true)}>
            Tekne ekle
          </Button>
        }
      />
      <AddBoatDialog open={adding} onClose={closeAdd} />
      {moderates ? <MissingTranslations type="boats" noun="ilanın" /> : null}

      <div role="tablist" aria-label="İlan durumu" className="cp-tabs cp-admin-tabs !mb-5">
        {["", ...TABS].map((s) => (
          <button key={s || "all"} type="button" role="tab" aria-selected={f.status === s} className="cp-tab" onClick={() => set({ status: s })}>
            {s ? BOAT_STATUS[s]!.label : "Tümü"}
            <span className="cp-tab-count">{data ? (s ? (counts[s] ?? 0) : all) : ""}</span>
          </button>
        ))}
      </div>

      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="İlan, kaptan ya da ilan no ara" />
        <select aria-label="Tekne tipi" value={f.boatTypeKey} onChange={(e) => set({ boatTypeKey: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm tekne tipleri</option>
          {types.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
        <select aria-label="Konum" value={f.location} onChange={(e) => set({ location: e.target.value })} className="cp-input w-auto max-w-[200px]">
          <option value="">Tüm konumlar</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <DateRangeField
          label="Eklenme tarihi"
          placeholder="Eklenme tarihi"
          from={f.dateFrom}
          to={f.dateTo}
          onChange={(dateFrom, dateTo) => set({ dateFrom, dateTo })}
        />
        <PriceInput label="En az fiyat" placeholder="En az ₺" value={f.priceMin} onChange={(priceMin) => set({ priceMin })} />
        <PriceInput label="En çok fiyat" placeholder="En çok ₺" value={f.priceMax} onChange={(priceMax) => set({ priceMax })} />
        {filtered ? (
          <Button variant="link" onClick={clear}>
            Temizle
          </Button>
        ) : null}
      </div>

      {selected.size > 0 ? (
        <div className="cp-admin-bulk">
          <span className="cp-admin-h mr-2">{selected.size} ilan seçildi</span>
          <Button size="sm" disabled={bulkBusy} onClick={() => void bulk("ACTIVE", "yayına alınacak")}>
            Onayla
          </Button>
          <Button size="sm" variant="secondary" disabled={bulkBusy} onClick={() => void bulk("SUSPENDED", "askıya alınacak")}>
            Askıya al
          </Button>
          <Button size="sm" variant="danger" disabled={bulkBusy} onClick={() => void bulk("REJECTED", "reddedilecek")}>
            Reddet
          </Button>
          {can("listings.delete") ? (
            <Button size="sm" variant="danger" icon="trash-2" disabled={bulkBusy} onClick={() => void bulkDelete()}>
              Sil
            </Button>
          ) : null}
          <Button variant="link" className="ml-auto" onClick={() => setSelected(new Set())}>
            Seçimi temizle
          </Button>
        </div>
      ) : null}

      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={6} />
      ) : data && boats.length === 0 ? (
        <EmptyState title="İlan bulunamadı" text={filtered ? "Filtreleri değiştirip tekrar dene." : "Henüz ilan yok."} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  {moderates ? (
                    <th className="w-10 py-3 pl-4">
                      <span className="cp-check">
                        <input
                          type="checkbox"
                          aria-label="Sayfadaki tüm ilanları seç"
                          checked={allSelected}
                          onChange={() => setSelected(allSelected ? new Set() : new Set(boats.map((b) => b.id)))}
                        />
                      </span>
                    </th>
                  ) : null}
                  <th className="px-4 py-3 text-left">İlan</th>
                  <th className="px-4 py-3 text-left">Bölge</th>
                  <th className="px-4 py-3 text-left">Kaptan</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {boats.map((boat) => {
                  const st = boatStatus(boat.status);
                  const city = boat.featureValues.find((v) => v.featureKey === "city")?.value;
                  return (
                    <tr key={boat.id}>
                      {moderates ? (
                        <td className="py-3 pl-4">
                          <span className="cp-check">
                            <input
                              type="checkbox"
                              aria-label={`${boat.title ?? "İsimsiz ilan"} seç`}
                              checked={selected.has(boat.id)}
                              onChange={() => toggle(boat.id)}
                            />
                          </span>
                        </td>
                      ) : null}
                      <td className="px-4 py-3">
                        <Link href={`/boats/${boat.id}`} className="flex min-w-[220px] items-center gap-3">
                          <Thumb src={boat.coverUrl} icon="sailboat" />
                          <span className="min-w-0">
                            <span className="block font-semibold">{boat.title ?? "İsimsiz ilan"}</span>
                            <span className="cp-admin-stat-label block">
                              {[boat.boatTypeLabel, `No ${boat.listingNo ?? boat.id.slice(-8)}`].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td data-label="Bölge" className="px-4 py-3">
                        <span className="block whitespace-nowrap">{MARKET_LABELS[boat.market]}</span>
                        {city ? <span className="cp-admin-stat-label block">{city}</span> : null}
                      </td>
                      <td data-label="Kaptan" className="px-4 py-3">
                        <span className="block">{boat.owner.fullName ?? "—"}</span>
                        <span className="cp-admin-stat-label block [overflow-wrap:anywhere]">{boat.owner.email}</span>
                      </td>
                      <td data-label="Durum" className="px-4 py-3">
                        <StatusTag tone={st.tone}>{st.label}</StatusTag>
                        <span className="cp-admin-stat-label mt-1 block whitespace-nowrap">{dateTr(boat.createdAt)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <BoatActions boat={boat} size="sm" onChanged={reload} />
                          <Link href={`/boats/${boat.id}`} aria-label={`${boat.title ?? "İlan"} sayfasını aç`} className="cp-icon-btn">
                            <Icon name="chevron-right" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={LIMIT} total={data.total} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}

function PriceInput({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const save = () => text !== value && onChange(text);
  return (
    <input
      inputMode="numeric"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 8))}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && save()}
      className="cp-input w-[100px]"
    />
  );
}

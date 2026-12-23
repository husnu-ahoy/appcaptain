"use client";

import { useMemo, useState } from "react";
import {
  DiscountDayFilter,
  DiscountTarget,
  DiscountType,
  DISCOUNT_DAY_FILTER_LABELS,
  DISCOUNT_TARGET_LABELS,
  formatDiscountValue,
  type DiscountDTO,
} from "@ahoy/shared";
import { Alert, Button, EmptyState, Field, Input, Modal, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { DateRangeField } from "@ahoy/ui/panel/date-picker";
import { dateOnly, rangeLabel } from "@ahoy/ui/panel/dates";
import { api, ApiError } from "../../lib/api";
import { useLoad } from "../../lib/use-list";
import { confirmDialog, notify } from "../../components/dialogs";
import { SearchInput } from "../../components/SearchInput";

const fold = (s: string) => s.toLocaleLowerCase("tr-TR");

interface Draft {
  id: string;
  name: string;
  type: DiscountType;
  value: string;
  from: string;
  to: string;
  dayFilter: DiscountDayFilter;
  maxUses: string;
}

/**
 * Kaptanların kendi panelinde tanımladığı indirimler. Admin buradan yeni indirim açamaz: kayıt bir
 * kaptan profiline bağlı ve admin hesabının profili yok.
 */
export default function DiscountsPage() {
  const { data, error, reload } = useLoad("discounts", () => api.listDiscounts({ limit: 100 }));
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = useMemo(() => {
    const q = fold(search.trim());
    return (data?.discounts ?? []).filter(
      (d) => (!target || d.target === target) && (!q || [d.name, d.boat?.name, d.experience?.name].some((v) => v && fold(v).includes(q)))
    );
  }, [data, search, target]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      notify(done, "success");
      reload();
      return true;
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function remove(d: DiscountDTO) {
    if (await confirmDialog({ title: "İndirimi sil", text: d.name, confirmLabel: "Sil", danger: true })) await run(() => api.deleteDiscount(d.id), "İndirim silindi.");
  }
  function edit(d: DiscountDTO) {
    setDraft({
      id: d.id,
      name: d.name,
      type: d.type,
      value: String(d.value),
      from: d.startDate ? dateOnly(d.startDate) : "",
      to: d.endDate ? dateOnly(d.endDate) : "",
      dayFilter: d.dayFilter,
      maxUses: d.maxUses ? String(d.maxUses) : "",
    });
  }
  async function save() {
    if (!draft) return;
    const ok = await run(
      () =>
        api.updateDiscount(draft.id, {
          name: draft.name.trim(),
          type: draft.type,
          value: Number(draft.value),
          startDate: draft.from ? `${draft.from}T00:00:00.000Z` : null,
          endDate: draft.to ? `${draft.to}T23:59:59.000Z` : null,
          dayFilter: draft.dayFilter,
          maxUses: draft.maxUses ? Number(draft.maxUses) : null,
        }),
      "İndirim kaydedildi."
    );
    if (ok) setDraft(null);
  }
  const value = Number(draft?.value);
  const valid = !!draft && draft.name.trim().length >= 2 && value > 0 && (draft.type !== DiscountType.PERCENTAGE || value <= 100);

  return (
    <>
      <PageHeader title="İndirimler" lead="Kaptanların kendi panelinde tanımladığı indirimler." />
      <Alert variant="warning" className="mb-6">
        İndirimler henüz sitedeki fiyatlara ve rezervasyon tutarına uygulanmıyor.
      </Alert>
      <div className="cp-admin-filters">
        <SearchInput value={search} onChange={setSearch} placeholder="İndirim, tekne ya da deneyim ara" />
        <select aria-label="Hedef" value={target} onChange={(e) => setTarget(e.target.value)} className="cp-input w-auto">
          <option value="">Tüm hedefler</option>
          {Object.values(DiscountTarget).map((t) => (
            <option key={t} value={t}>
              {DISCOUNT_TARGET_LABELS[t]}
            </option>
          ))}
        </select>
      </div>
      {error ? <Alert>{error}</Alert> : null}
      {!data && !error ? <SkeletonRows count={4} /> : null}
      {data && shown.length === 0 ? <EmptyState title={data.discounts.length ? "Bu filtrede indirim yok" : "Tanımlı indirim yok"} /> : null}
      {shown.length > 0 ? (
        <div className="cp-admin-table">
          <table>
            <thead>
              <tr>
                <th className="px-4 py-3 text-left">İndirim</th>
                <th className="px-4 py-3 text-left">Nerede</th>
                <th className="px-4 py-3 text-left">Tarih</th>
                <th className="px-4 py-3 text-left">Durum</th>
                <th className="px-4 py-3 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3">
                    <span className="block min-w-[10rem] font-semibold">{d.name}</span>
                    <span className="cp-admin-stat-label">{formatDiscountValue(d.type, d.value)}</span>
                  </td>
                  <td data-label="Nerede" className="px-4 py-3">{d.boat?.name ?? d.experience?.name ?? DISCOUNT_TARGET_LABELS[d.target]}</td>
                  <td data-label="Tarih" className="px-4 py-3">
                    {d.startDate && d.endDate ? rangeLabel(dateOnly(d.startDate), dateOnly(d.endDate)) : "Süresiz"}
                    {d.dayFilter !== DiscountDayFilter.ALL || d.timeStart ? (
                      <span className="cp-admin-stat-label block">
                        {[d.dayFilter !== DiscountDayFilter.ALL ? DISCOUNT_DAY_FILTER_LABELS[d.dayFilter] : null, d.timeStart ? `${d.timeStart}–${d.timeEnd}` : null]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    ) : null}
                  </td>
                  <td data-label="Durum" className="px-4 py-3">
                    <StatusTag tone={d.isActive ? "success" : "neutral"}>{d.isActive ? "Açık" : "Kapalı"}</StatusTag>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void run(() => api.toggleDiscount(d.id), d.isActive ? "İndirim kapatıldı." : "İndirim açıldı.")}
                      >
                        {d.isActive ? "Kapat" : "Aç"}
                      </Button>
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => edit(d)}>
                        Düzenle
                      </Button>
                      <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove(d)}>
                        Sil
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Modal
        open={draft !== null}
        onClose={() => setDraft(null)}
        title="İndirimi düzenle"
        footer={
          <Button loading={busy} disabled={!valid} onClick={() => void save()}>
            Kaydet
          </Button>
        }
      >
        {draft ? (
          <div className="space-y-4">
            <Field label="Ad">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tür">
                <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as DiscountType })} className="cp-input">
                  <option value={DiscountType.PERCENTAGE}>Yüzde</option>
                  <option value={DiscountType.FIXED}>Tutar (₺)</option>
                </select>
              </Field>
              <Field label="Değer">
                <Input inputMode="numeric" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value.replace(/[^\d.]/g, "") })} />
              </Field>
            </div>
            <div>
              <span className="cp-label">Tarih</span>
              <DateRangeField label="Tarih" placeholder="Süresiz" from={draft.from} to={draft.to} onChange={(from, to) => setDraft({ ...draft, from, to })} />
            </div>
            <Field label="Günler">
              <select value={draft.dayFilter} onChange={(e) => setDraft({ ...draft, dayFilter: e.target.value as DiscountDayFilter })} className="cp-input">
                {Object.values(DiscountDayFilter).map((v) => (
                  <option key={v} value={v}>
                    {DISCOUNT_DAY_FILTER_LABELS[v]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Kullanım sınırı" hint="Boşsa sınırsız">
              <Input inputMode="numeric" value={draft.maxUses} onChange={(e) => setDraft({ ...draft, maxUses: e.target.value.replace(/\D/g, "") })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </>
  );
}

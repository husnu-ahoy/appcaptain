"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, EmptyState, Input, PageHeader, SkeletonRows } from "@ahoy/ui/panel";
import { api, ApiError, BoatBrandCategory, BOAT_BRAND_CATEGORY_LABELS } from "../../lib/api";
import { useLoad } from "../../lib/use-list";
import { notify } from "../../components/dialogs";
import { SearchInput } from "../../components/SearchInput";

const fold = (s: string) => s.toLocaleLowerCase("tr-TR");

function CategorySelect({ value, onChange, all }: { value: string; onChange: (v: string) => void; all?: boolean }) {
  return (
    <select aria-label="Kategori" value={value} onChange={(e) => onChange(e.target.value)} className="cp-input w-auto">
      {all ? <option value="">Tüm kategoriler</option> : null}
      {Object.values(BoatBrandCategory).map((cat) => (
        <option key={cat} value={cat}>
          {BOAT_BRAND_CATEGORY_LABELS[cat]}
        </option>
      ))}
    </select>
  );
}

export default function BrandsPage() {
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [brandName, setBrandName] = useState("");
  const [brandCategory, setBrandCategory] = useState<string>(BoatBrandCategory.MOTORYACHT);
  const [modelName, setModelName] = useState("");
  const [busy, setBusy] = useState(false);
  const brands = useLoad(filter, () => api.listBrands((filter || undefined) as BoatBrandCategory | undefined));
  const models = useLoad(selected ?? "", () => (selected ? api.listModels(selected) : Promise.resolve({ items: [] })));
  const shown = (brands.data?.items ?? []).filter((b) => fold(b.name).includes(fold(search.trim())));
  const brand = brands.data?.items.find((b) => b.id === selected);

  async function add(event: FormEvent, action: () => Promise<unknown>, done: string, after: () => void) {
    event.preventDefault();
    setBusy(true);
    try {
      await action();
      notify(done, "success");
      after();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Markalar ve modeller" />
      {brands.error ? <Alert>{brands.error}</Alert> : null}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <section>
          <div className="cp-admin-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Marka ara" />
            <CategorySelect all value={filter} onChange={setFilter} />
          </div>
          {!brands.data && !brands.error ? <SkeletonRows count={5} /> : null}
          {brands.data && shown.length === 0 ? <EmptyState title="Marka bulunamadı" /> : null}
          <ul className="max-h-[28rem] overflow-y-auto">
            {shown.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  aria-pressed={selected === b.id}
                  onClick={() => setSelected(b.id)}
                  className={`flex w-full justify-between gap-3 rounded-[8px] px-3 py-2.5 text-left ${selected === b.id ? "bg-gray-100 font-semibold" : "hover:bg-gray-50"}`}
                >
                  <span>{b.name}</span>
                  <span className="cp-admin-stat-label">{BOAT_BRAND_CATEGORY_LABELS[b.category]}</span>
                </button>
              </li>
            ))}
          </ul>
          <form
            className="mt-6 flex flex-wrap gap-2"
            onSubmit={(e) =>
              void add(e, () => api.createBrand({ name: brandName.trim(), category: brandCategory as BoatBrandCategory }), "Marka eklendi.", () => {
                setBrandName("");
                brands.reload();
              })
            }
          >
            <div className="min-w-[180px] flex-1">
              <Input aria-label="Yeni marka" placeholder="Yeni marka" value={brandName} onChange={(e) => setBrandName(e.target.value)} />
            </div>
            <CategorySelect value={brandCategory} onChange={setBrandCategory} />
            <Button type="submit" disabled={busy || !brandName.trim()}>
              Ekle
            </Button>
          </form>
        </section>
        <section>
          <h2 className="cp-admin-h mb-4">{brand ? `${brand.name} modelleri` : "Modeller"}</h2>
          {!brand ? (
            <p className="cp-admin-text">Modellerini görmek için bir marka seç.</p>
          ) : (
            <>
              {models.error ? <Alert>{models.error}</Alert> : null}
              {models.loading ? (
                <SkeletonRows count={3} />
              ) : models.data?.items.length === 0 ? (
                <p className="cp-admin-text">Kayıtlı model yok.</p>
              ) : (
                <ul className="cp-list max-h-[28rem] overflow-y-auto">
                  {(models.data?.items ?? []).map((m) => (
                    <li key={m.id} className="py-2.5">
                      {m.name}
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="mt-6 flex gap-2"
                onSubmit={(e) =>
                  void add(e, () => api.createModel({ brandId: brand.id, name: modelName.trim() }), "Model eklendi.", () => {
                    setModelName("");
                    models.reload();
                  })
                }
              >
                <div className="flex-1">
                  <Input aria-label="Yeni model" placeholder="Yeni model" value={modelName} onChange={(e) => setModelName(e.target.value)} />
                </div>
                <Button type="submit" disabled={busy || !modelName.trim()}>
                  Ekle
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </>
  );
}

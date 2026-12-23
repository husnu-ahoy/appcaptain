"use client";

import {
  BOAT_BRAND_CATEGORY_LABELS,
  CUSTOM_BUILT_BRAND_NAME,
  CUSTOM_BUILT_MODEL_NAME,
  GULET_BRAND_NAME,
  NOT_IN_LIST,
  type BoatBrandCategory,
  type BoatBrandDTO,
  type BoatModelDTO,
  type FieldErrorsMap,
} from "@ahoy/shared";
import { useEffect, useMemo, useState } from "react";
import {
  getBrandsForBoatType,
  getModelsForBrand,
  prefetchBrandCatalog,
} from "../brand-catalog";
import { Field, Input, Select } from "@ahoy/ui";

export interface BrandModelPendingRequest {
  requestedBrand: string;
  requestedModel?: string | null;
}

/** "Özel yapım" seçeneğinin listedeki değeri (katalogda karşılığı yok). */
const CUSTOM_BUILT_OPTION = "__CUSTOM_BUILT__";

const BRAND_KEYS = new Set(["manufacturer_brand", "model"]);

export function isBrandModelFieldKey(key: string): boolean {
  return BRAND_KEYS.has(key);
}

export function BrandModelFields({
  boatTypeKey,
  values,
  onChange,
  onPendingRequestChange,
  isGulet,
  allowCustomBuilt = false,
  fieldErrors,
}: {
  boatTypeKey: string;
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onPendingRequestChange?: (request: BrandModelPendingRequest | null) => void;
  isGulet: boolean;
  /** Marka listesinde "Özel yapım" seçeneği (İstanbul ilanları). */
  allowCustomBuilt?: boolean;
  fieldErrors?: FieldErrorsMap;
}) {
  const [brands, setBrands] = useState<BoatBrandDTO[]>([]);
  /** Markaları yüklenmiş tekne tipi; liste gelmeden "katalogda yok" denmesin diye. */
  const [brandsFor, setBrandsFor] = useState<string | null>(null);
  const [models, setModels] = useState<BoatModelDTO[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [brandMode, setBrandMode] = useState<"catalog" | "custom">("catalog");
  const [modelMode, setModelMode] = useState<"catalog" | "custom">("catalog");
  const [selectedBrandId, setSelectedBrandId] = useState("");

  const customBuilt =
    allowCustomBuilt && !isGulet && (values.manufacturer_brand ?? "").trim() === CUSTOM_BUILT_BRAND_NAME;

  // Özel yapımda model de bellidir; "listede yok" modu kapanır.
  useEffect(() => {
    if (!customBuilt) return;
    setBrandMode("catalog");
    setModelMode("catalog");
    setSelectedBrandId("");
    if (!(values.model ?? "").trim()) onChange("model", CUSTOM_BUILT_MODEL_NAME);
  }, [customBuilt, values.model, onChange]);

  useEffect(() => {
    prefetchBrandCatalog().then(() => setCatalogReady(true));
  }, []);

  useEffect(() => {
    if (!boatTypeKey || isGulet) {
      setBrands([]);
      setBrandsFor(null);
      return;
    }
    let cancelled = false;
    getBrandsForBoatType(boatTypeKey).then((items) => {
      if (cancelled) return;
      setBrands(items);
      setBrandsFor(boatTypeKey);
    });
    return () => {
      cancelled = true;
    };
  }, [boatTypeKey, isGulet, catalogReady]);

  useEffect(() => {
    if (!isGulet) return;
    if (values.manufacturer_brand !== GULET_BRAND_NAME) {
      onChange("manufacturer_brand", GULET_BRAND_NAME);
    }
    setBrandMode("catalog");
    setModelMode("custom");
  }, [isGulet, values.manufacturer_brand, onChange]);

  useEffect(() => {
    if (isGulet || customBuilt || brandsFor !== boatTypeKey) return;
    const brandId = values.manufacturer_brand_id ?? "";
    const brandName = (values.manufacturer_brand ?? "").trim();
    const byId = brandId ? brands.find((b) => b.id === brandId) : undefined;
    // Katalog boşken elle yazılmış bir marka, sonradan katalogda varsa listeden seçili gelir.
    const byName =
      !byId && brandName
        ? brands.find((b) => b.name.toLocaleLowerCase("tr") === brandName.toLocaleLowerCase("tr"))
        : undefined;
    const match = byId ?? byName;
    if (match) {
      setSelectedBrandId(match.id);
      setBrandMode("catalog");
      if (!byId) onChange("manufacturer_brand_id", match.id);
    } else if (brandName) {
      setBrandMode("custom");
    }
  }, [boatTypeKey, brandsFor, isGulet, customBuilt, brands, values.manufacturer_brand, values.manufacturer_brand_id, onChange]);

  // Kayıtlı model adı katalogda varsa seçili gelir; yoksa yazı kutusunda kalır.
  useEffect(() => {
    if (isGulet || brandMode !== "catalog" || loadingModels || !selectedBrandId) return;
    const modelName = (values.model ?? "").trim();
    if (!modelName || values.model_id) return;
    const match = models.find((m) => m.name.toLocaleLowerCase("tr") === modelName.toLocaleLowerCase("tr"));
    if (match) onChange("model_id", match.id);
    else if (models.length > 0) setModelMode("custom");
  }, [isGulet, brandMode, loadingModels, selectedBrandId, models, values.model, values.model_id, onChange]);

  useEffect(() => {
    if (!selectedBrandId || brandMode !== "catalog" || isGulet) {
      setModels([]);
      return;
    }
    let cancelled = false;
    setLoadingModels(true);
    getModelsForBrand(selectedBrandId)
      .then((items) => {
        if (!cancelled) setModels(items);
      })
      .finally(() => {
        if (!cancelled) setLoadingModels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBrandId, brandMode, isGulet]);

  useEffect(() => {
    if (isGulet || customBuilt) {
      onPendingRequestChange?.(null);
      return;
    }
    if (brandMode === "custom" || modelMode === "custom") {
      onPendingRequestChange?.({
        requestedBrand: values.manufacturer_brand ?? "",
        requestedModel: values.model ?? null,
      });
    } else {
      onPendingRequestChange?.(null);
    }
  }, [
    brandMode,
    modelMode,
    values.manufacturer_brand,
    values.model,
    isGulet,
    customBuilt,
    onPendingRequestChange,
  ]);

  // Birden fazla gruptan marka gelirse (gezi teknesi) liste gruplanır.
  const brandGroups = useMemo(() => {
    const map = new Map<BoatBrandCategory, BoatBrandDTO[]>();
    for (const b of brands) map.set(b.category, [...(map.get(b.category) ?? []), b]);
    return [...map.entries()];
  }, [brands]);

  function selectBrand(brandId: string) {
    if (brandId === CUSTOM_BUILT_OPTION) {
      setBrandMode("catalog");
      setModelMode("catalog");
      setSelectedBrandId("");
      setModels([]);
      onChange("manufacturer_brand_id", "");
      onChange("manufacturer_brand", CUSTOM_BUILT_BRAND_NAME);
      onChange("model_id", "");
      onChange("model", CUSTOM_BUILT_MODEL_NAME);
      return;
    }
    if (brandId === NOT_IN_LIST) {
      setBrandMode("custom");
      setSelectedBrandId("");
      setModels([]);
      onChange("manufacturer_brand_id", "");
      onChange("manufacturer_brand", "");
      onChange("model_id", "");
      onChange("model", "");
      return;
    }
    setBrandMode("catalog");
    setModelMode("catalog");
    setSelectedBrandId(brandId);
    const brand = brands.find((b) => b.id === brandId);
    onChange("manufacturer_brand_id", brandId);
    onChange("manufacturer_brand", brand?.name ?? "");
    onChange("model_id", "");
    onChange("model", "");
  }

  function selectModel(modelId: string) {
    if (modelId === NOT_IN_LIST) {
      setModelMode("custom");
      onChange("model_id", "");
      onChange("model", "");
      return;
    }
    setModelMode("catalog");
    const model = models.find((m) => m.id === modelId);
    onChange("model_id", modelId);
    onChange("model", model?.name ?? "");
  }

  if (!boatTypeKey) {
    return (
      <>
        <Field label="Marka">
          <Select disabled value="">
            <option value="">Önce tekne tipi seçin…</option>
          </Select>
        </Field>
        <Field label="Model">
          <Select disabled value="">
            <option value="">Önce marka seçin…</option>
          </Select>
        </Field>
      </>
    );
  }

  if (isGulet) {
    return (
      <>
        <Field label="Marka">
          <Select disabled value={GULET_BRAND_NAME}>
            <option value={GULET_BRAND_NAME}>{GULET_BRAND_NAME}</option>
          </Select>
        </Field>
        <div data-field="model">
          <Field label="Model" hint="Tersane adı ve yapım yılı" error={fieldErrors?.model}>
            <Input
              value={values.model ?? ""}
              error={!!fieldErrors?.model}
              placeholder="Örn. Bodrum Tersanesi, 2019"
              onChange={(e) => onChange("model", e.target.value)}
            />
          </Field>
        </div>
      </>
    );
  }

  return (
    <>
      <div data-field="manufacturer_brand">
        <Field label="Marka" error={fieldErrors?.manufacturer_brand}>
          {brandMode === "custom" ? (
            <Input
              value={values.manufacturer_brand ?? ""}
              error={!!fieldErrors?.manufacturer_brand}
              placeholder="Marka adını yazın"
              onChange={(e) => onChange("manufacturer_brand", e.target.value)}
            />
          ) : (
            <Select
              value={customBuilt ? CUSTOM_BUILT_OPTION : selectedBrandId}
              disabled={!catalogReady}
              error={!!fieldErrors?.manufacturer_brand}
              onChange={(e) => selectBrand(e.target.value)}
            >
            <option value="">
              {!catalogReady ? "Yükleniyor…" : "Marka seçin…"}
            </option>
            {allowCustomBuilt ? <option value={CUSTOM_BUILT_OPTION}>{CUSTOM_BUILT_BRAND_NAME}</option> : null}
            {brandGroups.length > 1
              ? brandGroups.map(([category, items]) => (
                  <optgroup key={category} label={BOAT_BRAND_CATEGORY_LABELS[category]}>
                    {items.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                ))
              : brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            <option value={NOT_IN_LIST}>Listede yok — ekle</option>
          </Select>
        )}
        {brandMode === "custom" ? (
          <button
            type="button"
            className="mt-1 text-sm text-brand-600 hover:underline"
            onClick={() => {
              setBrandMode("catalog");
              onChange("manufacturer_brand", "");
              onChange("manufacturer_brand_id", "");
            }}
          >
            Listeden seç
          </button>
        ) : null}
        </Field>
      </div>

      <div data-field="model">
        <Field label="Model" error={fieldErrors?.model}>
          {customBuilt ? (
            <Select disabled value="custom">
              <option value="custom">{values.model || CUSTOM_BUILT_MODEL_NAME}</option>
            </Select>
          ) : brandMode === "custom" || modelMode === "custom" ? (
            <Input
              value={values.model ?? ""}
              error={!!fieldErrors?.model}
              placeholder="Model adını yazın"
              disabled={brandMode === "catalog" && !selectedBrandId}
              onChange={(e) => onChange("model", e.target.value)}
            />
          ) : (
            <Select
              value={values.model_id ?? ""}
              disabled={!selectedBrandId || loadingModels}
              error={!!fieldErrors?.model}
              onChange={(e) => selectModel(e.target.value)}
            >
            <option value="">
              {!selectedBrandId
                ? "Önce marka seçin…"
                : loadingModels
                  ? "Yükleniyor…"
                  : "Model seçin…"}
            </option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
            <option value={NOT_IN_LIST}>Listede yok — ekle</option>
          </Select>
        )}
        </Field>
      </div>
    </>
  );
}

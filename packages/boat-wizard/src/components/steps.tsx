"use client";

import {
  Banner,
  BoatDetailView,
  Button,
  cn,
  FontAwesomeIcon,
  faAnchor,
  faArrowLeft,
  faArrowRight,
  faBolt,
  faCalendarDays,
  faCheck,
  faClock,
  faCloudArrowUp,
  faEllipsis,
  faEye,
  faFileLines,
  faLock,
  faMoon,
  faSun,
  faTriangleExclamation,
  faUserCheck,
  LocationPicker,
  type IconDefinition,
} from "@ahoy/ui";
import {
  FEATURE_SUB_TABS,
  ENGINE_TYPE_LABELS,
  EngineType,
  buildBoatTypeFeaturesSchema,
  buildAmenitiesSchema,
  buildDescriptionRulesSchema,
  buildFeatureWritesFromValues,
  buildPricingSchema,
  buildValidationErrorResponse,
  BOOLEAN_BOOKING_FIELD_KEYS,
  filterFeatureGroupsBySubTab,
  getBoatTypeLabel,
  getFieldLabel,
  getListingModelPriceLabel,
  describeListingModelPackages,
  LISTING_MODEL_BRIEFS,
  amenityCategoryAllowsExtra,
  getRequiredAmenityKeys,
  getRequiredDescriptionFieldKeys,
  getRequiredFeatureKeysForStep,
  getRequiredPricingFieldKeys,
  getInvalidCheckTimeGroupTitles,
  isGuletBoatType,
  OnboardingStep,
  PRICING_REQUIRED_HINT,
  readFieldValues,
  toBoatDetailViewModel,
  LOCATION_FIELD_KEYS,
  LOCATION_FORM_FIELD_KEYS,
  type FeatureSubTabId,
  type FieldValueMap,
  ISTANBUL_PROFILE_OWNED_RULE_KEYS,
  ISTANBUL_CABIN_CONDITION_KEY,
  ISTANBUL_OFFER_UNIT_LABELS,
  ISTANBUL_ONLY_AMENITIES,
  ISTANBUL_ONLY_BOAT_TYPES,
  ISTANBUL_PACKAGE_HOURS,
  ISTANBUL_SERVICE_FEE_UNITS,
  type IstanbulPackageHour,
  type IstanbulServiceFeeUnit,
  ISTANBUL_SKIPPED_FEATURE_GROUPS,
  ISTANBUL_SKIPPED_FEATURE_KEYS,
  getFieldBehavior,
  readIstanbulProfile,
} from "@ahoy/shared";
import { useMemo, useRef, useState, useEffect, useCallback, type ReactNode } from "react";
import { api, ApiError, uploadToStorage } from "../api";
import {
  featureFieldSubTab,
  firstSubTabWithErrors,
  focusFirstFieldError,
  useStepSaver,
} from "../validation-errors";
import { useStepDraftAutosave } from "../hooks/useAutosaveDraft";
import { prefetchBrandCatalog } from "../brand-catalog";
import type { OnboardingConfig, ResolvedOnboardingConfig, SerializedBoat } from "../types";
import { Alert, Field, Input, Modal, Select, Spinner, Textarea } from "@ahoy/ui";
import {
  DynamicOnboardingFields,
  FuelField,
  FeatureFieldsGrid,
  CrewFieldsSection,
  SPECS_NUMERIC_HINT,
  CABINS_REQUIRED_HINT,
  getConfigFieldsForStep,
  isExtraServicePricingField,
  isResolvedConfig,
} from "./field-renderer";
import {
  BrandModelFields,
  type BrandModelPendingRequest,
} from "./BrandModelFields";
import {
  CabinConfigurationSection,
  toCabinInputs,
} from "./CabinConfigurationSection";
import { StepValidationAlert } from "./step-validation-alert";
import { AiSparkle } from "./AiSparkle";
import { ListingPreviewFrame, type ListingPreviewOptions } from "./ListingPreviewFrame";
import {
  ChoiceTiles,
  SectionTitle,
  SubStepTabs,
  TileCheck,
  UploadDropzone,
  WizardBackButton,
  WizardFooterBar,
  WizardHeading,
  tileClass,
} from "./focus";
import type { CabinConfigurationInput } from "@ahoy/shared";

/** Picks a context icon for a listing model from its label/key. */
function listingModelIcon(labelOrKey: string): IconDefinition {
  const s = labelOrKey.toLowerCase();
  if (s.includes("hour") || s.includes("saat")) return faClock;
  if (s.includes("week") || s.includes("haft")) return faCalendarDays;
  if (s.includes("night") || s.includes("gece") || s.includes("over")) return faMoon;
  if (s.includes("day") || s.includes("gün")) return faSun;
  return faAnchor;
}

export interface StepProps {
  boat: SerializedBoat;
  config: OnboardingConfig | ResolvedOnboardingConfig;
  onSaved: (b: SerializedBoat) => void;
  reload: () => Promise<SerializedBoat>;
  goBack: () => void;
  syncBoat?: (b: SerializedBoat) => void;
  onAutosaveStatusChange?: (status: import("../hooks/useAutosaveDraft").AutosaveStatus) => void;
  onFeatureSubTabChange?: (tab: FeatureSubTabId) => void;
  /**
   * "istanbul": the Istanbul flow asks house rules and the minimum duration on its
   * own screens, so the shared steps leave those parts out.
   */
  variant?: "istanbul";
  /** Önizleme sitedeki tekne sayfasıyla çizilir (yalnız önizleme adımı okur). */
  listingPreview?: ListingPreviewOptions;
}

function StepShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div>
      <WizardHeading title={title} description={description} />
      <div className="space-y-8">{children}</div>
      <WizardFooterBar>{footer}</WizardFooterBar>
    </div>
  );
}

function BackButton({ onClick, show }: { onClick: () => void; show: boolean }) {
  if (!show) return <span />;
  return <WizardBackButton onClick={onClick} />;
}

/** Label + trailing arrow used by every "Kaydet ve ilerle" action. */
function SaveLabel({ busy }: { busy: boolean }) {
  if (busy) return <>Kaydediliyor…</>;
  return (
    <>
      Kaydet ve ilerle
      <FontAwesomeIcon icon={faArrowRight} className="text-[14px]" aria-hidden />
    </>
  );
}

/* ----------------------- Step 1: Listing model -------------------- */

export function ListingModelStep({
  boat,
  config,
  onSaved,
  goBack,
  syncBoat,
  onAutosaveStatusChange,
}: StepProps) {
  const [selected, setSelected] = useState<string[]>(
    boat.listingModels.map((m) => m.key)
  );
  const [approvalType, setApprovalType] = useState(boat.approvalType);
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);
  const { scheduleSave } = useStepDraftAutosave({
    boatId: boat.id,
    step: OnboardingStep.LISTING_MODEL,
    getPayload: () => ({ listingModelKeys: selected, approvalType }),
    deps: [selected, approvalType],
    onSaved: syncBoat,
    onStatusChange: onAutosaveStatusChange,
  });

  function toggle(key: string) {
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
    scheduleSave(true);
  }

  const packageHint = useMemo(
    () => describeListingModelPackages(selected),
    [selected]
  );

  return (
    <StepShell
      title="Kiralama Modeli"
      description="Saatlik (Hourly/Daily) ve konaklamalı (Overnight/Weekly) modeller farklı zorunlu alan setleri kullanır. Birden fazla seçersen kurallar birleşir."
      footer={
        <>
          <BackButton onClick={goBack} show={false} />
          <Button size="lg"
            disabled={busy || selected.length === 0}
            onClick={() =>
              run(() => api.updateListingModel(boat.id, { listingModelKeys: selected, approvalType }))
            }
          >
            <SaveLabel busy={busy} />
          </Button>
        </>
      }
    >
      <StepValidationAlert fieldErrors={fieldErrors} errorSummary={errorSummary} />
      {packageHint ? (
        <Alert variant="info" className="mb-4">
          {packageHint}
        </Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2" data-field="listingModelKeys">
        {config.listingModels.map((m) => {
          const isSelected = selected.includes(m.key);
          return (
            <label
              key={m.key}
              className={cn(
                tileClass(isSelected),
                "flex cursor-pointer items-start gap-4 p-5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2"
              )}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggle(m.key)}
                className="sr-only"
              />
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition",
                  isSelected ? "bg-white text-brand-500 shadow-sm" : "bg-gray-100 text-gray-500"
                )}
              >
                <FontAwesomeIcon
                  icon={listingModelIcon(m.label || m.key)}
                  className="text-[18px]"
                  aria-hidden
                />
              </span>
              <span className="min-w-0 pr-6">
                <span className="block text-[16px] font-bold leading-snug text-ink">{m.label}</span>
                {LISTING_MODEL_BRIEFS[m.key as keyof typeof LISTING_MODEL_BRIEFS] ? (
                  <span className="mt-1 block text-[13px] leading-relaxed text-gray-500">
                    {LISTING_MODEL_BRIEFS[m.key as keyof typeof LISTING_MODEL_BRIEFS]}
                  </span>
                ) : null}
              </span>
              <TileCheck on={isSelected} />
            </label>
          );
        })}
      </div>
      <div data-field="approvalType" className="border-t border-gray-200 pt-8">
        <SectionTitle hint="Rezervasyon taleplerinin nasıl onaylanacağını seç.">Onay tipi</SectionTitle>
        <ChoiceTiles<"INSTANT" | "MANUAL">
          columns={2}
          ariaLabel="Onay tipi"
          error={!!fieldErrors.approvalType}
          value={approvalType}
          onChange={(v) => {
            setApprovalType(v);
            scheduleSave(true);
          }}
          options={[
            {
              value: "INSTANT",
              label: "Anında onay",
              description: "Misafirin rezervasyonu beklemeden kesinleşir.",
              icon: faBolt,
            },
            {
              value: "MANUAL",
              label: "Manuel onay",
              description: "Her rezervasyon talebini sen onaylarsın.",
              icon: faUserCheck,
            },
          ]}
        />
        {fieldErrors.approvalType ? (
          <p className="mt-2 text-caption text-danger-600">{fieldErrors.approvalType}</p>
        ) : null}
      </div>
    </StepShell>
  );
}

/* ------------------ Step 2: Boat type & features ------------------ */

export function BoatTypeFeaturesStep({
  boat,
  config,
  onSaved,
  goBack,
  onFeatureSubTabChange,
  syncBoat,
  onAutosaveStatusChange,
  variant,
}: StepProps) {
  // İstanbul ilanı: tekne tipi açılır listeden seçilir ("Gezi teknesi" de var), fiyata
  // dahil mürettebat ve kabin ayrıntıları sorulmaz; kabinde tek soru kalır.
  const istanbul = variant === "istanbul";
  const istanbulProfile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const storedCabinUse = istanbulProfile.conditions?.[ISTANBUL_CABIN_CONDITION_KEY];
  const [cabinUse, setCabinUse] = useState<"yes" | "no" | "">(
    storedCabinUse === "yes" || storedCabinUse === "no" ? storedCabinUse : ""
  );
  const initialFeatures = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of boat.features) map[f.key] = f.value ?? "";
    return map;
  }, [boat.features]);

  const [activeTab, setActiveTab] = useState<FeatureSubTabId>("identity");
  // İleri geçiş yalnızca "Kaydet & Devam" ile olur. maxReachedTab, kullanıcının
  // butonla ulaştığı en ileri sekmeyi tutar; sekmeye tıklayarak sadece bu
  // sekmeye kadar (geri) gidilebilir, daha ileriye tıklanamaz.
  const [maxReachedTab, setMaxReachedTab] = useState<FeatureSubTabId>("identity");
  const didInitReached = useRef(false);
  // Kilitli bir sekmeye tıklandığında gösterilen geçici amber uyarı (3 sn sonra kaybolur).
  const [tabWarning, setTabWarning] = useState<FeatureSubTabId | null>(null);
  const tabWarningTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [boatTypeKey, setBoatTypeKey] = useState(boat.boatType?.key ?? "");
  const [values, setValues] = useState<Record<string, string>>(initialFeatures);
  const [engineType, setEngineType] = useState<EngineType | "">(boat.engineType ?? "");
  const [cabinConfigurations, setCabinConfigurations] = useState<CabinConfigurationInput[]>(
    () => toCabinInputs(boat.cabinConfigurations)
  );
  const [noCrewMembers, setNoCrewMembers] = useState(
    boat.features.find((f) => f.key === "number_of_crew_members")?.value === "0"
  );
  const pendingBrandRequestRef = useRef<BrandModelPendingRequest | null>(null);
  const { busy, fieldErrors, run, clearFieldError } = useStepSaver(onSaved);

  // Kullanıcı bir alanı düzenlemeye başlayınca o alanın hatasını temizle;
  // hatalar yalnızca "Kaydet & Devam" sonrası görünür, düzeltince kaybolur.
  const updateValue = useCallback(
    (key: string, value: string) => {
      setValues((v) => ({ ...v, [key]: value }));
      clearFieldError(key);
    },
    [clearFieldError]
  );

  const buildFeaturesPayload = useCallback(() => {
    const features = buildFeatureWritesFromValues(values);
    return {
      boatTypeKey: boatTypeKey || undefined,
      features,
      noCrewMembers: noCrewMembers || undefined,
      ...(engineType ? { engineType } : {}),
      ...(cabinConfigurations.length > 0 ? { cabinConfigurations } : {}),
    };
  }, [values, boatTypeKey, noCrewMembers, engineType, cabinConfigurations]);

  const { flush: flushFeaturesDraft } = useStepDraftAutosave({
    boatId: boat.id,
    step: OnboardingStep.BOAT_TYPE_FEATURES,
    getPayload: buildFeaturesPayload,
    deps: [values, boatTypeKey, noCrewMembers, engineType, cabinConfigurations],
    onSaved: syncBoat,
    onStatusChange: onAutosaveStatusChange,
  });

  const tabErrorCounts = useMemo(() => {
    const counts: Partial<Record<FeatureSubTabId, number>> = {};
    for (const key of Object.keys(fieldErrors)) {
      const tab = featureFieldSubTab(key);
      counts[tab] = (counts[tab] ?? 0) + 1;
    }
    return counts;
  }, [fieldErrors]);

  useEffect(() => {
    prefetchBrandCatalog();
  }, []);

  useEffect(() => {
    onFeatureSubTabChange?.(activeTab);
  }, [activeTab, onFeatureSubTabChange]);

  const hasListingModels = boat.listingModels.length > 0;
  const listingModelKeys = useMemo(
    () => boat.listingModels.map((m) => m.key),
    [boat.listingModels]
  );
  const requiredFeatureKeys = useMemo(() => {
    if (!isResolvedConfig(config)) return new Set<string>();
    return new Set(
      getRequiredFeatureKeysForStep(config.fields, listingModelKeys).filter(
        (key) => !istanbul || !ISTANBUL_SKIPPED_FEATURE_KEYS.includes(key)
      )
    );
  }, [config, listingModelKeys, istanbul]);

  const tabGroups = FEATURE_SUB_TABS.map((tab) => ({
    ...tab,
    groups: filterFeatureGroupsBySubTab(config.featureGroups, tab.id).filter(
      (g) => !istanbul || !ISTANBUL_SKIPPED_FEATURE_GROUPS.includes(g.key)
    ),
  })).filter((t) => t.groups.length > 0);

  // Alanların gerçekten bu tekne konfigürasyonunda gösterilip gösterilmediği.
  // Açık tamamlanma kuralları yalnızca ekranda var olan alanlar için uygulanır;
  // böylece config bir alanı hiç sunmuyorsa sekme kalıcı olarak kilitlenmez.
  const availableFeatureKeys = useMemo(() => {
    const set = new Set<string>();
    for (const group of config.featureGroups) {
      for (const feature of group.features) set.add(feature.key);
    }
    return set;
  }, [config.featureGroups]);

  // Airbnb-style gating within the Features step: a sub-tab can only be opened
  // once the preceding sub-tab is complete. Completion is derived from the
  // existing form state — no extra state is stored. Config-required alanlara ek
  // olarak dokümandaki net zorunlu alanları (tekne adı, kapasite, üretim yılı,
  // boy, motor gücü) de şart koşuyoruz ki sekmeler boşken açılmasın.
  const isFilled = (key: string) => String(values[key] ?? "").trim().length > 0;
  const numGreaterThan = (key: string, min: number) => {
    const n = Number(values[key]);
    return isFilled(key) && Number.isFinite(n) && n > min;
  };
  // Alan config'de yoksa bu kuralı atla (true), varsa gerçek kontrolü uygula.
  const ruleFor = (key: string, check: () => boolean) =>
    availableFeatureKeys.has(key) ? check() : true;
  const requiredKeysForTab = (tab: FeatureSubTabId) =>
    [...requiredFeatureKeys].filter((key) => featureFieldSubTab(key) === tab);

  // Tekne Kimliği: Tip + Marka + Model üçü de dolu olmalı.
  const identityComplete =
    boatTypeKey.trim().length > 0 &&
    (values["manufacturer_brand"] ?? "").trim().length > 0 &&
    (values["model"] ?? "").trim().length > 0;
  const specsComplete =
    identityComplete &&
    requiredKeysForTab("specs").every(isFilled) &&
    ruleFor("boat_name", () => isFilled("boat_name")) &&
    ruleFor("capacity", () => numGreaterThan("capacity", 0)) &&
    ruleFor("year_of_manufacture", () => numGreaterThan("year_of_manufacture", 1900)) &&
    ruleFor("length_ft_m", () => numGreaterThan("length_ft_m", 0));
  const engineComplete =
    specsComplete &&
    engineType.trim().length > 0 &&
    requiredKeysForTab("engine").every(isFilled) &&
    // Motor gücü dolu VEYA motorsuz (yelkenli, motorsuz) seçili olmalı.
    (engineType === EngineType.SAIL_NO_ENGINE ||
      ruleFor("total_engine_power_hp", () => numGreaterThan("total_engine_power_hp", 0)));
  const cabinsComplete =
    engineComplete && requiredKeysForTab("cabins").every(isFilled) && (!istanbul || cabinUse !== "");

  const tabComplete: Record<FeatureSubTabId, boolean> = {
    identity: identityComplete,
    specs: specsComplete,
    engine: engineComplete,
    cabins: cabinsComplete,
  };

  // Sekme sırası ve index yardımcıları.
  const TAB_ID_ORDER = FEATURE_SUB_TABS.map((t) => t.id);
  const tabIndex = (id: FeatureSubTabId) => TAB_ID_ORDER.indexOf(id);
  const lastTabId = TAB_ID_ORDER[TAB_ID_ORDER.length - 1];

  // Ulaşılabilirlik artık tamamlanmaya değil, "Kaydet & Devam" ile ulaşılan en
  // ileri sekmeye (maxReachedTab) bağlı. Geri/aynı sekmeler serbest, ileri kilitli.
  const tabReachable: Record<FeatureSubTabId, boolean> = {
    identity: tabIndex("identity") <= tabIndex(maxReachedTab),
    specs: tabIndex("specs") <= tabIndex(maxReachedTab),
    engine: tabIndex("engine") <= tabIndex(maxReachedTab),
    cabins: tabIndex("cabins") <= tabIndex(maxReachedTab),
  };
  const TAB_LOCK_HINT: Record<FeatureSubTabId, string> = {
    identity: "",
    specs: 'Bu bölüme geçmek için önce "Tekne Kimliği" adımını "Kaydet & Devam" ile tamamlayın.',
    engine: 'Bu bölüme geçmek için önce "Tekne Özellikleri" adımını "Kaydet & Devam" ile tamamlayın.',
    cabins: 'Bu bölüme geçmek için önce "Motor" adımını "Kaydet & Devam" ile tamamlayın.',
  };
  // Kilitli sekmeye tıklandığında amber uyarıyı göster ve 3 sn sonra gizle.
  const showTabWarning = useCallback((id: FeatureSubTabId) => {
    setTabWarning(id);
    if (tabWarningTimeout.current) clearTimeout(tabWarningTimeout.current);
    tabWarningTimeout.current = setTimeout(() => setTabWarning(null), 3000);
  }, []);
  useEffect(() => {
    return () => {
      if (tabWarningTimeout.current) clearTimeout(tabWarningTimeout.current);
    };
  }, []);

  // Kayıtlı tekne verisiyle geri dönen kullanıcılar tamamladıkları sekmelerde
  // serbestçe gezebilsin diye maxReachedTab'ı ilk render'da bir kez ayarla.
  // Bundan sonra ilerleme yalnızca "Kaydet & Devam" butonuyla olur.
  useEffect(() => {
    if (didInitReached.current) return;
    didInitReached.current = true;
    let reached: FeatureSubTabId = "identity";
    if (identityComplete) reached = "specs";
    if (identityComplete && specsComplete) reached = "engine";
    if (identityComplete && specsComplete && engineComplete) reached = "cabins";
    if (reached !== "identity") {
      setMaxReachedTab(reached);
      setActiveTab(reached);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // İlerleme: mevcut sekmeyi taslak olarak kaydet ve bir sonraki alt sekmeye geç.
  const advanceToNextTab = useCallback(() => {
    const next = TAB_ID_ORDER[tabIndex(activeTab) + 1];
    if (!next) return;
    void flushFeaturesDraft();
    setMaxReachedTab((m) => (tabIndex(next) > tabIndex(m) ? next : m));
    setActiveTab(next);
    setTabWarning(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, flushFeaturesDraft]);

  function save() {
    const features = buildFeatureWritesFromValues(values);
    if (istanbul) {
      // Sorulmayan alanların eski değerleri ilanda görünmesin diye boşaltılır.
      const skipped = new Set([
        ...ISTANBUL_SKIPPED_FEATURE_KEYS,
        ...config.featureGroups.filter((g) => ISTANBUL_SKIPPED_FEATURE_GROUPS.includes(g.key)).flatMap((g) => g.features.map((f) => f.key)),
      ]);
      for (const f of boat.features) {
        if (skipped.has(f.key) && (f.value ?? "").trim() !== "") {
          const i = features.findIndex((w) => w.key === f.key);
          if (i >= 0) features.splice(i, 1);
          features.push({ key: f.key, value: "" });
        }
      }
    }
    const payload = {
      boatTypeKey,
      features,
      noCrewMembers: noCrewMembers || undefined,
      engineType: engineType || null,
      cabinConfigurations: istanbul ? [] : cabinConfigurations,
    };

    if (isResolvedConfig(config)) {
      const required = getRequiredFeatureKeysForStep(config.fields, listingModelKeys).filter(
        (key) => !istanbul || !ISTANBUL_SKIPPED_FEATURE_KEYS.includes(key)
      );
      const result = buildBoatTypeFeaturesSchema(required).safeParse(payload);
      if (!result.success) {
        const { fields, message } = buildValidationErrorResponse(result.error);
        return Promise.reject(
          new ApiError(400, message, { code: "VALIDATION_ERROR", fields })
        );
      }
    }

    const pending = pendingBrandRequestRef.current;
    return api
      .updateBoatTypeFeatures(boat.id, payload)
      .then(async (saved) => {
        if (pending?.requestedBrand.trim()) {
          await api.createBrandModelRequest({
            requestedBrand: pending.requestedBrand.trim(),
            requestedModel: pending.requestedModel?.trim() || null,
            boatTypeKey,
          });
        }
        // Kabin cevabı İstanbul profilinin koşullarında durur (ilanda koşullarla görünür).
        if (istanbul && cabinUse && cabinUse !== storedCabinUse) {
          return api.updateIstanbulProfile(boat.id, {
            conditions: { ...(istanbulProfile.conditions ?? {}), [ISTANBUL_CABIN_CONDITION_KEY]: cabinUse },
          });
        }
        return saved;
      });
  }

  return (
    <StepShell
      title="Özellikler"
      description="Tekne, motor ve kabin bilgilerini doldur. Alanlar kiralama modeline göre filtrelenir."
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button size="lg"
            disabled={
              busy ||
              !boatTypeKey ||
              !hasListingModels ||
              // Aktif sekmenin zorunlu alanları dolmadan devam edilemez.
              // Kabin + Tuvalet son sekme; tam doğrulama kaydetme anında çalışır.
              (activeTab !== lastTabId && !tabComplete[activeTab])
            }
            onClick={() => {
              // Ara sekmelerde: taslağı kaydet ve bir sonraki alt sekmeye geç.
              if (activeTab !== lastTabId) {
                advanceToNextTab();
                return;
              }
              // Son sekmede: tam doğrulama + kayıt, ardından sonraki adıma geç.
              run(save, {
                onValidation: (errors) => {
                  const tab = firstSubTabWithErrors(errors);
                  if (tab) {
                    setMaxReachedTab((m) => (tabIndex(tab) > tabIndex(m) ? tab : m));
                    setActiveTab(tab);
                  }
                },
              });
            }}
          >
            <SaveLabel busy={busy} />
          </Button>
        </>
      }
    >
      {/* "X alan kontrol edilmeli" banner'ı hiçbir durumda gösterilmez; hatalar
          yalnızca ilgili alanın altında inline gösteriliyor ve hatalı sekme
          kırmızı nokta ile işaretleniyor. */}
      {!hasListingModels ? (
        <Alert variant="info">Önce 1. adımda kiralama modeli seçmelisin.</Alert>
      ) : null}

      <div>
        <SubStepTabs
          items={FEATURE_SUB_TABS.map((t) => ({
            id: t.id,
            label: t.label,
            disabled: !tabReachable[t.id],
            lockedHint: TAB_LOCK_HINT[t.id],
            badge: !tabReachable[t.id] ? (
              <FontAwesomeIcon icon={faLock} className="text-[11px]" aria-hidden />
            ) : tabErrorCounts[t.id] && tabErrorCounts[t.id]! > 0 ? (
              <span
                className="inline-flex h-2 w-2 rounded-full bg-danger-500"
                aria-label={`${tabErrorCounts[t.id]} hatalı alan`}
              />
            ) : // Ulaşılmış, aktif olmayan ve tamamlanmış önceki sekmelerde yeşil tik.
            t.id !== activeTab && tabComplete[t.id] ? (
              <FontAwesomeIcon
                icon={faCheck}
                className="text-[11px] text-success-600"
                aria-label="Tamamlandı"
              />
            ) : undefined,
          }))}
          activeId={activeTab}
          onChange={(id) => {
            void flushFeaturesDraft();
            setActiveTab(id as FeatureSubTabId);
            setTabWarning(null);
          }}
          onLockedClick={(id) => showTabWarning(id as FeatureSubTabId)}
        />
        {tabWarning ? (
          <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-amber-600">
            <FontAwesomeIcon icon={faTriangleExclamation} className="text-[12px]" aria-hidden />
            {TAB_LOCK_HINT[tabWarning]}
          </p>
        ) : null}
      </div>

      {activeTab === "identity" ? (
        <section className="space-y-8">
          <div data-field="boatTypeKey">
            <SectionTitle hint="Teknenin tipini, markasını ve modelini seç. Bu bilgiler ilanının kimliğini oluşturur.">
              Tekneni en iyi hangisi tanımlıyor?
              <span className="ml-0.5 text-danger-500" aria-hidden>
                *
              </span>
            </SectionTitle>
            <ChoiceTiles
              ariaLabel="Tekne tipi"
              error={!!fieldErrors.boatTypeKey}
              value={boatTypeKey}
              onChange={(v) => {
                setBoatTypeKey(v);
                clearFieldError("boatTypeKey");
              }}
              options={config.boatTypes
                // "Gezi teknesi" gibi tipler yalnız İstanbul ilanlarında listelenir.
                .filter((t) => istanbul || !ISTANBUL_ONLY_BOAT_TYPES.includes(t.key))
                .map((t) => ({ value: t.key, label: getBoatTypeLabel(t.key, t.label) }))}
            />
            {fieldErrors.boatTypeKey ? (
              <p className="mt-2 text-caption text-danger-600">{fieldErrors.boatTypeKey}</p>
            ) : null}
          </div>

          <div className="space-y-5 border-t border-gray-200 pt-8">
            <SectionTitle>Marka ve model</SectionTitle>
            <BrandModelFields
              boatTypeKey={boatTypeKey}
              values={values}
              isGulet={isGuletBoatType(boatTypeKey)}
              allowCustomBuilt={istanbul}
              fieldErrors={fieldErrors}
              onChange={updateValue}
              onPendingRequestChange={(req) => {
                pendingBrandRequestRef.current = req;
              }}
            />
          </div>
        </section>
      ) : null}

      {activeTab === "specs" && !istanbul ? (
        <p className="text-[14px] leading-relaxed text-gray-500">{SPECS_NUMERIC_HINT}</p>
      ) : null}

      {activeTab === "engine" ? (
        <div data-field="engineType">
          <SectionTitle>Motor tipi</SectionTitle>
          <ChoiceTiles<EngineType>
            ariaLabel="Motor tipi"
            error={!!fieldErrors.engineType}
            value={engineType}
            onChange={(v) => {
              setEngineType(v);
              clearFieldError("engineType");
            }}
            options={Object.values(EngineType).map((type) => ({
              value: type,
              label: ENGINE_TYPE_LABELS[type],
            }))}
          />
          {fieldErrors.engineType ? (
            <p className="mt-2 text-caption text-danger-600">{fieldErrors.engineType}</p>
          ) : null}
        </div>
      ) : null}

      {activeTab === "cabins" ? (
        <>
          <p className="text-[14px] leading-relaxed text-gray-500">{CABINS_REQUIRED_HINT}</p>
          <CrewFieldsSection
            values={values}
            noCrewMembers={noCrewMembers}
            fieldErrors={fieldErrors}
            requiredKeys={requiredFeatureKeys}
            onChange={updateValue}
            onNoCrewMembersChange={setNoCrewMembers}
            hideIncludedInPrice={istanbul}
          />
          {istanbul ? (
            <section data-field="cabinUse">
              <SectionTitle hint="İlanda tekne koşullarıyla birlikte görünür.">Müşteriye kabin kullandırılıyor mu?</SectionTitle>
              <div role="radiogroup" aria-label="Müşteriye kabin kullandırılıyor mu?" className="inline-flex gap-1 rounded-full bg-gray-100 p-1">
                {(
                  [
                    ["yes", "Kullandırılır"],
                    ["no", "Kullandırılmaz"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={cabinUse === value}
                    onClick={() => setCabinUse(value)}
                    className={cn(
                      "h-11 min-w-[140px] rounded-full px-5 text-[15px] font-semibold transition",
                      cabinUse === value ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <CabinConfigurationSection
              configurations={cabinConfigurations}
              onChange={setCabinConfigurations}
            />
          )}
        </>
      ) : null}

      <FeatureFieldsGrid
        groups={tabGroups.find((t) => t.id === activeTab)?.groups ?? []}
        values={values}
        engineType={engineType || null}
        fieldErrors={fieldErrors}
        requiredKeys={requiredFeatureKeys}
        onChange={updateValue}
        selectNumbers={istanbul}
      />
    </StepShell>
  );
}

/* ------------------------ Step 3: Amenities ----------------------- */

interface AmenityState {
  included: boolean;
  isExtra: boolean;
  extraPrice: string;
}

/** Donanım kategori anahtarlarının Türkçe etiketleri. */
const AMENITY_CATEGORY_LABELS_TR: Record<string, string> = {
  interior_equipment: "İç Donanım",
  kitchen_equipment: "Mutfak",
  other_amenities: "Diğer",
  entertainment: "Eğlence",
  security: "Güvenlik",
  navigation: "Seyir",
  deck: "Güverte",
};

function amenityCategoryLabel(key: string, fallback: string): string {
  return AMENITY_CATEGORY_LABELS_TR[key] ?? fallback;
}

export function AmenitiesStep({
  boat,
  config,
  onSaved,
  goBack,
  syncBoat,
  onAutosaveStatusChange,
  variant,
}: StepProps) {
  const initial = useMemo(() => {
    const map: Record<string, AmenityState> = {};
    for (const a of boat.amenities) {
      map[a.key] = {
        included: a.isIncluded,
        isExtra: a.isExtra,
        extraPrice: a.extraPrice != null ? String(a.extraPrice) : "",
      };
    }
    return map;
  }, [boat.amenities]);

  // Yalnız İstanbul'da sorulan donanımlar (WC, mutfak, yangın söndürücü …) genel akışta listelenmez.
  const categories = useMemo(
    () =>
      variant === "istanbul"
        ? config.amenityCategories
        : config.amenityCategories
            .map((c) => ({ ...c, amenities: c.amenities.filter((a) => !ISTANBUL_ONLY_AMENITIES.includes(a.key)) }))
            .filter((c) => c.amenities.length > 0),
    [config.amenityCategories, variant]
  );
  const modelKeys = useMemo(() => boat.listingModels.map((m) => m.key), [boat.listingModels]);
  const requiredAmenityKeys = useMemo(() => {
    if (!isResolvedConfig(config)) return [];
    return getRequiredAmenityKeys(config.fields, modelKeys);
  }, [config, modelKeys]);
  const amenityLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const cat of categories) {
      for (const a of cat.amenities) map[a.key] = getFieldLabel(a);
    }
    return map;
  }, [categories]);

  const [activeCategory, setActiveCategory] = useState(categories[0]?.key ?? "");

  // Sayfa kaydırıldıkça üstteki kategori çipi görünür bölümü takip eder.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || categories.length < 2) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setActiveCategory(visible.target.id.replace("amenity-cat-", ""));
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );
    for (const c of categories) {
      const el = document.getElementById(`amenity-cat-${c.key}`);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [categories]);
  const [state, setState] = useState<Record<string, AmenityState>>(initial);
  const [showSummary, setShowSummary] = useState(false);
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  const selectedByCategory = useMemo(
    () =>
      categories
        .map((cat) => ({
          key: cat.key,
          label: cat.label,
          items: cat.amenities.filter(
            (a) => state[a.key]?.included || state[a.key]?.isExtra
          ),
        }))
        .filter((c) => c.items.length > 0),
    [categories, state]
  );
  const totalSelected = useMemo(
    () => Object.values(state).filter((v) => v.included || v.isExtra).length,
    [state]
  );
  const totalExtraPrice = useMemo(
    () =>
      Object.values(state).reduce(
        (sum, v) => (v.isExtra ? sum + (Number(v.extraPrice) || 0) : sum),
        0
      ),
    [state]
  );
  const extraCount = useMemo(
    () => Object.values(state).filter((v) => v.isExtra).length,
    [state]
  );

  const buildSavePayload = useCallback(
    () => ({
      amenities: Object.entries(state)
        .filter(([, v]) => v.included || v.isExtra)
        .map(([amenityKey, v]) => ({
          amenityKey,
          isIncluded: v.included && !v.isExtra,
          isExtra: v.isExtra,
          extraPrice: v.isExtra ? Number(v.extraPrice || 0) : null,
          currency: v.isExtra ? "TRY" : null,
        })),
    }),
    [state]
  );

  const categoryErrorCounts = useMemo(() => {
    const counts: Partial<Record<string, number>> = {};
    for (const key of Object.keys(fieldErrors)) {
      const cat = categories.find((c) => c.amenities.some((a) => a.key === key));
      if (cat) counts[cat.key] = (counts[cat.key] ?? 0) + 1;
    }
    return counts;
  }, [fieldErrors, categories]);

  const buildAmenitiesPayload = buildSavePayload;

  const { scheduleSave: scheduleAmenitiesSave } = useStepDraftAutosave({
    boatId: boat.id,
    step: OnboardingStep.AMENITIES,
    getPayload: buildAmenitiesPayload,
    deps: [state],
    onSaved: syncBoat,
    onStatusChange: onAutosaveStatusChange,
  });

  function set(key: string, patch: Partial<AmenityState>) {
    setState((s) => ({
      ...s,
      [key]: { included: false, isExtra: false, extraPrice: "", ...s[key], ...patch },
    }));
    scheduleAmenitiesSave(true);
  }

  function save() {
    const payload = buildSavePayload();

    const result = buildAmenitiesSchema(requiredAmenityKeys).safeParse(payload);
    if (!result.success) {
      const { fields, message } = buildValidationErrorResponse(result.error);
      return Promise.reject(
        new ApiError(400, message, { code: "VALIDATION_ERROR", fields })
      );
    }

    return api.updateAmenities(boat.id, payload);
  }

  return (
    <StepShell
      title="Donanımlar"
      description="Teknende bulunan donanımları işaretle. Olmayan donanımları boş bırakman yeterli — hiçbiri işaretlenmek zorunda değil."
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button size="lg"
            disabled={busy || boat.listingModels.length === 0}
            onClick={() => setShowSummary(true)}
          >
            <SaveLabel busy={busy} />
          </Button>
        </>
      }
    >
      <StepValidationAlert
        fieldErrors={fieldErrors}
        errorSummary={errorSummary}
        fieldLabels={amenityLabels}
      />
      {boat.listingModels.length === 0 ? (
        <Alert variant="info">Önce 1. adımda kiralama modeli seçmelisin.</Alert>
      ) : null}
      {config.amenityCategories.length === 0 && boat.listingModels.length > 0 ? (
        <Alert variant="info">Bu kiralama modeli için donanım listesi yok.</Alert>
      ) : null}

      {categories.length > 1 ? (
        <nav
          aria-label="Donanım kategorileri"
          className="sticky top-[var(--bw-sticky-top,68px)] z-20 -mx-5 flex gap-2 overflow-x-auto border-b border-gray-100 bg-white/95 px-5 py-3 backdrop-blur [scrollbar-width:none] sm:top-[var(--bw-sticky-top-sm,76px)] sm:-mx-1 sm:px-1 [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((c) => {
            const count = c.amenities.filter(
              (a) => state[a.key]?.included || state[a.key]?.isExtra
            ).length;
            const hasError = !!categoryErrorCounts[c.key];
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  setActiveCategory(c.key);
                  document
                    .getElementById(`amenity-cat-${c.key}`)
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13.5px] font-semibold transition",
                  activeCategory === c.key
                    ? "border-ink bg-ink text-white"
                    : "border-gray-200 bg-white text-gray-600 hover:border-gray-400 hover:text-ink"
                )}
              >
                {amenityCategoryLabel(c.key, c.label)}
                {count > 0 ? (
                  <span
                    className={cn(
                      "grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold",
                      activeCategory === c.key ? "bg-white/20 text-white" : "bg-brand-50 text-brand-600"
                    )}
                  >
                    {count}
                  </span>
                ) : null}
                {hasError ? (
                  <span
                    className="inline-flex h-2 w-2 rounded-full bg-danger-500"
                    aria-label={`${categoryErrorCounts[c.key]} hatalı donanım`}
                  />
                ) : null}
              </button>
            );
          })}
        </nav>
      ) : null}

      {categories.map((cat) => (
        <section key={cat.key} id={`amenity-cat-${cat.key}`} className="scroll-mt-40 sm:scroll-mt-44">
          <SectionTitle>{amenityCategoryLabel(cat.key, cat.label)}</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {cat.amenities.map((a) => {
              const st = state[a.key] ?? {
                included: false,
                isExtra: false,
                extraPrice: "",
              };
              const isChecked = st.included || st.isExtra;
              const allowExtra = a.canBeExtra && amenityCategoryAllowsExtra(cat.key);
              const hasError = !!fieldErrors[a.key];
              const toggleCard = () =>
                set(a.key, {
                  included: !isChecked,
                  isExtra: !isChecked ? st.isExtra : false,
                });
              return (
                <div
                  key={a.key}
                  data-field={a.key}
                  role="checkbox"
                  aria-checked={isChecked}
                  tabIndex={0}
                  onClick={toggleCard}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleCard();
                    }
                  }}
                  className={cn(
                    tileClass(isChecked, hasError),
                    "flex min-h-[76px] cursor-pointer select-none flex-col justify-center py-3.5 pl-4 pr-9"
                  )}
                >
                  <p className="text-[14.5px] font-semibold leading-snug">
                    {getFieldLabel(a)}
                    {requiredAmenityKeys.includes(a.key) ? (
                      <span className="ml-0.5 text-danger-500" aria-hidden>
                        *
                      </span>
                    ) : null}
                  </p>
                  <TileCheck on={isChecked} />

                  {isChecked && allowExtra ? (
                    <div
                      className="mt-2 flex flex-wrap items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <label className="flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={st.isExtra}
                          onChange={(e) => set(a.key, { isExtra: e.target.checked })}
                          className="h-3.5 w-3.5 accent-brand-500"
                        />
                        <span className="text-xs font-medium text-gray-600">Ekstra ücretli</span>
                      </label>
                      {st.isExtra ? (
                        <div className="flex items-center gap-1" data-field={`${a.key}-price`}>
                          <span className="text-xs text-gray-500">₺</span>
                          <input
                            type="number"
                            min={1}
                            placeholder="0"
                            value={st.extraPrice}
                            onChange={(e) => set(a.key, { extraPrice: e.target.value })}
                            aria-label={`${getFieldLabel(a)} ekstra ücreti`}
                            className={cn(
                              "w-20 rounded-lg border bg-white px-2 py-1 text-xs text-ink focus:outline-none",
                              hasError
                                ? "border-danger-400 focus:border-danger-500"
                                : "border-gray-300 focus:border-brand-500"
                            )}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {hasError ? (
                    <p className="mt-1 text-caption text-danger-600">{fieldErrors[a.key]}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <Modal
        open={showSummary}
        onClose={() => setShowSummary(false)}
        title="Seçilen Donanımlar — Özet"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowSummary(false)}
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:border-gray-400 hover:text-gray-900"
            >
              <FontAwesomeIcon icon={faArrowLeft} className="text-[13px]" aria-hidden />
              Geri Dön, Düzenle
            </button>
            <Button size="lg"
              disabled={busy}
              onClick={() => {
                setShowSummary(false);
                run(save, {
                  onValidation: (errors) => {
                    const firstKey = Object.keys(errors)[0];
                    if (!firstKey) return;
                    const cat = categories.find((c) =>
                      c.amenities.some((a) => a.key === firstKey)
                    );
                    if (cat) setActiveCategory(cat.key);
                  },
                });
              }}
            >
              Onayla &amp; Devam
            </Button>
          </>
        }
      >
        {totalSelected === 0 ? (
          <p className="text-body-sm text-gray-500">
            Henüz donanım seçmedin. Teknende bulunan donanımları işaretlemen önerilir; yine
            de bu adımı boş geçebilirsin.
          </p>
        ) : (
          <div className="space-y-4">
            <p className="text-body-sm text-gray-500">
              Toplam {totalSelected} donanım seçtin. Ekstra ücretli olanların fiyatını
              aşağıdan düzenleyebilirsin; değişiklikler otomatik kaydedilir.
            </p>
            {selectedByCategory.map((cat) => (
              <div key={cat.key}>
                <h4 className="mb-2 text-caption font-semibold uppercase tracking-wide text-gray-400">
                  {amenityCategoryLabel(cat.key, cat.label)}
                </h4>
                <div className="space-y-1.5">
                  {cat.items.map((a) => {
                    const st = state[a.key];
                    const isExtra = !!st?.isExtra;
                    return (
                      <div
                        key={a.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2"
                      >
                        <span className="flex min-w-0 items-center gap-2 text-[13px] text-ink">
                          <span
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              isExtra ? "bg-amber-500" : "bg-emerald-500"
                            )}
                            aria-hidden
                          />
                          <span className="truncate">{getFieldLabel(a)}</span>
                        </span>
                        {isExtra ? (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Input
                              type="number"
                              min={1}
                              value={st?.extraPrice ?? ""}
                              error={!!fieldErrors[a.key]}
                              onChange={(e) => set(a.key, { extraPrice: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") e.currentTarget.blur();
                              }}
                              className="h-9 w-20 text-right"
                              placeholder="0"
                              aria-label={`${getFieldLabel(a)} ekstra ücreti`}
                            />
                            <span className="text-[13px] text-gray-500">₺</span>
                          </div>
                        ) : (
                          <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600">
                            Fiyata dahil
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {extraCount > 0 ? (
              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                <span className="text-body-sm text-gray-600">
                  {extraCount} ekstra ücretli seçenek
                </span>
                <span className="text-body-sm font-semibold text-ink">
                  Toplam ₺{totalExtraPrice.toLocaleString("tr-TR")}
                </span>
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </StepShell>
  );
}

/* ------------------------ Step 4: Location ---------------------- */

export function LocationStep({
  boat,
  config,
  onSaved,
  goBack,
  syncBoat,
  onAutosaveStatusChange,
}: StepProps) {
  const locationFields = getConfigFieldsForStep(config, OnboardingStep.LOCATION);
  const formFields = locationFields.filter((f) =>
    (LOCATION_FORM_FIELD_KEYS as readonly string[]).includes(f.key)
  );
  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const googleMapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;

  const initialFeatures = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of boat.features) map[f.key] = f.value ?? "";
    return map;
  }, [boat.features]);

  const [values, setValues] = useState<Record<string, string>>(initialFeatures);
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  const [knownLocations, setKnownLocations] = useState<string[]>([]);
  useEffect(() => {
    api.getLocationSuggestions().then(setKnownLocations).catch(() => {});
  }, []);

  const savedPlaceId = initialFeatures.google_place_id ?? "";
  const buildFeatures = useCallback(() => {
    const features: Array<{ key: string; value: string | null }> = LOCATION_FIELD_KEYS.map((key) => ({
      key,
      value: values[key]?.trim() || "",
    })).filter((f) => f.value);
    // A free pin no longer marks the Google place picked earlier: clear the saved id.
    if (!values.google_place_id && savedPlaceId) features.push({ key: "google_place_id", value: null });
    return features;
  }, [values, savedPlaceId]);

  useStepDraftAutosave({
    boatId: boat.id,
    step: OnboardingStep.LOCATION,
    getPayload: () => ({ features: buildFeatures() }),
    deps: [values],
    onSaved: syncBoat,
    onStatusChange: onAutosaveStatusChange,
  });

  function save() {
    return api.updateLocation(boat.id, { features: buildFeatures() });
  }

  const pickerValue = {
    latitude: values.latitude ? Number.parseFloat(values.latitude) : null,
    longitude: values.longitude ? Number.parseFloat(values.longitude) : null,
    address: values.address || null,
    marina: values.marina || null,
    city: values.city || null,
    region: values.region || null,
    country: values.country || null,
    placeId: values.google_place_id || null,
  };

  return (
    <StepShell
      title="Konum"
      description="Marina veya limanı ara, ardından teknenin kalktığı yeri haritada iğneyle işaretle."
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button size="lg"
            disabled={busy || boat.listingModels.length === 0}
            onClick={() => run(save)}
          >
            <SaveLabel busy={busy} />
          </Button>
        </>
      }
    >
      <StepValidationAlert fieldErrors={fieldErrors} errorSummary={errorSummary} />
      {boat.listingModels.length === 0 ? (
        <Alert variant="info">Önce 1. adımda kiralama modeli seçmelisin.</Alert>
      ) : null}

      <LocationPicker
        apiKey={googleMapsApiKey}
        mapId={googleMapId}
        value={pickerValue}
        knownLocations={knownLocations}
        onChange={(next) => {
          setValues((prev) => ({
            ...prev,
            latitude: next.latitude != null ? String(next.latitude) : "",
            longitude: next.longitude != null ? String(next.longitude) : "",
            address: next.address ?? prev.address ?? "",
            marina: next.marina ?? prev.marina ?? "",
            city: next.city ?? prev.city ?? "",
            region: next.region ?? prev.region ?? "",
            country: next.country ?? prev.country ?? "",
            google_place_id: next.placeId ?? "",
          }));
        }}
      />

      {formFields.length > 0 ? (
        <div className="space-y-5 border-t border-gray-200 pt-8">
          <SectionTitle>Adres bilgileri</SectionTitle>
          {formFields.map((f) => (
            <div key={f.key} data-field={f.key}>
              <Field label={getFieldLabel(f)} error={fieldErrors[f.key]}>
                <Input
                  value={values[f.key] ?? ""}
                  error={!!fieldErrors[f.key]}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                />
              </Field>
            </div>
          ))}
        </div>
      ) : null}
    </StepShell>
  );
}

/* ------------------- Step 5: Description & rules ------------------ */

/**
 * Fixed boat-rule toggles shown in the Description step. Answers are stored as
 * booleans inside the boat's `structuredRules` JSON (no schema change needed);
 * `readFieldValues` reads them back automatically. `alcohol_allowed` and
 * `outside_food_drink_allowed` reuse the existing seed keys for backwards
 * compatibility; the rest are description-only rule keys.
 */
const BOAT_RULE_TOGGLES: { key: string; label: string }[] = [
  { key: "outside_food_drink_allowed", label: "Dışarıdan yiyecek/içecek getirilebilir" },
  { key: "alcohol_allowed", label: "Alkol tüketimi serbesttir" },
  { key: "smoking_outdoor_only", label: "Sigara içilebilir (sadece açık alanda)" },
  { key: "pets_not_allowed", label: "Evcil hayvan kabul edilmez" },
  { key: "crew_instructions_mandatory", label: "Mürettebat talimatlarına uymak zorunludur" },
  { key: "diving_swimming_allowed", label: "Dalış/yüzme izinlidir" },
  { key: "music_system_allowed", label: "Müzik/ses sistemi kullanılabilir" },
  { key: "no_shoes_onboard", label: "Tekne içinde ayakkabı giyilemez" },
];

function RuleYesNoToggle({
  value,
  onChange,
}: {
  value: string | boolean | undefined;
  // `null` clears the selection (rule left unanswered).
  onChange: (val: boolean | null) => void;
}) {
  const yes = value === true || value === "true";
  const no = value === false || value === "false";
  const pill = (active: boolean, tone: "yes" | "no") =>
    cn(
      "inline-flex h-10 min-w-[76px] items-center justify-center gap-1.5 rounded-full border px-4 text-[14px] font-semibold transition-all",
      active
        ? tone === "yes"
          ? "border-brand-500 bg-brand-500 text-white"
          : "border-ink bg-ink text-white"
        : "border-gray-300 bg-white text-gray-600 hover:border-ink hover:text-ink"
    );
  return (
    <div className="flex shrink-0 gap-2">
      <button
        type="button"
        className={pill(yes, "yes")}
        aria-pressed={yes}
        onClick={() => onChange(yes ? null : true)}
      >
        {yes ? <FontAwesomeIcon icon={faCheck} className="text-[11px]" aria-hidden /> : null}
        Evet
      </button>
      <button
        type="button"
        className={pill(no, "no")}
        aria-pressed={no}
        onClick={() => onChange(no ? null : false)}
      >
        {no ? <FontAwesomeIcon icon={faCheck} className="text-[11px]" aria-hidden /> : null}
        Hayır
      </button>
    </div>
  );
}

/** Başlık ve açıklama sınırları; sunucudaki şemayla aynı (buildDescriptionRulesSchema). */
const TITLE_MIN = 3;
const TITLE_MAX = 120;
const DESCRIPTION_MAX = 5000;
/** Yapay zekâ sunucuda kapalıysa (503) bu sekmede kendiliğinden yeniden denenmez. */
const AI_OFF_KEY = "ahoy-listing-ai-off";

/** Alanın altındaki sınır yazısı ve sağda yazılan / en fazla sayacı. */
function CharHint({ text, count, max }: { text: string; count: number; max: number }) {
  return (
    <span className="flex items-start justify-between gap-4">
      <span>{text}</span>
      <span className={cn("shrink-0 tabular-nums", count >= max ? "font-semibold text-danger-600" : undefined)}>
        {count.toLocaleString("tr-TR")}/{max.toLocaleString("tr-TR")}
      </span>
    </span>
  );
}

export function DescriptionRulesStep({
  boat,
  config,
  onSaved,
  goBack,
  syncBoat,
  onAutosaveStatusChange,
  variant,
}: StepProps) {
  const istanbul = variant === "istanbul";
  const stepFields = getConfigFieldsForStep(config, OnboardingStep.DESCRIPTION_RULES);
  const initialValues = useMemo(
    () => readFieldValues(boat, stepFields),
    [boat, stepFields]
  );
  const [values, setValues] = useState<FieldValueMap>(initialValues);
  const { busy, fieldErrors, errorSummary, run, clearFieldError, setFieldErrors } = useStepSaver(onSaved);

  useStepDraftAutosave({
    boatId: boat.id,
    step: OnboardingStep.DESCRIPTION_RULES,
    getPayload: () => ({
      title: String(values.listing_title ?? boat.title ?? "").trim(),
      description: String(values.description ?? ""),
      fieldValues: values,
    }),
    deps: [values, boat.title],
    onSaved: syncBoat,
    onStatusChange: onAutosaveStatusChange,
  });

  function setValue(key: string, value: string | boolean) {
    setValues((v) => ({ ...v, [key]: value }));
    clearFieldError(key);
  }

  // Rule toggles are tri-state: `null` removes the key entirely so the rule is
  // saved as "unanswered" (structuredRules is replaced, not merged, server-side).
  function setRule(key: string, value: boolean | null) {
    setValues((v) => {
      if (value === null) {
        const next = { ...v };
        delete next[key];
        return next;
      }
      return { ...v, [key]: value };
    });
  }

  /* Ahoy AI: başlık ve açıklamayı önceki adımların bilgileriyle yazar. */
  const aiEnabled = istanbul;
  const [ai, setAi] = useState<{ state: "idle" | "busy" | "done" | "error"; message?: string }>({ state: "idle" });
  const [beforeAi, setBeforeAi] = useState<{ title: string; description: string } | null>(null);
  const aiStarted = useRef(false);
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const writeWithAi = useCallback(async () => {
    setAi({ state: "busy" });
    try {
      const text = await api.writeListingText(boat.id);
      const v = valuesRef.current;
      setBeforeAi({ title: String(v.listing_title ?? ""), description: String(v.description ?? "") });
      setValues((prev) => ({ ...prev, listing_title: text.title, description: text.description }));
      clearFieldError("listing_title");
      clearFieldError("description");
      setAi({ state: "done" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        try {
          sessionStorage.setItem(AI_OFF_KEY, "1");
        } catch {
          /* gizli sekme */
        }
      }
      setAi({
        state: "error",
        message: err instanceof ApiError && err.message ? err.message : "Metin şu an yazılamadı. Biraz sonra yeniden dene ya da kendin yaz.",
      });
    }
  }, [boat.id, clearFieldError]);

  // İlk gelişte başlık da açıklama da boşsa kendiliğinden yazar (bir kez).
  useEffect(() => {
    if (!aiEnabled || aiStarted.current) return;
    aiStarted.current = true;
    let off = false;
    try {
      off = sessionStorage.getItem(AI_OFF_KEY) === "1";
    } catch {
      /* gizli sekme */
    }
    const empty = !String(values.listing_title ?? "").trim() && !String(values.description ?? "").trim();
    if (empty && !off) void writeWithAi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiEnabled]);

  function undoAi() {
    if (!beforeAi) return;
    setValues((v) => ({ ...v, listing_title: beforeAi.title, description: beforeAi.description }));
    setBeforeAi(null);
    setAi({ state: "idle" });
  }

  function save() {
    const title = String(values.listing_title ?? boat.title ?? "").trim();
    const payload = {
      title,
      description: String(values.description ?? ""),
      fieldValues: values,
    };

    if (isResolvedConfig(config)) {
      const modelKeys = boat.listingModels.map((m) => m.key);
      const required = getRequiredDescriptionFieldKeys(config.fields, modelKeys);
      // Pet policy is no longer required; boat rules are optional too.
      const result = buildDescriptionRulesSchema(required, []).safeParse(payload);
      if (!result.success) {
        const { fields, message } = buildValidationErrorResponse(result.error);
        return Promise.reject(
          new ApiError(400, message, { code: "VALIDATION_ERROR", fields })
        );
      }
    }

    return api.updateDescriptionRules(boat.id, payload);
  }

  const hasTitle = stepFields.some((f) => f.key === "listing_title");
  const hasDescription = stepFields.some((f) => f.key === "description");
  const descriptionRequired =
    isResolvedConfig(config) &&
    getRequiredDescriptionFieldKeys(config.fields, boat.listingModels.map((m) => m.key)).includes("description");

  const titleText = String(values.listing_title ?? "");
  const descriptionText = String(values.description ?? "");
  const canSave = boat.listingModels.length > 0;

  /** Eksikler sunucuya gitmeden, alanın altında söylenir. */
  function check(): boolean {
    const errors: Record<string, string> = {};
    if (hasTitle) {
      const length = titleText.trim().length;
      if (length === 0) errors.listing_title = "İlan başlığını yaz.";
      else if (length < TITLE_MIN) errors.listing_title = `Başlık en az ${TITLE_MIN} karakter olmalı.`;
      else if (length > TITLE_MAX) errors.listing_title = `Başlık en fazla ${TITLE_MAX} karakter olabilir.`;
    }
    if (hasDescription) {
      if (descriptionRequired && descriptionText.trim().length === 0) errors.description = "Açıklamayı yaz.";
      else if (descriptionText.length > DESCRIPTION_MAX) {
        errors.description = `Açıklama en fazla ${DESCRIPTION_MAX.toLocaleString("tr-TR")} karakter olabilir.`;
      }
    }
    if (Object.keys(errors).length === 0) return true;
    setFieldErrors(errors);
    requestAnimationFrame(() => focusFirstFieldError(errors));
    return false;
  }

  const ruleErrors = BOAT_RULE_TOGGLES.map((r) => fieldErrors[r.key]).find(Boolean);

  return (
    <StepShell
      title={istanbul ? "İlanına bir başlık ve açıklama yaz" : "Açıklama ve Politikalar"}
      description={
        istanbul
          ? "Başlık aramalarda ilk görünen şeydir. Ahoy AI, önceki adımlarda girdiğin bilgilerle ikisini de yazar; sen dilediğin gibi düzeltebilirsin."
          : "İlan başlığı, açıklama ve tekne kurallarını gir. Kurallar opsiyoneldir."
      }
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button
            size="lg"
            disabled={busy || !canSave}
            onClick={() => {
              if (check()) void run(save);
            }}
          >
            <SaveLabel busy={busy} />
          </Button>
        </>
      }
    >
      {/* Başlık ve açıklama hataları alanın altında yazar; üstte yalnız diğerleri özetlenir. */}
      <StepValidationAlert
        fieldErrors={Object.fromEntries(
          Object.entries(fieldErrors).filter(([key]) => key !== "listing_title" && key !== "description")
        )}
        errorSummary={errorSummary}
      />
      {boat.listingModels.length === 0 ? (
        <Alert variant="info">Önce 1. adımda kiralama modeli seçmelisin.</Alert>
      ) : null}

      {hasTitle || hasDescription ? (
        <section className="space-y-5">
          <SectionTitle>İlan Başlığı ve Açıklaması</SectionTitle>
          {aiEnabled ? (
            <div className="rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50 to-teal-50 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                <AiSparkle size={40} busy={ai.state === "busy"} className="h-9 w-9 sm:h-10 sm:w-10" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15.5px] font-semibold text-ink">
                    {ai.state === "busy" ? "Ahoy AI yazıyor…" : "Ahoy AI ile yaz"}
                  </p>
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-gray-600">
                    Önceki adımlarda girdiğin bilgilerden, bütün ilanlarla aynı düzende bir başlık ve açıklama
                    yazar. Sonra dilediğin gibi değiştirebilirsin.
                  </p>
                </div>
                </div>
                <Button
                  variant="outline"
                  size="md"
                  className="shrink-0 bg-white"
                  disabled={ai.state === "busy"}
                  onClick={() => void writeWithAi()}
                >
                  {ai.state === "busy" ? (
                    <>
                      <Spinner className="h-4 w-4" /> Yazıyor…
                    </>
                  ) : titleText.trim() || descriptionText.trim() ? (
                    "Yeniden yaz"
                  ) : (
                    "Yaz"
                  )}
                </Button>
              </div>
              {ai.state === "done" ? (
                <p role="status" className="mt-3 flex items-start gap-2 text-[13.5px] leading-relaxed text-gray-600">
                  <AiSparkle size={16} className="mt-[3px]" />
                  <span>
                    Yazdı. Göndermeden önce bir göz at; yanlış ya da eksik bir şey varsa düzelt.
                    {beforeAi && (beforeAi.title || beforeAi.description) ? (
                      <button type="button" onClick={undoAi} className="ml-2 font-semibold text-brand-600 hover:underline">
                        Eski metne dön
                      </button>
                    ) : null}
                  </span>
                </p>
              ) : null}
              {ai.state === "error" ? (
                <p role="alert" className="mt-3 text-[13.5px] font-medium text-danger-600">
                  {ai.message}
                </p>
              ) : null}
            </div>
          ) : null}
          {hasTitle ? (
            <div data-field="listing_title">
              <Field
                label="İlan Başlığı"
                required
                hint={
                  <CharHint text={`En az ${TITLE_MIN}, en fazla ${TITLE_MAX} karakter.`} count={titleText.length} max={TITLE_MAX} />
                }
                error={fieldErrors.listing_title}
              >
                <Input
                  value={titleText}
                  error={!!fieldErrors.listing_title}
                  maxLength={TITLE_MAX}
                  disabled={ai.state === "busy"}
                  onChange={(e) => setValue("listing_title", e.target.value)}
                  placeholder={
                    istanbul ? "Örn. Boğaz'da 12 kişilik motoryat" : "Örn. Bodrum'da 4 kabinli lüks gulet"
                  }
                />
              </Field>
            </div>
          ) : null}
          {hasDescription ? (
            <div data-field="description">
              <Field
                label="Açıklama"
                required={descriptionRequired}
                hint={
                  <CharHint
                    text={`En fazla ${DESCRIPTION_MAX.toLocaleString("tr-TR")} karakter.`}
                    count={descriptionText.length}
                    max={DESCRIPTION_MAX}
                  />
                }
                error={fieldErrors.description}
              >
                <Textarea
                  rows={aiEnabled ? 11 : 6}
                  value={descriptionText}
                  error={!!fieldErrors.description}
                  maxLength={DESCRIPTION_MAX}
                  disabled={ai.state === "busy"}
                  onChange={(e) => setValue("description", e.target.value)}
                  placeholder="Tekneni, sunduğun deneyimi ve öne çıkan özellikleri anlat."
                />
              </Field>
            </div>
          ) : null}
        </section>
      ) : null}

      {istanbul ? null : (
      <section
        className={cn(
          "space-y-4",
          (hasTitle || hasDescription) && "border-t border-gray-200 pt-8"
        )}
      >
        <SectionTitle
          optional
          hint="Misafirler için geçerli kuralları belirt. Her kural için Evet ya da Hayır seçebilirsin; hiçbirini seçmeden de devam edebilirsin."
        >
          Tekne Kuralları
        </SectionTitle>
        <div className="divide-y divide-gray-200 border-y border-gray-200">
          {BOAT_RULE_TOGGLES.map((r) => (
            <div
              key={r.key}
              data-field={r.key}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <span className="text-[15px] font-medium text-ink">{r.label}</span>
              <RuleYesNoToggle
                value={values[r.key]}
                onChange={(val) => setRule(r.key, val)}
              />
            </div>
          ))}
        </div>
        {ruleErrors ? <p className="text-caption text-danger-600">{ruleErrors}</p> : null}
      </section>
      )}
    </StepShell>
  );
}

/* --------------------------- Step 6: Photos ----------------------- */

function PhotoTile({
  photo,
  busy,
  onMakeCover,
  onRemove,
}: {
  photo: SerializedBoat["photos"][number];
  busy: boolean;
  onMakeCover?: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <figure
      className={cn(
        "relative overflow-hidden rounded-2xl border border-gray-200 bg-gray-100",
        photo.isCover && "col-span-2"
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.publicUrl ?? ""}
        alt={photo.altText ?? ""}
        className={cn("w-full object-cover", photo.isCover ? "aspect-[16/9]" : "aspect-[4/3]")}
      />
      {photo.isCover ? (
        <span className="absolute left-3 top-3 rounded-lg bg-white/95 px-2.5 py-1 text-[12.5px] font-semibold text-brand-600 shadow-sm">
          Kapak fotoğrafı
        </span>
      ) : null}
      <div ref={ref} className="absolute right-3 top-3">
        <button
          type="button"
          aria-label="Fotoğraf seçenekleri"
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={busy}
          onClick={() => setOpen((o) => !o)}
          className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-ink shadow-sm transition hover:bg-white disabled:opacity-60"
        >
          <FontAwesomeIcon icon={faEllipsis} className="text-[15px]" aria-hidden />
        </button>
        {open ? (
          <div
            role="menu"
            className="absolute right-0 top-11 z-10 w-44 rounded-xl border border-gray-200 bg-white p-1 shadow-modal"
          >
            {onMakeCover ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onMakeCover();
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-[14px] font-medium text-ink hover:bg-gray-50"
              >
                Kapak yap
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onRemove();
              }}
              className="w-full rounded-lg px-3 py-2 text-left text-[14px] font-medium text-danger-600 hover:bg-danger-50"
            >
              Sil
            </button>
          </div>
        ) : null}
      </div>
    </figure>
  );
}

export function PhotosStep({ boat, config, reload, goBack, onSaved }: StepProps) {
  const [uploadBusy, setUploadBusy] = useState(false);
  const { busy: saveBusy, errorSummary, run } = useStepSaver(onSaved);
  const busy = uploadBusy || saveBusy;
  const [error, setError] = useState<string | null>(null);
  const photoFields = getConfigFieldsForStep(config, OnboardingStep.PHOTOS);
  const boatPlanUrl = boat.features.find((f) => f.key === "boat_plan")?.value ?? null;

  async function onFiles(files: File[] | null) {
    if (!files || files.length === 0) return;
    setUploadBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const upload = await api.photoUploadUrl(boat.id, file.name);
        await uploadToStorage(upload, file);
        await api.registerPhoto(boat.id, { storagePath: upload.path });
      }
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Yükleme başarısız");
    } finally {
      setUploadBusy(false);
    }
  }

  async function remove(photoId: string) {
    setUploadBusy(true);
    try {
      await api.deletePhoto(boat.id, photoId);
      await reload();
    } finally {
      setUploadBusy(false);
    }
  }

  async function makeCover(photoId: string) {
    setUploadBusy(true);
    try {
      await api.setCover(boat.id, photoId);
      await reload();
    } finally {
      setUploadBusy(false);
    }
  }

  async function uploadBoatPlan(file: File) {
    setUploadBusy(true);
    setError(null);
    try {
      const upload = await api.boatPlanUploadUrl(boat.id, file.name);
      await uploadToStorage(upload, file);
      await api.registerBoatPlan(boat.id, { storagePath: upload.path });
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tekne planı yüklenemedi");
    } finally {
      setUploadBusy(false);
    }
  }

  async function removeBoatPlan() {
    setUploadBusy(true);
    setError(null);
    try {
      await api.deleteBoatPlan(boat.id);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tekne planı silinemedi");
    } finally {
      setUploadBusy(false);
    }
  }

  // Kapak her zaman ilk ve geniş gösterilir (yalnızca görünüm sırası).
  const orderedPhotos = [
    ...boat.photos.filter((p) => p.isCover),
    ...boat.photos.filter((p) => !p.isCover),
  ];

  function continueStep() {
    if (boat.photos.length === 0) {
      return Promise.reject(new ApiError(400, "En az bir fotoğraf yükleyin"));
    }
    return reload();
  }

  return (
    <StepShell
      title="Fotoğraflar"
      description="En az bir fotoğraf yükle. İlk yüklenen otomatik kapak olur, dilersen değiştir."
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button size="lg"
            disabled={busy || boat.photos.length === 0}
            onClick={() => run(continueStep)}
          >
            <SaveLabel busy={saveBusy} />
          </Button>
        </>
      }
    >
      {error ? <Alert>{error}</Alert> : null}
      {errorSummary ? <Alert>{errorSummary}</Alert> : null}

      {orderedPhotos.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {orderedPhotos.map((p) => (
            <PhotoTile
              key={p.id}
              photo={p}
              busy={busy}
              onMakeCover={p.isCover ? undefined : () => void makeCover(p.id)}
              onRemove={() => void remove(p.id)}
            />
          ))}
        </div>
      ) : null}

      <UploadDropzone
        accept="image/*"
        multiple
        busy={uploadBusy}
        disabled={busy}
        compact={orderedPhotos.length > 0}
        title={orderedPhotos.length > 0 ? "Daha fazla fotoğraf ekle" : "Fotoğraflarını buraya sürükle"}
        hint={
          orderedPhotos.length > 0
            ? "Birden fazla fotoğrafı aynı anda seçebilirsin."
            : "Ya da bilgisayarından seç. İlk yüklenen fotoğraf kapak olur; sonradan değiştirebilirsin."
        }
        buttonLabel="Fotoğraf seç"
        onFiles={(files) => void onFiles(files)}
      />

      {photoFields.some((f) => f.key === "boat_plan") ? (
        <section className="space-y-4 border-t border-gray-200 pt-8">
          <SectionTitle
            optional
            hint="İstersen tekne planını PDF veya görsel olarak yükleyebilirsin — yüklemeden de devam edebilirsin."
          >
            Tekne planı
          </SectionTitle>
          {boatPlanUrl ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
              <a
                href={boatPlanUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-brand-600 underline-offset-4 hover:underline"
              >
                Yüklenen planı görüntüle
              </a>
              <button
                type="button"
                onClick={() => removeBoatPlan()}
                disabled={busy}
                className="text-[13px] font-semibold text-danger-600 hover:underline disabled:opacity-50"
              >
                Sil
              </button>
            </div>
          ) : null}
          <UploadDropzone
            accept="image/*,.pdf"
            compact
            disabled={busy}
            title={boatPlanUrl ? "Planı değiştir" : "Tekne planını yükle"}
            hint="PDF, JPG veya PNG"
            onFiles={(files) => {
              const f = files[0];
              if (f) void uploadBoatPlan(f);
            }}
          />
        </section>
      ) : null}
    </StepShell>
  );
}

/* ----------------------- Step 6: Pricing -------------------------- */

/** Binlik ayraçlı tam lira kutusu. */
function LiraInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (digits: string) => void;
  placeholder?: string;
  ariaLabel: string;
}) {
  return (
    <div className="relative">
      <Input
        inputMode="numeric"
        autoComplete="off"
        aria-label={ariaLabel}
        value={value ? Number(value).toLocaleString("tr-TR") : ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7))}
        className="pr-10 font-semibold"
      />
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-gray-400">
        ₺
      </span>
    </div>
  );
}

export function PricingStep({
  boat,
  config,
  onSaved,
  goBack,
  syncBoat,
  onAutosaveStatusChange,
  variant,
}: StepProps) {
  // "Tekne Kuralları" (boat_rules_and_policies) moved to the Description step as
  // structured Yes/No toggles, so it is filtered out of the Pricing step here.
  const bookingFields = getConfigFieldsForStep(config, OnboardingStep.PRICING).filter(
    (f) => f.key !== "boat_rules_and_policies"
  );
  const modelKeys = useMemo(() => boat.listingModels.map((m) => m.key), [boat.listingModels]);
  const requiredBookingKeys = useMemo(() => {
    if (!isResolvedConfig(config)) return [];
    return getRequiredPricingFieldKeys(config.fields, modelKeys).filter(
      (key) =>
        key !== "boat_rules_and_policies" &&
        !(variant === "istanbul" && ISTANBUL_PROFILE_OWNED_RULE_KEYS.includes(key))
    );
  }, [config, modelKeys, variant]);
  const requiredKeySet = useMemo(() => new Set(requiredBookingKeys), [requiredBookingKeys]);

  const initialBookingValues = useMemo(() => {
    const rules = (boat.structuredRules ?? {}) as FieldValueMap;
    const map: FieldValueMap = {};
    for (const f of bookingFields) {
      if (BOOLEAN_BOOKING_FIELD_KEYS.has(f.key)) {
        map[f.key] = rules[f.key] === true || rules[f.key] === "true";
      } else {
        map[f.key] = rules[f.key] ?? "";
      }
    }
    // Custom deposit note (Deposit type = "Diğer") lives in structuredRules only.
    map.customDepositNote = String(rules.customDepositNote ?? "");
    return map;
  }, [boat.structuredRules, bookingFields]);

  // Split booking fields into base pricing vs. extra services (port fee,
  // cleaning, transit log, fuel, daily A/C) for the two-section layout.
  // Istanbul boats answer some of these on their own screens (minimum duration on
  // "Tur düzeni", extra services on "Menü ve ekstralar", prepayment and cancellation
  // on "Rezervasyon ve ödeme"): not asked and not sent here.
  const ownedByProfile = (key: string) =>
    variant === "istanbul" && ISTANBUL_PROFILE_OWNED_RULE_KEYS.includes(key);
  const basePricingFields = useMemo(
    () =>
      bookingFields.filter(
        (f) =>
          !isExtraServicePricingField(f) &&
          !(variant === "istanbul" && ISTANBUL_PROFILE_OWNED_RULE_KEYS.includes(f.key))
      ),
    [bookingFields, variant]
  );
  const outgoingBookingFields = () =>
    Object.fromEntries(Object.entries(bookingValues).filter(([key]) => !ownedByProfile(key)));
  const extraServiceFields = useMemo(
    () => bookingFields.filter((f) => isExtraServicePricingField(f)),
    [bookingFields]
  );

  const [prices, setPrices] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const m of boat.listingModels) {
      const existing = boat.pricing.find((p) => p.listingModelKey === m.key);
      map[m.key] = existing ? String(existing.price) : "";
    }
    return map;
  });
  const [bookingValues, setBookingValues] = useState<FieldValueMap>(initialBookingValues);
  const [contactForFuelCost, setContactForFuelCost] = useState(
    boat.structuredRules?.contactForFuelCost === true
  );
  const storedPricing = useMemo(() => readIstanbulProfile(boat.structuredRules).pricing, [boat.structuredRules]);
  const [hourPrices, setHourPrices] = useState<Partial<Record<IstanbulPackageHour, string>>>(() =>
    Object.fromEntries(
      ISTANBUL_PACKAGE_HOURS.map((h) => [h, String(storedPricing?.hourPrices?.[`${h}` as const] ?? "")])
    )
  );
  const [serviceCharged, setServiceCharged] = useState<boolean | null>(storedPricing?.serviceFee?.charged ?? null);
  const [serviceAmount, setServiceAmount] = useState(String(storedPricing?.serviceFee?.amount ?? ""));
  const [serviceUnit, setServiceUnit] = useState<IstanbulServiceFeeUnit>(storedPricing?.serviceFee?.unit ?? "person");
  const { busy, fieldErrors, errorSummary, run, clearFieldError } = useStepSaver(onSaved);
  const models = boat.listingModels;
  const timeOrderErrors = getInvalidCheckTimeGroupTitles(bookingValues);
  const hasTimeOrderError = timeOrderErrors.length > 0;

  useStepDraftAutosave({
    boatId: boat.id,
    step: OnboardingStep.PRICING,
    getPayload: () => ({
      pricing: models.map((m) => ({
        listingModelKey: m.key,
        price: Number(prices[m.key] || 0),
      })),
      bookingFields: outgoingBookingFields(),
      contactForFuelCost,
    }),
    deps: [prices, bookingValues, contactForFuelCost, models],
    onSaved: syncBoat,
    onStatusChange: onAutosaveStatusChange,
  });

  function save() {
    const pricing = models.map((m) => ({
      listingModelKey: m.key,
      price: Number(prices[m.key] || 0),
      currency: "TRY" as const,
    }));

    if (variant === "istanbul" && serviceCharged === null) {
      return Promise.reject(
        new ApiError(400, "Servis ücreti olup olmadığını seç.", {
          code: "VALIDATION_ERROR",
          fields: [{ field: "serviceFee", message: "Servis ücreti olup olmadığını seç." }],
        })
      );
    }

    const payload = {
      pricing,
      bookingFields: outgoingBookingFields(),
      contactForFuelCost,
    };

    if (isResolvedConfig(config)) {
      const result = buildPricingSchema(requiredBookingKeys).safeParse(payload);
      if (!result.success) {
        const { fields, message } = buildValidationErrorResponse(result.error);
        return Promise.reject(
          new ApiError(400, message, { code: "VALIDATION_ERROR", fields })
        );
      }
    }

    if (variant !== "istanbul") return api.updatePricing(boat.id, payload);
    // Süre fiyatları ve servis ücreti İstanbul profilinde durur.
    const amount = Number(serviceAmount || 0);
    return api.updatePricing(boat.id, payload).then(() =>
      api.updateIstanbulProfile(boat.id, {
        pricing: {
          hourPrices: Object.fromEntries(
            ISTANBUL_PACKAGE_HOURS.filter((h) => Number(hourPrices[h] || 0) > 0).map((h) => [String(h), Number(hourPrices[h])])
          ),
          serviceFee: {
            charged: serviceCharged === true,
            amount: serviceCharged && amount > 0 ? amount : null,
            unit: serviceUnit,
          },
        },
      })
    );
  }

  if (models.length === 0) {
    return (
      <StepShell
        title="Fiyat"
        footer={<BackButton onClick={goBack} show />}
      >
        <Alert variant="info">
          Önce 1. adımda kiralama modeli seçmelisin. Fiyatlar seçilen modellere göre
          girilir.
        </Alert>
      </StepShell>
    );
  }

  // Bir alan düzeltilince o alanın uyarısı hemen kalkar.
  const onBookingChange = (key: string, value: string | boolean) => {
    setBookingValues((v) => ({ ...v, [key]: value }));
    clearFieldError(key);
  };

  if (variant === "istanbul") {
    const hourly = models[0];
    const priceKey = hourly?.key ?? "hourly";
    const priceText = prices[priceKey] ?? "";
    const priceNumber = Number(priceText || 0);
    const minHours = readIstanbulProfile(boat.structuredRules).schedule?.minHours;
    const fuelField = extraServiceFields.find((f) => getFieldBehavior(f.key).special === "fuel_contact_flag");
    const otherExtraFields = extraServiceFields.filter((f) => f !== fuelField);
    const sevenHourPrice = Number(hourPrices[7] || 0);
    const money = (n: number) => `₺${Math.round(n).toLocaleString("tr-TR")}`;

    return (
      <StepShell
        title="Saatlik fiyatını belirle"
        description="İstediğin zaman değiştirebilirsin. Menü, paket ve ekstra hizmetleri bir sonraki adımda eklersin."
        footer={
          <>
            <BackButton onClick={goBack} show />
            <Button size="lg" disabled={busy} onClick={() => run(save)}>
              <SaveLabel busy={busy} />
            </Button>
          </>
        }
      >
        <StepValidationAlert fieldErrors={fieldErrors} errorSummary={errorSummary} />

        <section data-field={priceKey} className="pt-2 text-center sm:pt-6">
          <label htmlFor="hourly-price" className="sr-only">
            Saatlik fiyat (₺)
          </label>
          <div
            className={cn(
              "mx-auto inline-flex max-w-full items-baseline justify-center border-b-2 pb-1 transition-colors focus-within:border-ink",
              fieldErrors[priceKey] ? "border-danger-500" : "border-transparent"
            )}
          >
            <span className="text-[44px] font-extrabold tracking-[-0.03em] text-ink sm:text-[64px]">₺</span>
            <input
              id="hourly-price"
              inputMode="numeric"
              autoComplete="off"
              value={priceText ? Number(priceText).toLocaleString("tr-TR") : ""}
              placeholder="0"
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 8);
                setPrices((p) => ({ ...p, [priceKey]: digits }));
                clearFieldError(priceKey);
              }}
              style={{ width: `${Math.max((priceText ? Number(priceText).toLocaleString("tr-TR") : "0").length, 1) + 0.4}ch` }}
              className="min-w-[1.4ch] max-w-full border-0 bg-transparent p-0 text-[64px] font-extrabold leading-none tracking-[-0.04em] text-ink placeholder:text-gray-300 focus:outline-none focus:ring-0 sm:text-[96px]"
            />
          </div>
          <p className="mt-3 text-[17px] font-medium text-gray-500">saat başı</p>
          {fieldErrors[priceKey] ? (
            <p className="mt-3 text-[14px] font-medium text-danger-600">Saatlik fiyatı gir; 0’dan büyük olmalı.</p>
          ) : null}
          {priceNumber > 0 && minHours ? (
            <p className="mx-auto mt-6 inline-flex flex-wrap items-center justify-center gap-x-2 rounded-full border border-gray-200 px-5 py-2.5 text-[14.5px] text-gray-600">
              En kısa tur ({minHours} saat)
              <span className="font-bold text-ink">{money(priceNumber * minHours)}</span>
            </p>
          ) : null}
        </section>

        <section className="border-t border-gray-200 pt-8" data-field="hourPrices">
          <SectionTitle hint="İsteğe bağlı. Turun toplam fiyatını yaz; boş bıraktığın sürelerde saatlik fiyatın geçerli olur.">
            Süreye özel fiyatlar
          </SectionTitle>
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
            {ISTANBUL_PACKAGE_HOURS.filter((h) => h >= (minHours ?? 0)).map((h) => (
              <Field key={h} label={`${h} saat`}>
                <LiraInput
                  ariaLabel={`${h} saatlik turun toplam fiyatı (₺)`}
                  value={hourPrices[h] ?? ""}
                  placeholder={priceNumber > 0 ? (priceNumber * h).toLocaleString("tr-TR") : "0"}
                  onChange={(v) => setHourPrices((p) => ({ ...p, [h]: v }))}
                />
              </Field>
            ))}
          </div>
          <p className="mt-4 text-[14px] leading-relaxed text-gray-500">
            {sevenHourPrice > 0 && priceNumber > 0
              ? `7 saatten uzun turlarda 7 saat fiyatının üstüne her saat için saatlik fiyat eklenir. Örneğin 9 saat: ${money(
                  sevenHourPrice
                )} + 2 × ${money(priceNumber)} = ${money(sevenHourPrice + 2 * priceNumber)}.`
              : "7 saatten uzun turlarda 7 saat fiyatının üstüne her saat için saatlik fiyat eklenir."}{" "}
            Takvimde özel fiyat verdiğin günlerde o günün saatlik fiyatı geçerli olur.
          </p>
        </section>

        <section className="border-t border-gray-200 pt-8" data-field="serviceFee">
          <SectionTitle hint="Misafir bunu rezervasyondan önce ilanda görür.">Servis ücreti var mı?</SectionTitle>
          <div role="radiogroup" aria-label="Servis ücreti" className="inline-flex gap-1 rounded-full bg-gray-100 p-1">
            {(
              [
                [true, "Var"],
                [false, "Yok"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={serviceCharged === value}
                onClick={() => {
                  setServiceCharged(value);
                  clearFieldError("serviceFee");
                }}
                className={cn(
                  "h-11 min-w-[110px] rounded-full px-5 text-[15px] font-semibold transition",
                  serviceCharged === value ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {fieldErrors.serviceFee ? (
            <p className="mt-2 text-[14px] font-medium text-danger-600">{fieldErrors.serviceFee}</p>
          ) : null}
          {serviceCharged ? (
            <div className="mt-5 grid max-w-[460px] grid-cols-2 gap-4">
              <Field label="Tutar">
                <LiraInput ariaLabel="Servis ücreti (₺)" value={serviceAmount} placeholder="0" onChange={setServiceAmount} />
              </Field>
              <Field label="Nasıl alınıyor?">
                <Select value={serviceUnit} onChange={(e) => setServiceUnit(e.target.value as IstanbulServiceFeeUnit)}>
                  {ISTANBUL_SERVICE_FEE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {ISTANBUL_OFFER_UNIT_LABELS[u]}
                    </option>
                  ))}
                </Select>
              </Field>
              <p className="col-span-2 text-[14px] leading-relaxed text-gray-500">
                Yazdığın tutar misafirin gördüğü toplama eklenir. Boş bırakırsan ilanda “tutarı kaptan bildirir” yazar.
              </p>
            </div>
          ) : null}
        </section>

        {basePricingFields.length > 0 ? (
          <section className="space-y-6 border-t border-gray-200 pt-8">
            <DynamicOnboardingFields
              fields={basePricingFields}
              values={bookingValues}
              onChange={onBookingChange}
              fieldErrors={fieldErrors}
              requiredKeys={requiredKeySet}
            />
          </section>
        ) : null}

        {fuelField ? (
          <section className="border-t border-gray-200 pt-8">
            <SectionTitle hint="Misafir fiyata bakarken yakıtın dahil olup olmadığını görür.">
              Yakıt fiyata dahil mi?
            </SectionTitle>
            <FuelField
              hideLabel
              binary
              fieldKey={fuelField.key}
              label="Yakıt"
              value={String(bookingValues[fuelField.key] ?? "")}
              contactForFuelCost={contactForFuelCost}
              onChange={onBookingChange}
              onContactForFuelCostChange={setContactForFuelCost}
              fieldError={fieldErrors[fuelField.key]}
            />
          </section>
        ) : null}

        {otherExtraFields.length > 0 ? (
          <section className="space-y-6 border-t border-gray-200 pt-8">
            <DynamicOnboardingFields
              fields={otherExtraFields}
              values={bookingValues}
              onChange={onBookingChange}
              fieldErrors={fieldErrors}
              requiredKeys={requiredKeySet}
            />
          </section>
        ) : null}
      </StepShell>
    );
  }

  return (
    <StepShell
      title="Fiyatlar ve Ek Hizmetler"
      description="Model başına fiyatları, rezervasyon kurallarını ve ek hizmet ücretlerini gir."
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button size="lg" disabled={busy || hasTimeOrderError} onClick={() => run(save)}>
            <SaveLabel busy={busy} />
          </Button>
        </>
      }
    >
      <StepValidationAlert fieldErrors={fieldErrors} errorSummary={errorSummary} />
      {hasTimeOrderError ? (
        <Alert variant="danger">
          Çıkış saati giriş saatinden sonra olmalıdır ({timeOrderErrors.join(", ")}).
        </Alert>
      ) : null}

      <section className="space-y-6 [&_input]:text-[16px] [&_label]:text-[15px] [&_label]:text-gray-900 [&_select]:text-[16px] [&_textarea]:text-[16px]">
        <SectionTitle hint={PRICING_REQUIRED_HINT}>Temel Fiyatlandırma</SectionTitle>
        <div className="space-y-4 rounded-card border border-gray-200 p-5">
          <h3 className="text-[15px] font-bold text-ink">Kiralama fiyatları</h3>
          {models.map((m) => (
            <div key={m.key} data-field={m.key}>
              <Field
                label={getListingModelPriceLabel(m.key, m.label)}
                required
                error={fieldErrors[m.key]}
              >
                <div className="relative max-w-[260px]">
                  <Input
                    type="number"
                    min={0}
                    value={prices[m.key] ?? ""}
                    error={!!fieldErrors[m.key]}
                    onChange={(e) => {
                      setPrices((p) => ({ ...p, [m.key]: e.target.value }));
                      clearFieldError(m.key);
                    }}
                    placeholder="0"
                    className="pr-10 font-semibold"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-gray-400">
                    ₺
                  </span>
                </div>
              </Field>
            </div>
          ))}
        </div>
        {basePricingFields.length > 0 ? (
          <DynamicOnboardingFields
            fields={basePricingFields}
            values={bookingValues}
            onChange={onBookingChange}
            fieldErrors={fieldErrors}
            requiredKeys={requiredKeySet}
          />
        ) : null}
      </section>

      {extraServiceFields.length > 0 ? (
        <section className="space-y-6 border-t border-gray-200 pt-8 [&_input]:text-[16px] [&_label]:text-[15px] [&_label]:text-gray-900 [&_select]:text-[16px] [&_textarea]:text-[16px]">
          <SectionTitle hint="Her hizmet için fiyata dahil olup olmadığını, dahil değilse tahmini ücreti belirt.">
            Ek Hizmetler ve Ücretler
          </SectionTitle>
          <DynamicOnboardingFields
            fields={extraServiceFields}
            values={bookingValues}
            onChange={onBookingChange}
            contactForFuelCost={contactForFuelCost}
            onContactForFuelCostChange={setContactForFuelCost}
            fieldErrors={fieldErrors}
            requiredKeys={requiredKeySet}
          />
        </section>
      ) : null}
    </StepShell>
  );
}

/* --------------------------- Step 7: Documents -------------------- */

const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "İnceleniyor",
  APPROVED: "Onaylandı",
  REJECTED: "Reddedildi",
};

export function DocumentsStep({ boat, config, reload, goBack }: StepProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(documentTypeKey: string, file: File) {
    setBusyKey(documentTypeKey);
    setError(null);
    try {
      const up = await api.documentUploadUrl(boat.id, documentTypeKey, file.name);
      await uploadToStorage(up, file);
      await api.registerDocument(boat.id, { documentTypeKey, storagePath: up.path });
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Belge yüklenemedi");
    } finally {
      setBusyKey(null);
    }
  }

  async function remove(documentId: string) {
    setBusyKey(documentId);
    try {
      await api.deleteDocument(boat.id, documentId);
      await reload();
    } finally {
      setBusyKey(null);
    }
  }

  // "Amount of security deposit" is a pricing/deposit value, not a document
  // upload, so it is excluded from the Documents step.
  const documentTypes = config.documentTypes.filter(
    (dt) => dt.key !== "amount_of_security_deposit"
  );
  const openPreview = () =>
    window.open(`/boats/${boat.id}/preview`, "_blank", "noopener,noreferrer");

  return (
    <StepShell
      title="Belgeler"
      description="Seçtiğin kiralama modeline göre yalnızca zorunlu belgeler listelenir."
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button size="lg"
            variant="outline"
            onClick={openPreview}
            className="border-2 border-brand-500 font-semibold text-brand-600 hover:bg-brand-50"
          >
            <FontAwesomeIcon icon={faEye} className="text-[14px]" aria-hidden />
            İlanı Önizle
          </Button>
        </>
      }
    >
      {error ? <Alert>{error}</Alert> : null}
      {boat.listingModels.length === 0 ? (
        <Alert variant="info">Önce 1. adımda kiralama modeli seçmelisin.</Alert>
      ) : null}
      <div className="space-y-4">
        {documentTypes.map((dt) => {
          const docs = boat.documents.filter((d) => d.documentTypeKey === dt.key);
          const uploading = busyKey === dt.key;
          return (
            <section
              key={dt.key}
              className={cn(
                "rounded-card border p-5 transition-colors",
                docs.length > 0 ? "border-green-200 bg-green-50/40" : "border-gray-200 bg-white"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                      docs.length > 0 ? "bg-green-100 text-green-600" : "bg-gray-100 text-gray-500"
                    )}
                  >
                    <FontAwesomeIcon icon={docs.length > 0 ? faCheck : faFileLines} className="text-[15px]" aria-hidden />
                  </span>
                  <h3 className="min-w-0 text-[15.5px] font-bold text-ink">
                    {dt.label}
                    {dt.required ? <span className="text-danger-500"> *</span> : null}
                  </h3>
                </div>
                <label
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2 text-[13.5px] font-semibold text-ink transition hover:border-ink",
                    uploading && "pointer-events-none opacity-60"
                  )}
                >
                  {uploading ? <Spinner /> : <FontAwesomeIcon icon={faCloudArrowUp} className="text-[13px]" aria-hidden />}
                  {uploading ? "Yükleniyor…" : docs.length > 0 ? "Yeni dosya ekle" : "Dosya yükle"}
                  <input
                    type="file"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) upload(dt.key, f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              {docs.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {docs.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm"
                    >
                      <span className="min-w-0 truncate text-gray-700">
                        {d.publicUrl ? (
                          <a
                            href={d.publicUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-brand-600 underline-offset-4 hover:underline"
                          >
                            {d.fileName}
                          </a>
                        ) : (
                          <span className="font-semibold">{d.fileName}</span>
                        )}
                        <span className="ml-2 text-[12.5px] text-gray-400">
                          {DOCUMENT_STATUS_LABELS[d.status] ?? d.status}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => remove(d.id)}
                        disabled={busyKey === d.id}
                        className="shrink-0 text-[13px] font-semibold text-danger-600 hover:underline disabled:opacity-50"
                      >
                        Sil
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })}
      </div>
    </StepShell>
  );
}

/* ------------------- Step 8: Customer preview (read-only) ----------------- */

export function PreviewStep({ boat, goBack, listingPreview }: StepProps) {
  const model = useMemo(() => toBoatDetailViewModel(boat), [boat]);

  return (
    <StepShell
      title="Müşteri Önizlemesi"
      description="İlanın müşterilere nasıl görüneceğini kontrol et. Tam sayfa önizleme için üstteki Önizle butonunu kullan."
      footer={
        <>
          <BackButton onClick={goBack} show />
          <Button size="lg"
            variant="outline"
            onClick={() => window.open(`/boats/${boat.id}/preview`, "_blank", "noopener,noreferrer")}
          >
            <FontAwesomeIcon icon={faEye} className="text-[14px]" aria-hidden />
            Yeni sekmede aç
          </Button>
        </>
      }
    >
      <Banner
        icon={faEye}
        title="Bu bir önizlemedir"
        description="Müşteriler bu sayfayı ilan onaylandıktan sonra görür."
      />
      {listingPreview ? (
        <ListingPreviewFrame
          {...listingPreview}
          boat={boat}
          className="h-[78vh] min-h-[560px] overflow-hidden rounded-2xl border border-gray-200"
          fallback={<BoatDetailView model={model} bookingDisabled showPlaceholders />}
        />
      ) : (
        <BoatDetailView model={model} bookingDisabled showPlaceholders />
      )}
    </StepShell>
  );
}

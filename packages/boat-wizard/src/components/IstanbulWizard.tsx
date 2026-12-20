"use client";

/**
 * İstanbul tekneleri için ilan akışı. Ortak adımlar (özellikler, donanımlar, açıklama,
 * fotoğraf, fiyat, belgeler) genel sihirbazla aynı bileşenlerdir; kiralama modeli ve
 * konum adımlarının yerini İstanbul'a özel ekranlar alır (bkz. istanbul-screens.tsx).
 * Hangi akışın açılacağına `Wizard` karar verir (teknenin `market` değeri).
 */

import { Alert, Button, FontAwesomeIcon, faPaperPlane } from "@ahoy/ui";
import { isIstanbulPaymentAnswered, missingIstanbulSections, readIstanbulProfile, type IstanbulProfile } from "@ahoy/shared";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api";
import type { AutosaveStatus } from "../hooks/useAutosaveDraft";
import { STATUS_LABELS } from "../onboarding";
import type { OnboardingConfig, OnboardingStep, ResolvedOnboardingConfig, SerializedBoat } from "../types";
import { AutosaveStatusIndicator } from "./autosave-status";
import { FocusTopBar, TopBarButton, WizardChromeProvider, type FocusStep } from "./focus";
import {
  IstanbulConditionsScreen,
  IstanbulOffersScreen,
  IstanbulPaymentScreen,
  IstanbulPortsScreen,
  IstanbulScheduleScreen,
  IstanbulSummary,
  type IstanbulScreenProps,
} from "./istanbul-screens";
import {
  AmenitiesStep,
  BoatTypeFeaturesStep,
  DescriptionRulesStep,
  DocumentsStep,
  PhotosStep,
  PreviewStep,
  PricingStep,
  type StepProps,
} from "./steps";
import type { WizardProps } from "./Wizard";

type ScreenId =
  | "features"
  | "amenities"
  | "ports"
  | "schedule"
  | "conditions"
  | "description"
  | "photos"
  | "pricing"
  | "offers"
  | "payment"
  | "documents"
  | "preview";

interface ScreenDef {
  id: ScreenId;
  label: string;
  /** Genel sihirbazla ortak adım. */
  step?: { key: OnboardingStep; component: (p: StepProps) => JSX.Element };
  /** İstanbul'a özel ekran. */
  screen?: (p: IstanbulScreenProps) => JSX.Element;
  done: (boat: SerializedBoat, profile: IstanbulProfile) => boolean;
  /** İsteğe bağlı ekranlar sonrakileri kilitlemez. */
  optional?: boolean;
}

const stepDone = (key: OnboardingStep) => (boat: SerializedBoat) => boat.progress.completedSteps.includes(key);

const SCREENS: ScreenDef[] = [
  { id: "features", label: "Tekne", step: { key: "BOAT_TYPE_FEATURES", component: BoatTypeFeaturesStep }, done: stepDone("BOAT_TYPE_FEATURES") },
  { id: "amenities", label: "Donanımlar", step: { key: "AMENITIES", component: AmenitiesStep }, done: stepDone("AMENITIES") },
  { id: "ports", label: "Kalkış limanı", screen: IstanbulPortsScreen, done: (_b, p) => p.ports !== undefined },
  { id: "schedule", label: "Tur düzeni", screen: IstanbulScheduleScreen, done: (_b, p) => p.schedule !== undefined },
  { id: "conditions", label: "Tekne koşulları", screen: IstanbulConditionsScreen, done: (_b, p) => p.conditions !== undefined },
  { id: "description", label: "Başlık ve açıklama", step: { key: "DESCRIPTION_RULES", component: DescriptionRulesStep }, done: stepDone("DESCRIPTION_RULES") },
  { id: "photos", label: "Fotoğraflar", step: { key: "PHOTOS", component: PhotosStep }, done: stepDone("PHOTOS") },
  { id: "pricing", label: "Fiyat", step: { key: "PRICING", component: PricingStep }, done: stepDone("PRICING") },
  {
    id: "offers",
    label: "Menü ve ekstralar",
    screen: IstanbulOffersScreen,
    done: (_b, p) => p.menus !== undefined || p.packages !== undefined || p.extras !== undefined,
    optional: true,
  },
  {
    id: "payment",
    label: "Rezervasyon ve ödeme",
    screen: IstanbulPaymentScreen,
    // Ön ödeme oranı ve iptal koşulu bu ekrandan kural anahtarlarına yazılır.
    done: (b, p) => p.payment !== undefined && isIstanbulPaymentAnswered(b.structuredRules),
  },
  { id: "documents", label: "Belgeler", step: { key: "DOCUMENTS", component: DocumentsStep }, done: stepDone("DOCUMENTS") },
];

const PREVIEW: ScreenId = "preview";

export interface IstanbulWizardProps extends Omit<WizardProps, "boatId"> {
  boat: SerializedBoat;
  config: OnboardingConfig | ResolvedOnboardingConfig;
  setBoat: (boat: SerializedBoat) => Promise<void>;
  reload: () => Promise<SerializedBoat>;
}

export function IstanbulWizard({
  boat,
  config,
  setBoat,
  reload,
  exitHref = "/boats",
  homeHref,
  homeLabel,
  notice,
  renderFinish,
  statusMessages,
}: IstanbulWizardProps) {
  const router = useRouter();
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const done = SCREENS.map((s) => s.done(boat, profile));
  // Sıradaki ekran: zorunlu olup henüz kaydedilmemiş ilk ekran.
  const firstOpen = SCREENS.findIndex((s, i) => !s.optional && !done[i]);
  const allDone = firstOpen === -1;

  const [active, setActive] = useState<ScreenId>(() => (allDone ? PREVIEW : (SCREENS[firstOpen] as ScreenDef).id));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");

  // Ekran değişince sayfanın başına dön (uzun ekranlardan sonra yeni soru görünsün).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [active]);

  const isPreview = active === PREVIEW;
  const idx = isPreview ? SCREENS.length : SCREENS.findIndex((s) => s.id === active);
  const current = isPreview ? null : (SCREENS[idx] as ScreenDef);

  const goTo = (i: number) => setActive(i >= SCREENS.length ? PREVIEW : (SCREENS[Math.max(i, 0)] as ScreenDef).id);
  const goBack = () => goTo(idx - 1);

  function handleSaved(updated: SerializedBoat) {
    void setBoat(updated);
    if (!isPreview) goTo(idx + 1);
  }

  async function submit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await setBoat(await api.submit(boat.id));
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Gönderilemedi");
    } finally {
      setSubmitting(false);
    }
  }

  const canEdit =
    boat.status === "DRAFT" ||
    boat.status === "REJECTED" ||
    boat.status === "ACTIVE" ||
    boat.status === "PENDING_REVIEW";
  const canSubmit = boat.status === "DRAFT" || boat.status === "REJECTED";
  const ready = boat.progress.isReadyForReview && missingIstanbulSections(profile, boat.structuredRules).length === 0;
  const atEnd = isPreview || active === "documents";

  const lockedHint = allDone
    ? undefined
    : `Bu adıma geçmek için önce "${(SCREENS[firstOpen] as ScreenDef).label}" adımını tamamlayın.`;
  const stepperItems: FocusStep[] = [
    ...SCREENS.map((s, i) => ({
      id: s.id,
      label: s.label,
      done: done[i] as boolean,
      reachable: allDone || i <= firstOpen,
      lockedHint,
    })),
    {
      id: PREVIEW,
      label: "Önizleme",
      done: false,
      reachable: allDone,
      lockedHint: "Önizleme için önce tüm adımları tamamlayın.",
    },
  ];

  const progress = ((idx + 1) / (SCREENS.length + 1)) * 100;
  const stepProps: StepProps = {
    boat,
    config,
    onSaved: handleSaved,
    reload,
    goBack,
    syncBoat: (b) => void setBoat(b),
    onAutosaveStatusChange: setAutosaveStatus,
    variant: "istanbul",
  };

  return (
    <WizardChromeProvider value={{ progress }}>
      <div className="min-h-screen bg-white">
        <FocusTopBar
          steps={stepperItems}
          currentId={active}
          onSelect={(id) => setActive(id as ScreenId)}
          homeHref={homeHref}
          homeLabel={homeLabel}
          actions={
            <>
              {canEdit ? (
                <AutosaveStatusIndicator status={autosaveStatus} lastSavedAt={boat.lastSavedAt} className="mr-2 hidden md:flex" />
              ) : null}
              <TopBarButton onClick={() => router.push(exitHref)} title="Kaydettiğin adımlar saklanır">
                <span className="sm:hidden">Çık</span>
                <span className="hidden sm:inline">Kaydet ve çık</span>
              </TopBarButton>
            </>
          }
        />

        <main
          className={
            isPreview
              ? "mx-auto w-full max-w-[1100px] px-5 pb-36 pt-10 sm:px-8"
              : "mx-auto w-full max-w-[720px] px-5 pb-36 pt-10 sm:px-8 sm:pt-14"
          }
        >
          <div className="min-w-0">
            <h2 className="mb-6 truncate text-[13px] font-semibold text-accent-600">
              {boat.title || "İsimsiz taslak"}
              <span className="font-medium text-gray-400"> · İstanbul tekne ilanı</span>
            </h2>

            {notice ? <div className="mb-8">{notice}</div> : null}

            {boat.status === "REJECTED" && boat.rejectionReason ? (
              <div className="mb-8">
                <Alert>
                  {statusMessages?.REJECTED ?? <>Reddedildi: {boat.rejectionReason}. Düzenleyip tekrar gönderebilirsin.</>}
                </Alert>
              </div>
            ) : null}
            {boat.status === "PENDING_REVIEW" ? (
              <div className="mb-8">
                <Alert variant="info">
                  {statusMessages?.PENDING_REVIEW ?? (
                    <>
                      İlanın incelemede (ortalama 24-48 saat). Düzenlemeye devam edebilirsin; değişikliklerin
                      kaydedilir ve ilan onay beklemeye devam eder.
                    </>
                  )}
                </Alert>
              </div>
            ) : null}
            {boat.status === "ACTIVE" ? (
              <div className="mb-8">
                <Alert variant="success">{statusMessages?.ACTIVE ?? "İlanın onaylandı ve yayında! 🎉"}</Alert>
              </div>
            ) : null}

            {!canEdit ? (
              <p className="text-sm text-gray-500">Bu ilan şu an düzenlenemez ({STATUS_LABELS[boat.status]}).</p>
            ) : isPreview ? (
              <>
                <PreviewStep {...stepProps} goBack={() => goTo(SCREENS.length - 1)} />
                {/* Genel önizlemede yeri olmayan İstanbul bilgileri (limanlar, tur düzeni, menüler …). */}
                <div className="mt-10">
                  <IstanbulSummary profile={profile} />
                </div>
              </>
            ) : current?.step ? (
              <current.step.component key={current.id} {...stepProps} />
            ) : current?.screen ? (
              <current.screen key={current.id} boat={boat} onSaved={handleSaved} goBack={goBack} />
            ) : null}

            {active === "documents" && allDone && canEdit ? (
              <div className="mt-10 flex flex-col gap-3 rounded-card border border-gray-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="max-w-md">
                  <p className="text-[16px] font-bold text-ink">Bütün adımlar tamam</p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-gray-500">
                    Göndermeden önce limanı, tur düzenini, menüleri ve ilanın görünümünü tek sayfada kontrol et.
                  </p>
                </div>
                <Button variant="secondary" className="sm:shrink-0" onClick={() => setActive(PREVIEW)}>
                  Özeti gör
                </Button>
              </div>
            ) : null}

            {renderFinish && atEnd ? <div className="mt-12">{renderFinish({ boat, setBoat })}</div> : null}

            {!renderFinish && canSubmit && atEnd ? (
              <section className="mt-12 rounded-card border border-gray-200 bg-cream/60 p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-md">
                    <p className="text-[16px] font-bold text-ink">İncelemeye gönder</p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-gray-500">
                      Bütün adımlar tamamlandığında (en az 1 fotoğraf, fiyat ve belge) gönderebilirsin.
                    </p>
                  </div>
                  <Button size="lg" className="sm:shrink-0" disabled={!ready || submitting} onClick={submit}>
                    {submitting ? (
                      "Gönderiliyor…"
                    ) : (
                      <>
                        Gönder
                        <FontAwesomeIcon icon={faPaperPlane} className="text-[14px]" aria-hidden />
                      </>
                    )}
                  </Button>
                </div>
                {submitError ? (
                  <div className="mt-3">
                    <Alert>{submitError}</Alert>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        </main>
      </div>
    </WizardChromeProvider>
  );
}

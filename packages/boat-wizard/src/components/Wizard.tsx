"use client";

import { Button, FontAwesomeIcon, faPaperPlane } from "@ahoy/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "../api";
import type { AutosaveStatus } from "../hooks/useAutosaveDraft";
import { useBoatWizard } from "../hooks/useBoatWizard";
import {
  STATUS_LABELS,
  STEP_LABELS,
  STEP_ORDER,
  stepIndex,
} from "../onboarding";
import type { OnboardingStep, SerializedBoat } from "../types";
import { isIstanbulBoat } from "@ahoy/shared";
import { Alert, Spinner } from "@ahoy/ui";
import { AutosaveStatusIndicator } from "./autosave-status";
import { FocusTopBar, TopBarButton, WizardChromeProvider, type FocusStep } from "./focus";
import { IstanbulWizard } from "./IstanbulWizard";
import type { ListingPreviewOptions } from "./ListingPreviewFrame";
import {
  AmenitiesStep,
  BoatTypeFeaturesStep,
  DescriptionRulesStep,
  DocumentsStep,
  ListingModelStep,
  LocationStep,
  PreviewStep,
  PricingStep,
  PhotosStep,
  type StepProps,
} from "./steps";

const PREVIEW_ID = "PREVIEW";
type WizardStep = OnboardingStep | typeof PREVIEW_ID;

const STEP_COMPONENTS: Record<OnboardingStep, (p: StepProps) => JSX.Element> = {
  LISTING_MODEL: ListingModelStep,
  BOAT_TYPE_FEATURES: BoatTypeFeaturesStep,
  AMENITIES: AmenitiesStep,
  LOCATION: LocationStep,
  DESCRIPTION_RULES: DescriptionRulesStep,
  PHOTOS: PhotosStep,
  PRICING: PricingStep,
  DOCUMENTS: DocumentsStep,
};

/** What a custom end-of-flow panel gets (see `WizardProps.renderFinish`). */
export interface WizardFinishContext {
  boat: SerializedBoat;
  /** Applies a boat returned by the API (e.g. after a status change). */
  setBoat: (boat: SerializedBoat) => Promise<void>;
}

export interface WizardProps {
  boatId: string;
  /** "Kaydet ve çık" and the error screen's back link go here. */
  exitHref?: string;
  /** Text of the error screen's back link. */
  exitLabel?: string;
  /** Target and accessible name of the logo link in the top bar. */
  homeHref?: string;
  homeLabel?: string;
  /** Shown above the steps, e.g. whose boat an admin is editing. */
  notice?: ReactNode;
  /**
   * Replaces the default "İncelemeye gönder" box on the last step and the
   * preview. Rendered for every status, so the panel decides what fits.
   */
  renderFinish?: (ctx: WizardFinishContext) => ReactNode;
  /** Replaces the status banners, which are written to the captain. */
  statusMessages?: Partial<Record<"REJECTED" | "PENDING_REVIEW" | "ACTIVE", ReactNode>>;
  /** Shows the preview as the real page of the web site (ListingPreviewFrame). */
  listingPreview?: ListingPreviewOptions;
  /** The host draws its own header above the wizard (see FocusTopBar `embedded`). */
  embedded?: boolean;
}

export function Wizard({
  boatId,
  exitHref = "/teknelerim",
  exitLabel = "Teknelerime dön",
  homeHref,
  homeLabel,
  notice,
  renderFinish,
  statusMessages,
  listingPreview,
  embedded,
}: WizardProps) {
  const router = useRouter();
  const { config, boat, setBoat, error, loading, reload } = useBoatWizard(boatId);
  const [active, setActive] = useState<WizardStep>("LISTING_MODEL");
  const [synced, setSynced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");

  useEffect(() => {
    setSynced(false);
    setActive("LISTING_MODEL");
    setSubmitError(null);
  }, [boatId]);

  useEffect(() => {
    if (boat?.id === boatId && !synced) {
      setActive(boat.progress.activeStep ?? boat.progress.currentStep);
      setSynced(true);
    }
  }, [boat, boatId, synced]);

  // Ekran değişince sayfanın başına dön (uzun ekranlardan sonra yeni soru görünsün).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [active]);

  function syncBoat(updated: SerializedBoat) {
    void setBoat(updated);
  }

  function handleSaved(updated: SerializedBoat) {
    void setBoat(updated);
    if (active === PREVIEW_ID) return;
    const idx = stepIndex(active);
    const next = STEP_ORDER[Math.min(idx + 1, STEP_ORDER.length - 1)] ?? active;
    setActive(next);
  }

  async function submit() {
    if (!boat) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await api.submit(boat.id);
      await setBoat(updated);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Gönderilemedi");
    } finally {
      setSubmitting(false);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-16">
        <Alert>{error}</Alert>
        <button
          type="button"
          onClick={() => router.push(exitHref)}
          className="mt-6 text-[15px] font-semibold text-brand-600 underline-offset-4 hover:underline"
        >
          {exitLabel}
        </button>
      </div>
    );
  }

  if (loading || !config || !boat || boat.id !== boatId) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  // Istanbul boats (the captain's first answer on "Yeni tekne") have their own flow.
  if (isIstanbulBoat(boat.structuredRules)) {
    return (
      <IstanbulWizard
        key={boat.id}
        boat={boat}
        config={config}
        setBoat={setBoat}
        reload={reload}
        exitHref={exitHref}
        exitLabel={exitLabel}
        homeHref={homeHref}
        homeLabel={homeLabel}
        notice={notice}
        renderFinish={renderFinish}
        statusMessages={statusMessages}
        listingPreview={listingPreview}
        embedded={embedded}
      />
    );
  }

  const isPreview = active === PREVIEW_ID;
  // Pending listings stay editable: the captain can revise while it waits for
  // review; saved changes keep the PENDING_REVIEW status (no re-submit needed).
  const canEditSteps =
    boat.status === "DRAFT" ||
    boat.status === "REJECTED" ||
    boat.status === "ACTIVE" ||
    boat.status === "PENDING_REVIEW";
  const canSubmit = boat.status === "DRAFT" || boat.status === "REJECTED";
  const idx = isPreview ? STEP_ORDER.length - 1 : stepIndex(active);
  const StepComponent = isPreview ? null : STEP_COMPONENTS[active as OnboardingStep];

  const completed = boat.progress.completedSteps;
  // First not-yet-completed step = the step the captain should be working on.
  const currentBoatStep = completed.length
    ? STEP_ORDER.find((s) => !completed.includes(s)) ?? "DOCUMENTS"
    : "LISTING_MODEL";
  const currentIdx = stepIndex(currentBoatStep);
  // Airbnb-style gating: a step is reachable only if it is already completed
  // (revisit) or it is the next step to complete. Jumping ahead to a locked
  // step is not allowed until the preceding steps are saved.
  const allStepsDone = STEP_ORDER.every((s) => completed.includes(s));
  const stepperItems: FocusStep[] = [
    ...STEP_ORDER.map((step, i) => ({
      id: step,
      label: STEP_LABELS[step],
      done: completed.includes(step),
      reachable: completed.includes(step) || i <= currentIdx,
      lockedHint: `Bu adıma geçmek için önce "${STEP_LABELS[currentBoatStep]}" adımını tamamlayın.`,
    })),
    {
      id: PREVIEW_ID,
      label: "Önizleme",
      done: false,
      reachable: allStepsDone,
      lockedHint: "Önizleme için önce tüm adımları tamamlayın.",
    },
  ];

  // Alt çubuktaki ilerleme: akıştaki konum (önizleme dahil).
  const progress = ((isPreview ? STEP_ORDER.length + 1 : idx + 1) / (STEP_ORDER.length + 1)) * 100;

  return (
    <WizardChromeProvider value={{ progress }}>
      <div className="min-h-screen bg-white">
        <FocusTopBar
          steps={stepperItems}
          currentId={active}
          onSelect={(id) => setActive(id as WizardStep)}
          homeHref={homeHref}
          homeLabel={homeLabel}
          embedded={embedded}
          actions={
            <>
              {canEditSteps ? (
                <AutosaveStatusIndicator
                  status={autosaveStatus}
                  lastSavedAt={boat.lastSavedAt}
                  className="mr-2 hidden md:flex"
                />
              ) : null}
              <TopBarButton onClick={() => router.push(exitHref)} title="Değişiklikler otomatik kaydedilir">
                <span className="sm:hidden">Çık</span>
                <span className="hidden sm:inline">Kaydet ve çık</span>
              </TopBarButton>
            </>
          }
        />

        <main
          className={
            isPreview
              ? "mx-auto w-full max-w-[1280px] px-5 pb-36 pt-10 sm:px-8"
              : "mx-auto w-full max-w-[720px] px-5 pb-36 pt-10 sm:px-8 sm:pt-14"
          }
        >
          <div className="min-w-0">
            <h2 className="mb-6 truncate text-[13px] font-semibold text-accent-600">
              {boat.title || "İsimsiz taslak"}
              <span className="font-medium text-gray-400"> · Tekne ilanı</span>
            </h2>

            {notice ? <div className="mb-8">{notice}</div> : null}

            {boat.status === "REJECTED" && boat.rejectionReason ? (
              <div className="mb-8">
                <Alert>
                  {statusMessages?.REJECTED ?? (
                    <>Reddedildi: {boat.rejectionReason}. Düzenleyip tekrar gönderebilirsin.</>
                  )}
                </Alert>
              </div>
            ) : null}

            {boat.status === "PENDING_REVIEW" ? (
              <div className="mb-8">
                <Alert variant="info">
                  {statusMessages?.PENDING_REVIEW ?? (
                    <>
                      İlanın incelemede (ortalama 24-48 saat). Düzenlemeye devam edebilirsin;
                      değişikliklerin kaydedilir ve ilan onay beklemeye devam eder.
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

            {isPreview ? (
              <PreviewStep
                boat={boat}
                config={config}
                onSaved={handleSaved}
                reload={reload}
                goBack={() => setActive("DOCUMENTS")}
                listingPreview={listingPreview}
              />
            ) : canEditSteps && StepComponent ? (
              <StepComponent
                boat={boat}
                config={config}
                onSaved={handleSaved}
                reload={reload}
                goBack={() => setActive(STEP_ORDER[Math.max(idx - 1, 0)] ?? active)}
                syncBoat={syncBoat}
                onAutosaveStatusChange={setAutosaveStatus}
              />
            ) : (
              <p className="text-sm text-gray-500">
                Bu ilan şu an düzenlenemez ({STATUS_LABELS[boat.status]}).
              </p>
            )}

            {renderFinish && (isPreview || active === "DOCUMENTS") ? (
              <div className="mt-12">{renderFinish({ boat, setBoat })}</div>
            ) : null}

            {!renderFinish && canSubmit && (isPreview || active === "DOCUMENTS") ? (
              <section className="mt-12 rounded-card border border-gray-200 bg-cream/60 p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-md">
                    <p className="text-[16px] font-bold text-ink">İncelemeye gönder</p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-gray-500">
                      Tüm zorunlu adımlar tamamlandığında (en az 1 fotoğraf, fiyat ve belge)
                      gönderebilirsin.
                    </p>
                  </div>
                  <Button
                    size="lg"
                    className="sm:shrink-0"
                    disabled={!boat.progress.isReadyForReview || submitting}
                    onClick={submit}
                  >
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

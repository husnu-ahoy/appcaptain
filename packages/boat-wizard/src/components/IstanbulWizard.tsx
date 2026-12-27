"use client";

/**
 * İstanbul tekneleri için ilan akışı. Ortak adımlar (özellikler, donanımlar, açıklama,
 * fotoğraf, fiyat, belgeler) genel sihirbazla aynı bileşenlerdir; kiralama modeli ve
 * konum adımlarının yerini İstanbul'a özel ekranlar alır (bkz. istanbul-screens.tsx).
 * Hangi akışın açılacağına `Wizard` karar verir (teknenin `market` değeri).
 */

import { Alert, BoatDetailView, Button, FontAwesomeIcon, faEye, faPaperPlane } from "@ahoy/ui";
import { DolphinMascot } from "@ahoy/ui/panel/mascot";
import { missingIstanbulSections, readIstanbulProfile, toBoatDetailViewModel, type IstanbulProfile } from "@ahoy/shared";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api";
import type { AutosaveStatus } from "../hooks/useAutosaveDraft";
import { STATUS_LABELS } from "../onboarding";
import { ISTANBUL_SCREEN_CHECKS, needsMorePhotos, type IstanbulScreenId } from "../progress";
import type { OnboardingConfig, OnboardingStep, ResolvedOnboardingConfig, SerializedBoat } from "../types";
import { AutosaveStatusIndicator } from "./autosave-status";
import { FocusTopBar, TopBarButton, WizardBackButton, WizardChromeProvider, WizardFooterBar, type FocusStep } from "./focus";
import { ListingPreviewFrame } from "./ListingPreviewFrame";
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

type ScreenId = IstanbulScreenId | "preview";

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

/** Her ekranın bileşeni; sıra, ad ve "bitti" koşulu progress.ts'teki listeden gelir. */
const VIEWS: Record<IstanbulScreenId, Pick<ScreenDef, "step" | "screen">> = {
  features: { step: { key: "BOAT_TYPE_FEATURES", component: BoatTypeFeaturesStep } },
  amenities: { step: { key: "AMENITIES", component: AmenitiesStep } },
  ports: { screen: IstanbulPortsScreen },
  schedule: { screen: IstanbulScheduleScreen },
  conditions: { screen: IstanbulConditionsScreen },
  description: { step: { key: "DESCRIPTION_RULES", component: DescriptionRulesStep } },
  photos: { step: { key: "PHOTOS", component: PhotosStep } },
  pricing: { step: { key: "PRICING", component: PricingStep } },
  offers: { screen: IstanbulOffersScreen },
  payment: { screen: IstanbulPaymentScreen },
  documents: { step: { key: "DOCUMENTS", component: DocumentsStep } },
};

const SCREENS: ScreenDef[] = ISTANBUL_SCREEN_CHECKS.map((c) => ({
  id: c.id,
  label: c.label,
  optional: c.optional,
  ...VIEWS[c.id],
  done: (boat, profile) =>
    c.done(
      {
        completedSteps: boat.progress.completedSteps,
        structuredRules: boat.structuredRules,
        photoCount: boat.photos.length,
        status: boat.status,
      },
      profile
    ),
}));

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
  exitHref = "/teknelerim",
  homeHref,
  homeLabel,
  notice,
  renderFinish,
  statusMessages,
  listingPreview,
  embedded,
}: IstanbulWizardProps) {
  const router = useRouter();
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const done = SCREENS.map((s) => s.done(boat, profile));
  // Sıradaki ekran: zorunlu olup henüz kaydedilmemiş ilk ekran.
  const firstOpen = SCREENS.findIndex((s, i) => !s.optional && !done[i]);
  const allDone = firstOpen === -1;

  const [active, setActive] = useState<ScreenId>(() => (allDone ? PREVIEW : (SCREENS[firstOpen] as ScreenDef).id));
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");

  // Ekran değişince sayfanın başına dön (uzun ekranlardan sonra yeni soru görünsün).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [active, submitted]);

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
      setSubmitted(true);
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
  const ready =
    boat.progress.isReadyForReview &&
    missingIstanbulSections(profile, boat.structuredRules).length === 0 &&
    !needsMorePhotos({ photoCount: boat.photos.length, status: boat.status });
  const waiting = SCREENS.filter((s, i) => !s.optional && !done[i]).map((s) => s.label);
  // Kaptan önizlemeyi sitedeki sayfayla, çerçevesiz ve tam ekran görür (admin kendi bitirme kutusunu çizer).
  const fullPreview = isPreview && canEdit && !renderFinish && listingPreview ? listingPreview : null;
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
    listingPreview,
    documentsActions: (
      <div className="flex items-center gap-2 sm:gap-3">
        <Button size="lg" variant="outline" className="px-4 sm:px-6" onClick={() => setActive(PREVIEW)}>
          <FontAwesomeIcon icon={faEye} className="hidden text-[14px] sm:inline" aria-hidden />
          <span className="sm:hidden">Önizle</span>
          <span className="hidden sm:inline">İlanı önizle</span>
        </Button>
        {canSubmit && !renderFinish ? <SubmitButton ready={ready} busy={submitting} onClick={submit} /> : null}
      </div>
    ),
  };

  if (submitted) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-var(--bw-sticky-top,0px))] w-full max-w-[560px] flex-col items-center justify-center px-5 py-12 text-center">
        <DolphinMascot className="h-[190px] w-[190px] sm:h-[220px] sm:w-[220px]" />
        <h1 role="status" className="mt-6 text-[30px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[38px]">
          İlanın gönderildi
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-gray-500 sm:text-[17px]">
          Ekibimiz ilanını inceliyor. 24-48 saat içinde sana e-postayla döneceğiz.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => router.push(exitHref)}>
            Teknelerime dön
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => {
              setSubmitted(false);
              setActive(PREVIEW);
            }}
          >
            İlanımı gör
          </Button>
        </div>
      </main>
    );
  }

  const topBar = (
    <FocusTopBar
      steps={stepperItems}
      currentId={active}
      onSelect={(id) => setActive(id as ScreenId)}
      homeHref={homeHref}
      homeLabel={homeLabel}
      embedded={embedded}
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
  );

  if (fullPreview) {
    const strip =
      submitError ??
      (boat.status === "REJECTED" && boat.rejectionReason
        ? `Düzeltme gerekiyor: ${boat.rejectionReason}`
        : boat.status === "PENDING_REVIEW"
          ? "İlanın incelemede. 24-48 saat içinde sana e-postayla döneceğiz."
          : boat.status === "ACTIVE"
            ? "İlanın yayında."
            : null);
    return (
      <WizardChromeProvider value={{ progress }}>
        {/* Üst menü ile alt çubuk arasını sitedeki sayfanın kendisi doldurur; kart ya da ikinci başlık yok. */}
        <div className="flex h-[calc(100dvh-var(--bw-sticky-top,0px))] flex-col bg-white pb-[76px] sm:pb-[84px]">
          {topBar}
          {strip ? (
            <p role="status" className="border-b border-gray-200/80 bg-gray-50 px-5 py-2.5 text-center text-[13.5px] font-medium text-ink">
              {strip}
            </p>
          ) : null}
          <ListingPreviewFrame
            {...fullPreview}
            boat={boat}
            className="min-h-0 flex-1"
            fallback={
              <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                  <BoatDetailView model={toBoatDetailViewModel(boat)} bookingDisabled showPlaceholders />
                  <div className="mt-10">
                    <IstanbulSummary rules={boat.structuredRules} />
                  </div>
                </div>
              </div>
            }
          />
        </div>
        <WizardFooterBar>
          <WizardBackButton onClick={goBack} />
          {canSubmit ? <SubmitButton ready={ready} busy={submitting} onClick={submit} /> : null}
        </WizardFooterBar>
      </WizardChromeProvider>
    );
  }

  return (
    <WizardChromeProvider value={{ progress }}>
      <div className="min-h-screen bg-white">
        {topBar}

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
                {/* Tekne sayfasında yeri olmayan bilgiler (menüler, paketler, teknede ödeme …). */}
                {listingPreview ? (
                  <details className="group mt-8">
                    <summary className="cursor-pointer text-[15px] font-semibold text-ink underline underline-offset-4">
                      Girdiğin tur bilgilerinin özeti
                    </summary>
                    <div className="mt-5">
                      <IstanbulSummary rules={boat.structuredRules} />
                    </div>
                  </details>
                ) : (
                  <div className="mt-10">
                    <IstanbulSummary rules={boat.structuredRules} />
                  </div>
                )}
              </>
            ) : current?.step ? (
              <current.step.component key={current.id} {...stepProps} />
            ) : current?.screen ? (
              <current.screen key={current.id} boat={boat} onSaved={handleSaved} goBack={goBack} />
            ) : null}

            {active === "documents" && canSubmit && !renderFinish ? (
              <div className="mt-8 space-y-4">
                {!ready ? (
                  <p role="status" className="text-[14.5px] leading-relaxed text-gray-500">
                    Göndermek için kalan adımlar: <span className="font-semibold text-ink">{waiting.join(", ")}</span>
                  </p>
                ) : null}
                {submitError ? <Alert>{submitError}</Alert> : null}
              </div>
            ) : null}

            {renderFinish && atEnd ? <div className="mt-12">{renderFinish({ boat, setBoat })}</div> : null}
          </div>
        </main>
      </div>
    </WizardChromeProvider>
  );
}

function SubmitButton({ ready, busy, onClick }: { ready: boolean; busy: boolean; onClick: () => void }) {
  return (
    <Button size="lg" className="px-5 sm:px-7" disabled={!ready || busy} onClick={onClick}>
      {busy ? (
        "Gönderiliyor…"
      ) : (
        <>
          <span className="sm:hidden">Gönder</span>
          <span className="hidden sm:inline">İlanı gönder</span>
          <FontAwesomeIcon icon={faPaperPlane} className="text-[14px]" aria-hidden />
        </>
      )}
    </Button>
  );
}

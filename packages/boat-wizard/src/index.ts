/**
 * @ahoy/boat-wizard — the boat listing wizard shared by the captain panel and
 * the admin panel. Host apps call `configureBoatWizardApi()` with their own
 * API implementation, then render `<Wizard boatId=… />`.
 */
export { Wizard, type WizardFinishContext, type WizardProps } from "./components/Wizard";
export { IstanbulSummary } from "./components/istanbul-screens";
export { ListingPreviewFrame, type ListingPreviewOptions } from "./components/ListingPreviewFrame";
export {
  FocusTopBar,
  TopBarButton,
  WizardChromeProvider,
  WizardFooterBar,
  WizardHeading,
  type FocusStep,
} from "./components/focus";
export {
  ApiError,
  configureBoatWizardApi,
  resolveContentType,
  uploadWithSignedUrl,
  type BoatWizardApi,
} from "./api";
export { STATUS_LABELS, STATUS_STYLES, STEP_LABELS, STEP_ORDER, stepIndex } from "./onboarding";
export { invalidateBrandCatalog } from "./brand-catalog";
export { useBoatWizard } from "./hooks/useBoatWizard";
export type {
  OnboardingConfig,
  ResolvedOnboardingConfig,
  SerializedBoat,
  UploadUrlResponse,
} from "./types";

export { wizardProgress, ISTANBUL_SCREEN_CHECKS, type WizardProgress, type ProgressSource } from "./progress";

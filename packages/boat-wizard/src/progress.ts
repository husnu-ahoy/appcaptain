import {
  ISTANBUL_MIN_PHOTOS,
  STEP_ORDER,
  isIstanbulBoat,
  isIstanbulConditionsAnswered,
  isIstanbulPaymentAnswered,
  readIstanbulProfile,
  type IstanbulProfile,
} from "@ahoy/shared";
import { STEP_LABELS } from "./onboarding";
import type { OnboardingStep } from "./types";

/** İlerlemeyi hesaplamak için gereken en az bilgi (liste kartı da tam tekne de verir). */
export interface ProgressSource {
  completedSteps: readonly OnboardingStep[];
  structuredRules: Record<string, unknown> | null | undefined;
  /** İkisi birlikte verilirse gönderilmemiş İstanbul ilanında en az fotoğraf sayısı aranır. */
  photoCount?: number;
  status?: string;
}

/** Fotoğraf alt sınırı yalnız henüz gönderilmemiş ilanda aranır; yayındaki eski ilanlar etkilenmez. */
export const needsMorePhotos = (s: Pick<ProgressSource, "photoCount" | "status">): boolean =>
  (s.status === "DRAFT" || s.status === "REJECTED") && (s.photoCount ?? ISTANBUL_MIN_PHOTOS) < ISTANBUL_MIN_PHOTOS;

export type IstanbulScreenId =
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
  | "documents";

export interface IstanbulScreenCheck {
  id: IstanbulScreenId;
  label: string;
  /** Genel sihirbazla ortak adım (tamamlanması `completedSteps` ile izlenir). */
  stepKey?: OnboardingStep;
  /** İsteğe bağlı ekranlar sonrakileri kilitlemez ve ilerlemeye sayılmaz. */
  optional?: boolean;
  done: (source: ProgressSource, profile: IstanbulProfile) => boolean;
}

const stepDone = (key: OnboardingStep) => (s: ProgressSource) => s.completedSteps.includes(key);

/** İstanbul sihirbazının ekranları, sırası ve "bitti" koşulları. Sihirbaz ve tekne kartları buradan okur. */
export const ISTANBUL_SCREEN_CHECKS: IstanbulScreenCheck[] = [
  { id: "features", label: "Tekne", stepKey: "BOAT_TYPE_FEATURES", done: stepDone("BOAT_TYPE_FEATURES") },
  { id: "amenities", label: "Donanımlar", stepKey: "AMENITIES", done: stepDone("AMENITIES") },
  { id: "ports", label: "Kalkış limanı", done: (_s, p) => p.ports !== undefined },
  { id: "schedule", label: "Tur düzeni", done: (_s, p) => p.schedule !== undefined },
  { id: "conditions", label: "Tekne koşulları", done: (_s, p) => isIstanbulConditionsAnswered(p) },
  { id: "description", label: "Başlık ve açıklama", stepKey: "DESCRIPTION_RULES", done: stepDone("DESCRIPTION_RULES") },
  { id: "photos", label: "Fotoğraflar", stepKey: "PHOTOS", done: (s) => s.completedSteps.includes("PHOTOS") && !needsMorePhotos(s) },
  { id: "pricing", label: "Fiyat", stepKey: "PRICING", done: stepDone("PRICING") },
  {
    id: "offers",
    label: "Menü ve ekstralar",
    optional: true,
    done: (_s, p) => p.menus !== undefined || p.packages !== undefined || p.extras !== undefined,
  },
  {
    id: "payment",
    label: "Rezervasyon ve ödeme",
    // Ön ödeme oranı ve iptal koşulu bu ekrandan kural anahtarlarına yazılır.
    done: (s, p) => p.payment !== undefined && isIstanbulPaymentAnswered(s.structuredRules),
  },
  { id: "documents", label: "Belgeler", stepKey: "DOCUMENTS", done: stepDone("DOCUMENTS") },
];

export interface WizardProgress {
  market: "istanbul" | "coastal";
  /** Tamamlanan zorunlu adım sayısı. */
  done: number;
  /** Zorunlu adım sayısı. */
  total: number;
  percent: number;
  /** Sıradaki adımın sihirbazdaki adı; hepsi bittiyse null. */
  nextLabel: string | null;
}

/** Taslağın sihirbazda nerede olduğunu, tekneyi açan sihirbazın kendi adımlarıyla söyler. */
export function wizardProgress(source: ProgressSource): WizardProgress {
  if (isIstanbulBoat(source.structuredRules)) {
    const profile = readIstanbulProfile(source.structuredRules);
    const required = ISTANBUL_SCREEN_CHECKS.filter((c) => !c.optional);
    const doneFlags = required.map((c) => c.done(source, profile));
    const done = doneFlags.filter(Boolean).length;
    const next = required.find((_c, i) => !doneFlags[i]);
    return {
      market: "istanbul",
      done,
      total: required.length,
      percent: Math.round((done / required.length) * 100),
      nextLabel: next?.label ?? null,
    };
  }
  const done = STEP_ORDER.filter((s) => source.completedSteps.includes(s)).length;
  const next = STEP_ORDER.find((s) => !source.completedSteps.includes(s));
  return {
    market: "coastal",
    done,
    total: STEP_ORDER.length,
    percent: Math.round((done / STEP_ORDER.length) * 100),
    nextLabel: next ? STEP_LABELS[next] : null,
  };
}

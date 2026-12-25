import {
  ExperienceCategory,
  ExperienceStep,
  ExperiencePricingType,
  CancellationPolicyType,
  ExperienceStatus,
  ExperienceProductType,
  ExperienceDifficultyLevel,
  CustomerInfoFieldType,
} from "./enums";

/** Canonical experience wizard step order. */
export const EXPERIENCE_STEP_ORDER: ExperienceStep[] = [
  ExperienceStep.CATEGORY,
  ExperienceStep.TITLE_DESCRIPTION,
  ExperienceStep.INCLUDED_INFO,
  ExperienceStep.LOGISTICS,
  ExperienceStep.PRICING,
  ExperienceStep.CANCELLATION,
  ExperienceStep.MEDIA,
];

export const EXPERIENCE_STEP_LABELS: Record<ExperienceStep, string> = {
  [ExperienceStep.CATEGORY]: "Kategori",
  [ExperienceStep.TITLE_DESCRIPTION]: "Başlık & Açıklama",
  [ExperienceStep.INCLUDED_INFO]: "Dahil / Hariç",
  [ExperienceStep.LOGISTICS]: "Buluşma ve Katılım",
  [ExperienceStep.PRICING]: "Fiyatlandırma",
  [ExperienceStep.CANCELLATION]: "İptal Politikası",
  [ExperienceStep.MEDIA]: "Medya",
};

export const EXPERIENCE_CATEGORY_LABELS: Record<ExperienceCategory, string> = {
  [ExperienceCategory.BOAT_TOUR]: "Tekne Turu",
  [ExperienceCategory.WATER_SPORTS]: "Su Sporları",
  [ExperienceCategory.FISHING]: "Balıkçılık",
  [ExperienceCategory.DIVING_SNORKELING]: "Dalış / Şnorkel",
  [ExperienceCategory.SUNSET_CRUISE]: "Gün Batımı Turu",
  [ExperienceCategory.PRIVATE_CHARTER_EXPERIENCE]: "Özel Charter Deneyimi",
  [ExperienceCategory.WORKSHOP_CLASS]: "Atölye / Ders",
  [ExperienceCategory.OTHER]: "Diğer",
};

export const EXPERIENCE_STATUS_LABELS: Record<ExperienceStatus, string> = {
  [ExperienceStatus.DRAFT]: "Taslak",
  [ExperienceStatus.PENDING_REVIEW]: "İncelemede",
  [ExperienceStatus.CHANGES_REQUESTED]: "Değişiklik İstendi",
  [ExperienceStatus.APPROVED]: "Onaylandı",
  [ExperienceStatus.ACTIVE]: "Yayında",
  [ExperienceStatus.PAUSED]: "Duraklatıldı",
  [ExperienceStatus.REJECTED]: "Reddedildi",
};

export const CANCELLATION_POLICY_LABELS: Record<CancellationPolicyType, string> = {
  [CancellationPolicyType.FREE_24H]: "24 saat önce ücretsiz iptal",
  [CancellationPolicyType.FREE_48H]: "48 saat önce ücretsiz iptal",
  [CancellationPolicyType.NON_REFUNDABLE]: "İade yok",
  [CancellationPolicyType.CUSTOM]: "Özel politika",
};

export const EXPERIENCE_PRICING_TYPE_LABELS: Record<ExperiencePricingType, string> = {
  [ExperiencePricingType.PER_PERSON]: "Kişi başı",
  [ExperiencePricingType.PER_GROUP]: "Grup başı",
};

export const EXPERIENCE_PRODUCT_TYPE_LABELS: Record<ExperienceProductType, string> = {
  [ExperienceProductType.TOUR]: "Tur",
  [ExperienceProductType.ACTIVITY]: "Aktivite",
  [ExperienceProductType.TRANSFER]: "Transfer",
  [ExperienceProductType.TICKET]: "Bilet",
};

export const EXPERIENCE_DIFFICULTY_LEVEL_LABELS: Record<ExperienceDifficultyLevel, string> = {
  [ExperienceDifficultyLevel.EASY]: "Kolay",
  [ExperienceDifficultyLevel.MEDIUM]: "Orta",
  [ExperienceDifficultyLevel.HARD]: "Zor",
  [ExperienceDifficultyLevel.EXPERT]: "Uzman",
};

export const CUSTOMER_INFO_FIELD_TYPE_LABELS: Record<CustomerInfoFieldType, string> = {
  [CustomerInfoFieldType.TEXT]: "Metin",
  [CustomerInfoFieldType.DATE]: "Tarih",
  [CustomerInfoFieldType.FILE]: "Dosya Yükleme",
  [CustomerInfoFieldType.DROPDOWN]: "Açılır Liste",
};

type AgeRange = { minAge: number; maxAge: number | null };

const LAST_AGE = 99;

/** Aynı yaşı iki grup birden kapsıyor mu? */
export function ageGroupsOverlap(groups: readonly AgeRange[]): boolean {
  const sorted = [...groups].sort((a, b) => a.minAge - b.minAge);
  return sorted.some((g, i) => i > 0 && (sorted[i - 1]!.maxAge ?? LAST_AGE) >= g.minAge);
}

/** Hiçbir gruba girmeyen, yani temel fiyatı ödeyen yaşlar. */
export function remainingAges(groups: readonly AgeRange[], fromAge = 0): AgeRange[] {
  const free: AgeRange[] = [];
  let next = fromAge;
  for (const g of [...groups].sort((a, b) => a.minAge - b.minAge)) {
    if (g.minAge > next) free.push({ minAge: next, maxAge: g.minAge - 1 });
    next = Math.max(next, (g.maxAge ?? LAST_AGE) + 1);
  }
  if (next <= LAST_AGE) free.push({ minAge: next, maxAge: null });
  return free;
}

/** "0–2", "5", "65+" */
export function ageRangeText(range: AgeRange): string {
  if (range.maxAge === null) return `${range.minAge}+`;
  return range.minAge === range.maxAge ? String(range.minAge) : `${range.minAge}–${range.maxAge}`;
}

/** Sezonda kişi başı fiyat değişince yaş grubu fiyatı da aynı oranda değişir (tam liraya yuvarlanır). */
export function ageGroupPriceOn(groupPrice: number, basePrice: number, dayPrice: number): number {
  if (groupPrice === 0 || basePrice <= 0 || dayPrice === basePrice) return groupPrice;
  return Math.round((groupPrice * dayPrice) / basePrice);
}

export function experienceStepIndex(step: ExperienceStep): number {
  return EXPERIENCE_STEP_ORDER.indexOf(step);
}

/** Tamamlanan adımlardan yüzde (0-100) hesaplar. */
export function experienceCompletionPercent(
  completedSteps: ExperienceStep[]
): number {
  const total = EXPERIENCE_STEP_ORDER.length;
  if (total === 0) return 0;
  const done = new Set(completedSteps);
  const count = EXPERIENCE_STEP_ORDER.filter((s) => done.has(s)).length;
  return Math.round((count / total) * 100);
}

export interface ExperienceProgressState {
  completedSteps: ExperienceStep[];
  currentStep: ExperienceStep;
  isReadyForSubmit: boolean;
}

export function computeExperienceProgress(
  completedSteps: ExperienceStep[],
  justCompleted?: ExperienceStep
): ExperienceProgressState {
  const set = new Set<ExperienceStep>(completedSteps);
  if (justCompleted) set.add(justCompleted);
  const completed = EXPERIENCE_STEP_ORDER.filter((s) => set.has(s));
  const currentStep =
    EXPERIENCE_STEP_ORDER.find((s) => !set.has(s)) ?? ExperienceStep.MEDIA;
  const isReadyForSubmit = EXPERIENCE_STEP_ORDER.every((s) => set.has(s));
  return { completedSteps: completed, currentStep, isReadyForSubmit };
}

/** Bir "Neler yapacaksın?" adımı (dto/experience.ts'teki ExperiencePlanStep ile aynı biçim). */
interface PlanStepShape {
  title: string;
  text: string | null;
  photoUrl: string | null;
}

/** Veritabanındaki ya da dışarıdan gelen değeri temiz adımlara çevirir; bozuk satırları atar. */
export function planStepsOf(value: unknown): PlanStepShape[] {
  if (!Array.isArray(value)) return [];
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return value.flatMap((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    const title = text(row.title);
    return title ? [{ title, text: text(row.text), photoUrl: text(row.photoUrl) }] : [];
  });
}

/**
 * Sayfada gösterilecek adımlar: kaptan adımları yazdıysa onlar, yazmadıysa eski "öne çıkanlar"
 * maddeleri başlık olarak. Fotoğraf yalnız deneyimin kendi fotoğraflarından biriyse kalır.
 */
export function experiencePlan(exp: {
  planSteps?: readonly PlanStepShape[] | null;
  highlights: readonly string[];
  coverPhotoUrl?: string | null;
  photoUrls?: readonly string[] | null;
}): PlanStepShape[] {
  const own = new Set([exp.coverPhotoUrl, ...(exp.photoUrls ?? [])].filter(Boolean));
  const steps = exp.planSteps?.length ? exp.planSteps : exp.highlights.map((title) => ({ title, text: null, photoUrl: null }));
  return steps.map((s) => ({ title: s.title, text: s.text ?? null, photoUrl: s.photoUrl && own.has(s.photoUrl) ? s.photoUrl : null }));
}

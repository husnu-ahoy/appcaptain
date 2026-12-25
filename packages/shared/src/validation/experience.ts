import { z } from "zod";
import {
  CancellationPolicyType,
  ExperienceCategory,
  ExperiencePricingType,
  ExperienceStatus,
  ExperienceStep,
  ExperienceProductType,
  ExperienceDifficultyLevel,
  CustomerInfoFieldType,
} from "../enums";
import { ageGroupsOverlap } from "../experience";

const stringItem = z.string().trim().min(1);
const stringList = z.array(stringItem);
const optionalStringList = z.array(stringItem).default([]);

export const experienceStep1Schema = z.object({
  category: z.nativeEnum(ExperienceCategory),
  secondaryCategories: z.array(z.nativeEnum(ExperienceCategory)).default([]),
  productType: z.nativeEnum(ExperienceProductType).optional().nullable(),
});

/** "Neler yapacaksın?" adımlarının sınırları. */
export const MAX_PLAN_STEPS = 8;
/** Başlık sınırı eski "öne çıkanlar" kutusuyla aynı: önceden yazılmış maddeler adım olarak kalabilsin. */
export const PLAN_STEP_TITLE_MAX = 160;
export const PLAN_STEP_TEXT_MAX = 240;

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const planStepsSchema = z
  .array(
    z.object({
      title: z.string().trim().min(1).max(PLAN_STEP_TITLE_MAX),
      text: z.preprocess(blankToNull, z.string().trim().max(PLAN_STEP_TEXT_MAX).nullable().default(null)),
      // Adres biçimi burada aranmaz: sunucu yalnız deneyimin kendi fotoğraflarından birini kabul eder.
      photoUrl: z.preprocess(blankToNull, z.string().trim().max(1000).nullable().default(null)),
    })
  )
  .max(MAX_PLAN_STEPS, `En fazla ${MAX_PLAN_STEPS} adım eklenebilir`);

export const experienceStep2Schema = z.object({
  title: z.string().trim().min(10).max(120),
  referenceCode: z.string().trim().max(40).optional().nullable(),
  shortDescription: z.string().trim().min(20).max(300),
  fullDescription: z.string().trim().min(100).max(5000),
  highlights: stringList.min(1, "En az bir adım ekleyin"),
  // Adımların açıklaması ve fotoğrafı; gönderilirse highlights bu adımların başlıkları olur.
  planSteps: planStepsSchema.optional(),
  keywords: optionalStringList,
});

export const experienceStep3Schema = z.object({
  included: stringList.min(1, "En az bir dahil olan madde ekleyin"),
  notIncluded: optionalStringList,
  notAllowed: optionalStringList,
  toBring: optionalStringList,
  knowBeforeYouGo: optionalStringList,
  emergencyContactPhone: z.string().trim().min(6).max(30).optional().nullable(),
  difficultyLevel: z.nativeEnum(ExperienceDifficultyLevel).optional().nullable(),
});

/** Otelden alış alanının mesafe sınırları (km). */
export const PICKUP_RADIUS_MIN_KM = 1;
export const PICKUP_RADIUS_MAX_KM = 100;
export const MAX_AGE_GROUPS = 6;

const pickupZoneSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusKm: z.number().min(PICKUP_RADIUS_MIN_KM).max(PICKUP_RADIUS_MAX_KM),
  label: z.string().trim().max(120).nullable(),
});

const ageGroupsSchema = z
  .array(
    z
      .object({
        minAge: z.number().int().min(0).max(99),
        maxAge: z.number().int().min(0).max(99).nullable(),
        price: z.number().min(0).max(10_000_000),
      })
      .refine((g) => g.maxAge === null || g.maxAge >= g.minAge, "Yaş aralığının sonu başından küçük olamaz")
  )
  .max(MAX_AGE_GROUPS, `En fazla ${MAX_AGE_GROUPS} yaş grubu eklenebilir`)
  .refine((groups) => !ageGroupsOverlap(groups), "Yaş grupları birbiriyle çakışmamalı")
  .transform((groups) => [...groups].sort((a, b) => a.minAge - b.minAge));

export const experienceStep4Schema = z
  .object({
    durationMinutes: z.coerce.number().int().min(15).max(24 * 60),
    meetingPoint: z.string().trim().min(5).max(500),
    meetingPointLat: z.coerce.number().min(-90).max(90).optional().nullable(),
    meetingPointLng: z.coerce.number().min(-180).max(180).optional().nullable(),
    meetingTime: z.string().trim().min(2).max(100),
    endPoint: z.string().trim().max(500).optional().default(""),
    endPointLat: z.coerce.number().min(-90).max(90).optional().nullable(),
    endPointLng: z.coerce.number().min(-180).max(180).optional().nullable(),
    isSameEndPoint: z.coerce.boolean().optional().default(true),
    languages: stringList.min(1, "En az bir dil seçin"),
    minParticipants: z.coerce.number().int().min(1).max(500),
    maxParticipants: z.coerce.number().int().min(1).max(500),
    minAge: z.coerce.number().int().min(0).max(99).optional().nullable(),
    ticketType: z.string().trim().max(40).optional().nullable(),
    requiredEquipment: optionalStringList,
    accessibilityInfo: z.string().trim().max(1000).optional().nullable(),
    accessibilityOptions: optionalStringList,
    pickupOffered: z.coerce.boolean().optional().default(false),
    pickupAreas: z.string().trim().max(3000).optional().nullable(),
    pickupFee: z.coerce.number().min(0).optional().nullable(),
    pickupZone: pickupZoneSchema.optional().nullable(),
  })
  .refine((v) => v.maxParticipants >= v.minParticipants, {
    message: "Maksimum katılımcı minimumdan küçük olamaz",
    path: ["maxParticipants"],
  });

const experienceStep5Fields = z.object({
  basePrice: z.coerce.number().positive("Fiyat 0'dan büyük olmalı"),
  currency: z.string().trim().length(3).default("TRY"),
  pricingType: z.nativeEnum(ExperiencePricingType),
  childDiscountPercent: z.coerce.number().int().min(0).max(100).optional().nullable(),
  ageGroups: ageGroupsSchema.optional(),
  // Grup fiyatında grubun üst sınırı burada da sorulur; 4. adımdaki alanın aynısıdır.
  minParticipants: z.coerce.number().int().min(1).max(500).optional(),
  maxParticipants: z.coerce.number().int().min(1).max(500).optional(),
  currencyLocked: z.coerce.boolean().optional().default(false),
  displayCurrency: z.string().trim().length(3).optional().nullable(),
});

export const experienceStep5Schema = experienceStep5Fields
  .refine((v) => (v.maxParticipants === undefined) === (v.minParticipants === undefined), {
    message: "Katılımcı sayısının alt ve üst sınırı birlikte gönderilmeli",
    path: ["maxParticipants"],
  })
  .refine((v) => (v.maxParticipants ?? 0) >= (v.minParticipants ?? 0), {
    message: "Maksimum katılımcı minimumdan küçük olamaz",
    path: ["maxParticipants"],
  });

const cancellationTierSchema = z.object({
  daysBefore: z.coerce.number().int().min(0).max(365),
  refundPercent: z.coerce.number().int().min(0).max(100),
});

export const experienceStep6Schema = z
  .object({
    cancellationPolicy: z.nativeEnum(CancellationPolicyType),
    cancellationPolicyText: z.string().trim().max(2000).optional().nullable(),
    cancellationTiers: z.array(cancellationTierSchema).default([]),
  })
  .refine(
    (v) =>
      v.cancellationPolicy !== CancellationPolicyType.CUSTOM ||
      (v.cancellationPolicyText && v.cancellationPolicyText.length >= 10),
    {
      message: "Özel iptal politikası için açıklama gerekli",
      path: ["cancellationPolicyText"],
    }
  );

export const experienceStep7Schema = z.object({
  coverPhotoUrl: z.string().url("Kapak fotoğrafı zorunlu"),
  photoUrls: optionalStringList,
  videoUrl: z.string().url().optional().nullable(),
  // Adımlara fotoğraf bu adımda seçilir (fotoğraflar burada yüklenir).
  planSteps: planStepsSchema.optional(),
});

export const experienceSchema = z
  .object({
    category: experienceStep1Schema.shape.category,
    title: experienceStep2Schema.shape.title,
    referenceCode: experienceStep2Schema.shape.referenceCode,
    shortDescription: experienceStep2Schema.shape.shortDescription,
    fullDescription: experienceStep2Schema.shape.fullDescription,
    highlights: experienceStep2Schema.shape.highlights,
    keywords: experienceStep2Schema.shape.keywords,
    included: experienceStep3Schema.shape.included,
    notIncluded: experienceStep3Schema.shape.notIncluded,
    notAllowed: experienceStep3Schema.shape.notAllowed,
    toBring: experienceStep3Schema.shape.toBring,
    knowBeforeYouGo: experienceStep3Schema.shape.knowBeforeYouGo,
    emergencyContactPhone: experienceStep3Schema.shape.emergencyContactPhone,
    durationMinutes: experienceStep4Schema.innerType().shape.durationMinutes,
    meetingPoint: experienceStep4Schema.innerType().shape.meetingPoint,
    meetingPointLat: experienceStep4Schema.innerType().shape.meetingPointLat,
    meetingPointLng: experienceStep4Schema.innerType().shape.meetingPointLng,
    meetingTime: experienceStep4Schema.innerType().shape.meetingTime,
    endPoint: experienceStep4Schema.innerType().shape.endPoint,
    endPointLat: experienceStep4Schema.innerType().shape.endPointLat,
    endPointLng: experienceStep4Schema.innerType().shape.endPointLng,
    isSameEndPoint: experienceStep4Schema.innerType().shape.isSameEndPoint,
    languages: experienceStep4Schema.innerType().shape.languages,
    minParticipants: experienceStep4Schema.innerType().shape.minParticipants,
    maxParticipants: experienceStep4Schema.innerType().shape.maxParticipants,
    minAge: experienceStep4Schema.innerType().shape.minAge,
    ticketType: experienceStep4Schema.innerType().shape.ticketType,
    requiredEquipment: experienceStep4Schema.innerType().shape.requiredEquipment,
    accessibilityInfo: experienceStep4Schema.innerType().shape.accessibilityInfo,
    accessibilityOptions: experienceStep4Schema.innerType().shape.accessibilityOptions,
    basePrice: experienceStep5Fields.shape.basePrice,
    currency: experienceStep5Fields.shape.currency,
    pricingType: experienceStep5Fields.shape.pricingType,
    childDiscountPercent: experienceStep5Fields.shape.childDiscountPercent,
    cancellationPolicy: experienceStep6Schema.innerType().shape.cancellationPolicy,
    cancellationPolicyText: experienceStep6Schema.innerType().shape.cancellationPolicyText,
    coverPhotoUrl: experienceStep7Schema.shape.coverPhotoUrl,
    photoUrls: experienceStep7Schema.shape.photoUrls,
    videoUrl: experienceStep7Schema.shape.videoUrl,
  })
  .refine((v) => v.maxParticipants >= v.minParticipants, {
    message: "Maksimum katılımcı minimumdan küçük olamaz",
    path: ["maxParticipants"],
  })
  .refine(
    (v) =>
      v.cancellationPolicy !== CancellationPolicyType.CUSTOM ||
      (v.cancellationPolicyText && v.cancellationPolicyText.length >= 10),
    {
      message: "Özel iptal politikası için açıklama gerekli",
      path: ["cancellationPolicyText"],
    }
  );

export const experienceStatusToggleSchema = z.object({
  status: z.enum([ExperienceStatus.ACTIVE, ExperienceStatus.PAUSED]),
});

export const experiencePhotoUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
});

export const experienceRegisterPhotoSchema = z.object({
  storagePath: z.string().trim().min(1),
  asCover: z.boolean().optional(),
});

export const experienceAdminReviewSchema = z.object({
  note: z.string().trim().min(5).max(2000).optional(),
});

export const experienceCustomerInfoFieldSchema = z.object({
  label: z.string().trim().min(2).max(120),
  fieldType: z.nativeEnum(CustomerInfoFieldType),
  required: z.boolean().optional().default(false),
  helpText: z.string().trim().max(300).optional().nullable(),
  options: z.array(z.string().trim().min(1)).optional().default([]),
});

export const experienceSeasonalPricingRuleSchema = z
  .object({
    label: z.string().trim().max(120).optional().default(""),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    price: z.coerce.number().positive("Fiyat 0'dan büyük olmalı"),
  })
  .refine((v) => v.endDate >= v.startDate, {
    message: "Bitiş tarihi başlangıçtan önce olamaz",
    path: ["endDate"],
  });

export const EXPERIENCE_STEP_SCHEMAS: Record<ExperienceStep, z.ZodTypeAny> = {
  [ExperienceStep.CATEGORY]: experienceStep1Schema,
  [ExperienceStep.TITLE_DESCRIPTION]: experienceStep2Schema,
  [ExperienceStep.INCLUDED_INFO]: experienceStep3Schema,
  [ExperienceStep.LOGISTICS]: experienceStep4Schema,
  [ExperienceStep.PRICING]: experienceStep5Schema,
  [ExperienceStep.CANCELLATION]: experienceStep6Schema,
  [ExperienceStep.MEDIA]: experienceStep7Schema,
};

export type ExperienceStep1Input = z.infer<typeof experienceStep1Schema>;
export type ExperienceStep2Input = z.infer<typeof experienceStep2Schema>;
export type ExperienceStep3Input = z.infer<typeof experienceStep3Schema>;
export type ExperienceStep4Input = z.infer<typeof experienceStep4Schema>;
export type ExperienceStep5Input = z.infer<typeof experienceStep5Schema>;
export type ExperienceStep6Input = z.infer<typeof experienceStep6Schema>;
export type ExperienceStep7Input = z.infer<typeof experienceStep7Schema>;

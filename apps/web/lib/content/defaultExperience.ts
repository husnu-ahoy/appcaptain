import {
  CancellationPolicyType,
  CustomerInfoFieldType,
  ExperienceCategory,
  ExperienceDifficultyLevel,
  ExperiencePricingType,
  ExperienceProductType,
  ExperienceStatus,
  ExperienceStep,
  EXPERIENCE_STEP_ORDER,
  type ExperienceDTO,
} from '@ahoy/shared'
import type { SampleCommon, SampleText } from './sampleExperiences'

/**
 * İlk örnek deneyim (diğer örnekler sampleExperiences.ts içinde). Kaptan panelindeki deneyim sihirbazının yedi adımındaki tüm
 * alanlar doludur (kategori, başlık/açıklama, dahil/hariç, lojistik, fiyatlandırma,
 * iptal politikası, medya). Yayında gerçek bir deneyim yokken /deneyimler'de
 * "Örnek" etiketiyle gösterilir ve rezervasyona kapalıdır; veritabanında yer almaz.
 *
 * Metinleri messages/samples/{tr,en}.json içindedir.
 *
 * Fotoğraflar (Unsplash Lisansı): Lucas Salmin (gün batımı), Raelle Cameron (yüzme
 * molası), Marc Snailum (koy), Xena Comanelea (gün batımında yelken) ve eski deneyim
 * sayfasındaki koy fotoğrafı; akşam sofrası karesi sitenin kendi hero görselinden.
 */
const ID = 'ornek-gun-batimi-tekne-turu'

const build = (text: SampleText, common: SampleCommon): ExperienceDTO => ({
  id: ID,
  captainId: 'ornek',
  status: ExperienceStatus.ACTIVE,
  progress: { currentStep: ExperienceStep.MEDIA, completedSteps: [...EXPERIENCE_STEP_ORDER], isReadyForSubmit: true },

  /* 1. Kategori */
  category: ExperienceCategory.SUNSET_CRUISE,
  secondaryCategories: [ExperienceCategory.BOAT_TOUR, ExperienceCategory.DIVING_SNORKELING],
  productType: ExperienceProductType.TOUR,

  /* 2. Başlık ve açıklama */
  title: text.title,
  referenceCode: 'ORNEK-001',
  shortDescription: text.shortDescription,
  fullDescription: text.description.join('\n\n'),
  highlights: text.highlights ?? [],
  planSteps: [],
  keywords: [],

  /* 3. Dahil / hariç */
  included: text.included ?? [],
  notIncluded: text.notIncluded ?? [],
  notAllowed: text.notAllowed ?? [],
  toBring: text.toBring ?? [],
  knowBeforeYouGo: text.knowBeforeYouGo ?? [],
  emergencyContactPhone: null,
  difficultyLevel: ExperienceDifficultyLevel.EASY,

  /* 4. Lojistik */
  durationMinutes: 240,
  meetingPoint: text.meetingPoint,
  meetingPointLat: 37.0353,
  meetingPointLng: 27.4231,
  meetingTime: '16:30',
  endPoint: '',
  endPointLat: null,
  endPointLng: null,
  isSameEndPoint: true,
  languages: ['Türkçe', 'İngilizce'],
  minParticipants: 2,
  maxParticipants: 12,
  minAge: 6,
  ticketType: 'mobile',
  requiredEquipment: text.requiredEquipment ?? [],
  accessibilityInfo: text.accessibilityInfo ?? '',
  accessibilityOptions: ['Yaşlı/hareket kısıtlı uyumlu'],
  pickupOffered: true,
  pickupAreas: text.pickupAreas ?? '',
  pickupFee: 250,
  pickupZone: null,

  /* 5. Fiyatlandırma */
  basePrice: 1450,
  currency: 'TRY',
  pricingType: ExperiencePricingType.PER_PERSON,
  childDiscountPercent: 30,
  ageGroups: [],
  currencyLocked: false,
  displayCurrency: null,

  /* 6. İptal politikası */
  cancellationPolicy: CancellationPolicyType.FREE_24H,
  cancellationPolicyText: null,
  cancellationTiers: [
    { daysBefore: 1, refundPercent: 100 },
    { daysBefore: 0, refundPercent: 0 },
  ],

  /* 7. Medya */
  coverPhotoUrl: '/deneyimler/ornek/gunbatimi.webp',
  photoUrls: [
    '/deneyimler/ornek/yuzme-molasi.webp',
    '/deneyimler/ornek/koy.webp',
    '/deneyimler/ornek/aksam-sofrasi.webp',
    '/deneyimler/ornek/yelkenli-koy.webp',
    '/deneyimler/ornek/gunbatimi-yelken.webp',
  ],
  videoUrl: null,

  reviewNote: null,
  createdAt: '2026-11-14T00:00:00.000Z',
  updatedAt: '2026-11-14T00:00:00.000Z',
  customerInfoFields: [
    {
      id: 'ornek-otel',
      label: common.hotel,
      fieldType: CustomerInfoFieldType.TEXT,
      required: false,
      helpText: common.hotelHelp,
      options: [],
      sortOrder: 0,
    },
    {
      id: 'ornek-yuzme',
      label: common.swim,
      fieldType: CustomerInfoFieldType.DROPDOWN,
      required: true,
      helpText: null,
      options: [common.yes, common.no],
      sortOrder: 1,
    },
  ],
  seasonalPricingRules: [{ id: 'ornek-sezon', label: common.highSeason, startDate: '2027-07-01', endDate: '2027-08-31', price: 1750 }],
})

export const defaultExperience = { id: ID, build }

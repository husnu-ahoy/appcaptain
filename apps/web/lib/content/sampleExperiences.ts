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
import type { Locale } from '@/i18n/config'
import en from '@/messages/samples/en.json'
import tr from '@/messages/samples/tr.json'
import { defaultExperience } from './defaultExperience'

/**
 * Örnek deneyimler: yayında gerçek bir deneyim yokken /deneyimler'de "Örnek
 * deneyim" etiketiyle gösterilir, rezervasyona kapalıdır ve veritabanında yer
 * almaz. İlk gerçek deneyim yayına girdiğinde hepsi kendiliğinden kaybolur.
 * Ana başlıklara dağılımı 6 özel tekne, 11 gezi, 7 aktivite. İlk dördü
 * (2026-12-22) ana sayfadaki deneyim kartlarının sayfalarıdır.
 *
 * Metinler messages/samples/{tr,en}.json içindedir (yalnızca sunucuda okunur); diller ve erişilebilirlik
 * seçenekleri kaptan panelindeki yazımıyla burada durur, sayfada panelValue ile çevrilir.
 *
 * Fotoğraflar: /deneyimler/ornek altındakiler Unsplash Lisansı ile (Lucas Salmin,
 * Raelle Cameron, Marc Snailum, Xena Comanelea; balik-tutma: Ben Koorengevel;
 * jet-ski: Sam Badmaeva), bogaz-gun-batimi, bogazda-yoga, evlilik-teklifi ve
 * kano-izmir kullanıcının gönderdiği fotoğraflar, /home altındakiler sitenin kendi ana sayfa görselleri.
 */

type Policy = (typeof CancellationPolicyType)[keyof typeof CancellationPolicyType]

/** Bir örnek deneyimin dil dosyasındaki metinleri. */
export interface SampleText {
  title: string
  shortDescription: string
  description: string[]
  highlights?: string[]
  included?: string[]
  notIncluded?: string[]
  notAllowed?: string[]
  toBring?: string[]
  knowBeforeYouGo?: string[]
  requiredEquipment?: string[]
  accessibilityInfo?: string
  meetingPoint: string
  /** Saat değil de söz olarak yazılan buluşma zamanı ("Gün batımından 1 saat önce"). */
  meetingTime?: string
  pickupAreas?: string
}
export type SampleCommon = typeof tr.common

interface SampleInput {
  id: string
  category: ExperienceDTO['category']
  secondaryCategories?: ExperienceDTO['secondaryCategories']
  productType: ExperienceDTO['productType']
  difficultyLevel?: ExperienceDTO['difficultyLevel']
  durationMinutes: number
  lat: number
  lng: number
  meetingTime?: string
  languages: string[]
  minParticipants?: number
  maxParticipants: number
  minAge?: number | null
  pickup?: { fee: number }
  basePrice: number
  pricingType: ExperienceDTO['pricingType']
  childDiscountPercent?: number | null
  cancellationPolicy: Policy
  coverPhotoUrl: string
  photoUrls: string[]
}
type Build = (text: SampleText, common: SampleCommon) => ExperienceDTO

const TIERS: Record<Policy, ExperienceDTO['cancellationTiers']> = {
  FREE_24H: [
    { daysBefore: 1, refundPercent: 100 },
    { daysBefore: 0, refundPercent: 0 },
  ],
  FREE_48H: [
    { daysBefore: 2, refundPercent: 100 },
    { daysBefore: 0, refundPercent: 0 },
  ],
  NON_REFUNDABLE: [],
  CUSTOM: [],
}

const sample = (n: number, s: SampleInput) => ({
  id: s.id,
  build: (text: SampleText, common: SampleCommon): ExperienceDTO => ({
    id: s.id,
    captainId: 'ornek',
    status: ExperienceStatus.ACTIVE,
    progress: { currentStep: ExperienceStep.MEDIA, completedSteps: [...EXPERIENCE_STEP_ORDER], isReadyForSubmit: true },
    category: s.category,
    secondaryCategories: s.secondaryCategories ?? [],
    productType: s.productType,
    title: text.title,
    referenceCode: `ORNEK-${String(n).padStart(3, '0')}`,
    shortDescription: text.shortDescription,
    fullDescription: text.description.join('\n\n'),
    highlights: text.highlights ?? [],
    planSteps: [],
    keywords: [],
    included: text.included ?? [],
    notIncluded: text.notIncluded ?? [],
    notAllowed: text.notAllowed ?? [],
    toBring: text.toBring ?? [],
    knowBeforeYouGo: text.knowBeforeYouGo ?? [],
    emergencyContactPhone: null,
    difficultyLevel: s.difficultyLevel ?? ExperienceDifficultyLevel.EASY,
    durationMinutes: s.durationMinutes,
    meetingPoint: text.meetingPoint,
    meetingPointLat: s.lat,
    meetingPointLng: s.lng,
    meetingTime: text.meetingTime ?? s.meetingTime ?? '',
    endPoint: '',
    endPointLat: null,
    endPointLng: null,
    isSameEndPoint: true,
    languages: s.languages,
    minParticipants: s.minParticipants ?? 1,
    maxParticipants: s.maxParticipants,
    minAge: s.minAge ?? null,
    ticketType: 'mobile',
    requiredEquipment: text.requiredEquipment ?? [],
    accessibilityInfo: text.accessibilityInfo ?? '',
    accessibilityOptions: [],
    pickupOffered: !!s.pickup,
    pickupAreas: text.pickupAreas ?? '',
    pickupFee: s.pickup?.fee ?? null,
    pickupZone: null,
    basePrice: s.basePrice,
    currency: 'TRY',
    pricingType: s.pricingType,
    childDiscountPercent: s.childDiscountPercent ?? null,
    ageGroups: [],
    currencyLocked: false,
    displayCurrency: null,
    cancellationPolicy: s.cancellationPolicy,
    cancellationPolicyText: null,
    cancellationTiers: TIERS[s.cancellationPolicy],
    coverPhotoUrl: s.coverPhotoUrl,
    photoUrls: s.photoUrls,
    videoUrl: null,
    reviewNote: null,
    createdAt: '2026-11-23T00:00:00.000Z',
    updatedAt: '2026-11-23T00:00:00.000Z',
    customerInfoFields: s.pickup
      ? [
          {
            id: `${s.id}-otel`,
            label: common.hotel,
            fieldType: CustomerInfoFieldType.TEXT,
            required: false,
            helpText: common.hotelHelp,
            options: [],
            sortOrder: 0,
          },
        ]
      : [],
    seasonalPricingRules: [],
  }),
})

const { PER_PERSON, PER_GROUP } = ExperiencePricingType
const { TOUR, ACTIVITY } = ExperienceProductType
const C = ExperienceCategory

const SAMPLES: { id: string; build: Build }[] = [
  sample(21, {
    id: 'ornek-bogaz-gun-batimi',
    category: C.SUNSET_CRUISE,
    productType: TOUR,
    durationMinutes: 120,
    lat: 41.0607,
    lng: 29.0368,
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 20,
    basePrice: 1200,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/bogaz-gun-batimi.webp',
    photoUrls: ['/home/loc-ortakoy-deneyim.webp', '/home/loc-uskudar-deneyim.webp'],
  }),

  sample(22, {
    id: 'ornek-bogaz-yoga',
    category: C.WORKSHOP_CLASS,
    productType: ACTIVITY,
    durationMinutes: 120,
    lat: 41.0411,
    lng: 29.0069,
    meetingTime: '09:00',
    languages: ['Türkçe', 'İngilizce'],
    minParticipants: 6,
    maxParticipants: 30,
    minAge: 14,
    basePrice: 950,
    pricingType: PER_PERSON,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/bogazda-yoga.webp',
    photoUrls: ['/home/loc-ortakoy.webp', '/home/loc-bebek.webp'],
  }),

  sample(23, {
    id: 'ornek-bogaz-evlilik-teklifi',
    category: C.PRIVATE_CHARTER_EXPERIENCE,
    productType: TOUR,
    durationMinutes: 120,
    lat: 41.0768,
    lng: 29.0437,
    languages: ['Türkçe', 'İngilizce'],
    minParticipants: 2,
    maxParticipants: 2,
    minAge: 18,
    basePrice: 14500,
    pricingType: PER_GROUP,
    cancellationPolicy: CancellationPolicyType.FREE_48H,
    coverPhotoUrl: '/deneyimler/ornek/evlilik-teklifi.webp',
    photoUrls: ['/deneyimler/ornek/bogaz-gun-batimi.webp', '/deneyimler/ornek/aksam-sofrasi.webp'],
  }),

  sample(24, {
    id: 'ornek-izmir-kano',
    category: C.WATER_SPORTS,
    productType: ACTIVITY,
    durationMinutes: 90,
    lat: 38.4107,
    lng: 27.0313,
    meetingTime: '09:00, 17:00',
    languages: ['Türkçe', 'İngilizce'],
    minParticipants: 2,
    maxParticipants: 8,
    minAge: 12,
    basePrice: 850,
    pricingType: PER_PERSON,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/kano-izmir.webp',
    photoUrls: ['/home/blog-2.webp'],
  }),

  defaultExperience,

  sample(2, {
    id: 'ornek-bogaz-ozel-yat',
    category: C.PRIVATE_CHARTER_EXPERIENCE,
    secondaryCategories: [C.SUNSET_CRUISE],
    productType: TOUR,
    durationMinutes: 180,
    lat: 41.059,
    lng: 29.033,
    meetingTime: '17:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 10,
    basePrice: 22000,
    pricingType: PER_GROUP,
    cancellationPolicy: CancellationPolicyType.FREE_48H,
    coverPhotoUrl: '/home/trust-yacht-clean.webp',
    photoUrls: ['/home/blog-1.webp', '/home/blog-2.webp', '/deneyimler/ornek/gunbatimi.webp'],
  }),

  sample(3, {
    id: 'ornek-kas-tuplu-dalis',
    category: C.DIVING_SNORKELING,
    productType: ACTIVITY,
    difficultyLevel: ExperienceDifficultyLevel.MEDIUM,
    durationMinutes: 360,
    lat: 36.201,
    lng: 29.638,
    meetingTime: '09:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 8,
    minAge: 12,
    basePrice: 3400,
    pricingType: PER_PERSON,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/home/promo-experience-v2.webp',
    photoUrls: ['/deneyimler/ornek/koy.webp', '/home/discover.webp'],
  }),

  sample(4, {
    id: 'ornek-oludeniz-kelebekler',
    category: C.BOAT_TOUR,
    productType: TOUR,
    durationMinutes: 420,
    lat: 36.549,
    lng: 29.115,
    meetingTime: '10:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 40,
    pickup: { fee: 150 },
    basePrice: 1350,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/home/hero-oludeniz.webp',
    photoUrls: ['/deneyimler/ornek/yuzme-molasi.webp', '/home/newsletter-mobile.webp'],
  }),

  sample(5, {
    id: 'ornek-gocek-ozel-gulet',
    category: C.PRIVATE_CHARTER_EXPERIENCE,
    secondaryCategories: [C.BOAT_TOUR],
    productType: TOUR,
    durationMinutes: 480,
    lat: 36.753,
    lng: 28.94,
    meetingTime: '09:30',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 12,
    basePrice: 26000,
    pricingType: PER_GROUP,
    cancellationPolicy: CancellationPolicyType.FREE_48H,
    coverPhotoUrl: '/home/boat-gulet.webp',
    photoUrls: ['/deneyimler/ornek/yuzme-molasi.webp', '/deneyimler/ornek/aksam-sofrasi.webp', '/home/promo-boat-v2.webp'],
  }),

  sample(6, {
    id: 'ornek-kekova-batik-sehir',
    category: C.BOAT_TOUR,
    secondaryCategories: [C.DIVING_SNORKELING],
    productType: TOUR,
    durationMinutes: 420,
    lat: 36.199,
    lng: 29.848,
    meetingTime: '10:00',
    languages: ['Türkçe', 'İngilizce', 'Almanca'],
    maxParticipants: 30,
    pickup: { fee: 300 },
    basePrice: 1600,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/koy.webp',
    photoUrls: ['/home/newsletter-mobile.webp', '/deneyimler/ornek/yelkenli-koy.webp'],
  }),

  sample(7, {
    id: 'ornek-didim-jet-ski',
    category: C.WATER_SPORTS,
    productType: ACTIVITY,
    durationMinutes: 90,
    lat: 37.35,
    lng: 27.258,
    meetingTime: '10:00, 14:00, 17:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 4,
    minAge: 16,
    basePrice: 2400,
    pricingType: PER_PERSON,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/jet-ski.webp',
    photoUrls: ['/home/blog-2.webp'],
  }),

  sample(8, {
    id: 'ornek-marmaris-cennet-adasi',
    category: C.BOAT_TOUR,
    productType: TOUR,
    durationMinutes: 360,
    lat: 36.85,
    lng: 28.274,
    meetingTime: '10:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 40,
    pickup: { fee: 100 },
    basePrice: 1150,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/home/newsletter-mobile.webp',
    photoUrls: ['/home/auth-boat.webp', '/deneyimler/ornek/yuzme-molasi.webp'],
  }),

  sample(9, {
    id: 'ornek-gumusluk-aksam-yemegi',
    category: C.PRIVATE_CHARTER_EXPERIENCE,
    secondaryCategories: [C.SUNSET_CRUISE],
    productType: TOUR,
    durationMinutes: 240,
    lat: 37.054,
    lng: 27.232,
    meetingTime: '18:30',
    languages: ['Türkçe', 'İngilizce'],
    minParticipants: 2,
    maxParticipants: 4,
    basePrice: 19500,
    pricingType: PER_GROUP,
    cancellationPolicy: CancellationPolicyType.FREE_48H,
    coverPhotoUrl: '/deneyimler/ornek/aksam-sofrasi.webp',
    photoUrls: ['/deneyimler/ornek/gunbatimi.webp', '/home/promo-location-v2.webp'],
  }),

  sample(10, {
    id: 'ornek-alanya-kleopatra',
    category: C.BOAT_TOUR,
    productType: TOUR,
    durationMinutes: 300,
    lat: 36.539,
    lng: 31.999,
    meetingTime: '10:30',
    languages: ['Türkçe', 'İngilizce', 'Rusça'],
    maxParticipants: 45,
    pickup: { fee: 100 },
    basePrice: 1050,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/yuzme-molasi.webp',
    photoUrls: ['/home/auth-boat.webp', '/home/newsletter-mobile.webp'],
  }),

  sample(11, {
    id: 'ornek-akyaka-yelken-dersi',
    category: C.WORKSHOP_CLASS,
    productType: ACTIVITY,
    difficultyLevel: ExperienceDifficultyLevel.MEDIUM,
    durationMinutes: 180,
    lat: 37.053,
    lng: 28.325,
    meetingTime: '13:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 4,
    minAge: 12,
    basePrice: 3200,
    pricingType: PER_PERSON,
    cancellationPolicy: CancellationPolicyType.FREE_48H,
    coverPhotoUrl: '/home/boat-yelkenli.webp',
    photoUrls: ['/home/blog-3.webp', '/deneyimler/ornek/yelkenli-koy.webp'],
  }),

  sample(12, {
    id: 'ornek-kemer-phaselis',
    category: C.BOAT_TOUR,
    productType: TOUR,
    durationMinutes: 360,
    lat: 36.6,
    lng: 30.564,
    meetingTime: '10:00',
    languages: ['Türkçe', 'İngilizce', 'Rusça'],
    maxParticipants: 35,
    pickup: { fee: 150 },
    basePrice: 1250,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/home/auth-boat.webp',
    photoUrls: ['/deneyimler/ornek/koy.webp', '/home/promo-boat-v2.webp'],
  }),

  sample(13, {
    id: 'ornek-kalkan-ozel-katamaran',
    category: C.PRIVATE_CHARTER_EXPERIENCE,
    secondaryCategories: [C.BOAT_TOUR],
    productType: TOUR,
    durationMinutes: 360,
    lat: 36.264,
    lng: 29.413,
    meetingTime: '10:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 10,
    basePrice: 21000,
    pricingType: PER_GROUP,
    cancellationPolicy: CancellationPolicyType.FREE_48H,
    coverPhotoUrl: '/home/boat-katamaran.webp',
    photoUrls: ['/deneyimler/ornek/koy.webp', '/deneyimler/ornek/yelkenli-koy.webp'],
  }),

  sample(14, {
    id: 'ornek-antalya-duden',
    category: C.BOAT_TOUR,
    productType: TOUR,
    durationMinutes: 120,
    lat: 36.884,
    lng: 30.704,
    meetingTime: '11:00, 14:00, 17:00',
    languages: ['Türkçe', 'İngilizce', 'Rusça', 'Almanca'],
    maxParticipants: 50,
    basePrice: 750,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/home/blog-3.webp',
    photoUrls: ['/home/blog-1.webp'],
  }),

  sample(15, {
    id: 'ornek-ayvalik-snorkel',
    category: C.DIVING_SNORKELING,
    secondaryCategories: [C.BOAT_TOUR],
    productType: ACTIVITY,
    durationMinutes: 300,
    lat: 39.326,
    lng: 26.65,
    meetingTime: '10:30',
    languages: ['Türkçe'],
    maxParticipants: 20,
    minAge: 8,
    basePrice: 1300,
    pricingType: PER_PERSON,
    childDiscountPercent: 30,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/home/promo-boat-v2.webp',
    photoUrls: ['/home/promo-experience-v2.webp', '/deneyimler/ornek/koy.webp'],
  }),

  sample(16, {
    id: 'ornek-datca-gun-batimi',
    category: C.SUNSET_CRUISE,
    productType: TOUR,
    durationMinutes: 180,
    lat: 36.727,
    lng: 27.687,
    meetingTime: '17:30',
    languages: ['Türkçe', 'İngilizce'],
    minParticipants: 2,
    maxParticipants: 12,
    minAge: 6,
    basePrice: 1900,
    pricingType: PER_PERSON,
    childDiscountPercent: 30,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/yelkenli-koy.webp',
    photoUrls: ['/deneyimler/ornek/gunbatimi-yelken.webp', '/home/promo-boat-v2.webp'],
  }),

  sample(17, {
    id: 'ornek-cesme-ozel-motoryat',
    category: C.PRIVATE_CHARTER_EXPERIENCE,
    productType: TOUR,
    durationMinutes: 300,
    lat: 38.323,
    lng: 26.303,
    meetingTime: '11:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 8,
    basePrice: 17500,
    pricingType: PER_GROUP,
    cancellationPolicy: CancellationPolicyType.FREE_48H,
    coverPhotoUrl: '/home/boat-motoryat.webp',
    photoUrls: ['/home/trust-yacht-clean.webp', '/home/blog-2.webp'],
  }),

  sample(18, {
    id: 'ornek-foca-olta',
    category: C.FISHING,
    productType: TOUR,
    durationMinutes: 240,
    lat: 38.671,
    lng: 26.756,
    meetingTime: '06:30',
    languages: ['Türkçe'],
    minParticipants: 2,
    maxParticipants: 8,
    minAge: 8,
    basePrice: 1700,
    pricingType: PER_PERSON,
    childDiscountPercent: 30,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/balik-tutma.webp',
    photoUrls: ['/home/promo-boat-v2.webp'],
  }),

  sample(19, {
    id: 'ornek-kusadasi-hiz-teknesi',
    category: C.WATER_SPORTS,
    productType: ACTIVITY,
    durationMinutes: 60,
    lat: 37.871,
    lng: 27.258,
    meetingTime: '11:00, 15:00, 18:00',
    languages: ['Türkçe', 'İngilizce'],
    maxParticipants: 8,
    minAge: 10,
    basePrice: 1500,
    pricingType: PER_PERSON,
    cancellationPolicy: CancellationPolicyType.NON_REFUNDABLE,
    coverPhotoUrl: '/home/blog-2.webp',
    photoUrls: ['/home/trust-yacht-clean.webp'],
  }),

  sample(20, {
    id: 'ornek-bozcaada-gun-batimi',
    category: C.SUNSET_CRUISE,
    productType: TOUR,
    durationMinutes: 150,
    lat: 39.835,
    lng: 26.071,
    meetingTime: '18:30',
    languages: ['Türkçe'],
    minParticipants: 2,
    maxParticipants: 20,
    basePrice: 1300,
    pricingType: PER_PERSON,
    childDiscountPercent: 50,
    cancellationPolicy: CancellationPolicyType.FREE_24H,
    coverPhotoUrl: '/deneyimler/ornek/gunbatimi-yelken.webp',
    photoUrls: ['/home/promo-location-v2.webp', '/deneyimler/ornek/gunbatimi.webp'],
  }),
]

const build = (texts: { common: SampleCommon; items: Record<string, SampleText> }) =>
  SAMPLES.map(s => {
    const text = texts.items[s.id]
    if (!text) throw new Error(`messages/samples: ${s.id} yok`)
    return s.build(text, texts.common)
  })

const BY_LOCALE: Record<Locale, ExperienceDTO[]> = { tr: build(tr), en: build(en) }

export const sampleExperiences = (locale: Locale): ExperienceDTO[] => BY_LOCALE[locale]

export const sampleExperienceById = (id: string, locale: Locale): ExperienceDTO | null => BY_LOCALE[locale].find(e => e.id === id) ?? null

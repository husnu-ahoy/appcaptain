import { CancellationPolicyType, CustomerInfoFieldType, ExperienceCategory } from "@ahoy/shared";

/**
 * Deneyim sihirbazındaki hazır seçenekler. Hepsi yalnız öneridir: kaptan dokunursa eklenir,
 * kendi maddesini de yazabilir. Dil ve erişilebilirlik değerlerini web sitesi adıyla çevirir
 * (apps/web/messages: experience.values); o listelerin yazımı değişirse orası da değişmeli.
 */

export const INCLUDED_OPTIONS = [
  "Kaptan",
  "Yakıt",
  "Sigorta",
  "Ekipman",
  "Su",
  "Atıştırmalık",
  "Çay ve kahve",
  "Öğle yemeği",
  "Can yeleği",
  "Şnorkel takımı",
  "Havlu",
  "Fotoğraf çekimi",
];

export const EXCLUDED_OPTIONS = [
  "Ulaşım",
  "Öğle yemeği",
  "Alkollü içecekler",
  "Fotoğraf çekimi",
  "Müze ve giriş ücretleri",
  "Kişisel harcamalar",
  "Bahşiş",
];

export const TO_BRING_OPTIONS = [
  "Yüzme kıyafeti",
  "Havlu",
  "Güneş kremi",
  "Şapka",
  "Güneş gözlüğü",
  "Yedek kıyafet",
  "İnce mont",
  "Kaymayan ayakkabı",
  "Fotoğraf makinesi",
  "Kimlik",
];

export const NOT_ALLOWED_OPTIONS = [
  "Evcil hayvan",
  "Alkol",
  "Sigara (iç mekanda)",
  "Cam şişe",
  "Topuklu ayakkabı",
  "Büyük bavul",
  "Dışarıdan yiyecek",
  "Yüksek sesli müzik",
];

export const KNOW_OPTIONS = [
  "Hava koşullarına göre rota değişebilir.",
  "Buluşma noktasına 15 dakika önce gel.",
  "Deniz tutuyorsa yanına ilacını al.",
  "Çocuklar yetişkin eşliğinde katılır.",
  "Hamileysen önce doktoruna danış.",
  "Rüzgârlı havada serin olabilir.",
];

export const EQUIPMENT_OPTIONS = [
  "Yüzme bilmek",
  "Dalış sertifikası",
  "Kaymayan ayakkabı",
  "Şnorkel takımı",
  "Su geçirmez çanta",
  "Önceden deneyim",
];

export const LANGUAGE_OPTIONS = [
  "Türkçe",
  "İngilizce",
  "Almanca",
  "Rusça",
  "Fransızca",
  "İspanyolca",
  "İtalyanca",
  "Arapça",
  "Felemenkçe",
];

export const ACCESSIBILITY_OPTIONS = [
  "Tekerlekli sandalye erişimi",
  "İşitme engelli uyumlu",
  "Görme engelli uyumlu",
  "Bebek arabası uygun",
  "Yaşlı/hareket kısıtlı uyumlu",
];

const COMMON_HIGHLIGHTS = [
  "Küçük grup, sakin tempo",
  "Bölgeyi iyi bilen yerel kaptan",
  "İlk kez deneyenlere uygun",
  "Bol bol fotoğraf molası",
];

const HIGHLIGHTS: Partial<Record<ExperienceCategory, string[]>> = {
  [ExperienceCategory.BOAT_TOUR]: [
    "Sakin koylarda yüzme molaları",
    "Teknede ikram",
    "Kıyıyı denizden görme fırsatı",
  ],
  [ExperienceCategory.WATER_SPORTS]: [
    "Başlamadan önce kısa eğitim",
    "Tüm ekipman hazır",
    "Eğitmen eşliğinde",
  ],
  [ExperienceCategory.FISHING]: [
    "Olta ve yem hazır",
    "Tuttuğun balığı pişirme imkânı",
    "İlk kez tutanlara anlatım",
  ],
  [ExperienceCategory.DIVING_SNORKELING]: [
    "Eğitmen eşliğinde dalış",
    "Tüm ekipman hazır",
    "Berrak sularda dalış noktaları",
  ],
  [ExperienceCategory.SUNSET_CRUISE]: [
    "Gün batımını denizden izleme",
    "Teknede ikram",
    "Fotoğraf için en güzel ışık",
  ],
  [ExperienceCategory.PRIVATE_CHARTER_EXPERIENCE]: [
    "Tekne yalnız sana ve misafirlerine ait",
    "Rotayı birlikte belirleriz",
    "Kutlamalar için uygun",
  ],
  [ExperienceCategory.WORKSHOP_CLASS]: [
    "Uygulamalı anlatım",
    "Tüm malzemeler hazır",
    "Eğitmen eşliğinde",
  ],
};

export const highlightIdeas = (category: ExperienceCategory | null | undefined): string[] => [
  ...((category && HIGHLIGHTS[category]) ?? []),
  ...COMMON_HIGHLIGHTS,
];

const KEYWORDS: Partial<Record<ExperienceCategory, string[]>> = {
  [ExperienceCategory.BOAT_TOUR]: ["tekne turu", "yüzme molası", "koy turu"],
  [ExperienceCategory.WATER_SPORTS]: ["su sporları", "kano", "sörf"],
  [ExperienceCategory.FISHING]: ["balık turu", "olta balıkçılığı"],
  [ExperienceCategory.DIVING_SNORKELING]: ["dalış", "şnorkel"],
  [ExperienceCategory.SUNSET_CRUISE]: ["gün batımı", "akşam turu"],
  [ExperienceCategory.PRIVATE_CHARTER_EXPERIENCE]: ["özel tekne", "kutlama", "evlilik teklifi"],
  [ExperienceCategory.WORKSHOP_CLASS]: ["atölye", "yelken eğitimi"],
};

export const keywordIdeas = (category: ExperienceCategory | null | undefined): string[] => [
  ...((category && KEYWORDS[category]) ?? []),
  "aile",
  "çiftler",
  "arkadaş grubu",
  "yaz",
];

/** Rezervasyonda sorulacak hazır sorular; tek dokunuşla eklenir. */
export const GUEST_QUESTIONS: { label: string; fieldType: CustomerInfoFieldType; options?: string[] }[] = [
  { label: "Doğum tarihi", fieldType: CustomerInfoFieldType.DATE },
  { label: "Uyruk", fieldType: CustomerInfoFieldType.TEXT },
  { label: "Pasaport no", fieldType: CustomerInfoFieldType.TEXT },
  { label: "Beslenme tercihi", fieldType: CustomerInfoFieldType.TEXT },
  { label: "Yüzme biliyor musun?", fieldType: CustomerInfoFieldType.DROPDOWN, options: ["Evet", "Biraz", "Hayır"] },
  { label: "Kaldığın otel", fieldType: CustomerInfoFieldType.TEXT },
];

export const SEASON_NAMES = ["Yüksek sezon", "Düşük sezon", "Bayram", "Yılbaşı", "Özel gün"];

export const CANCELLATION_TEXT: Record<CancellationPolicyType, string> = {
  [CancellationPolicyType.FREE_24H]: "Başlangıçtan 24 saat öncesine kadar tam iade.",
  [CancellationPolicyType.FREE_48H]: "Başlangıçtan 48 saat öncesine kadar tam iade.",
  [CancellationPolicyType.NON_REFUNDABLE]: "Misafir iptal ederse ücret iade edilmez.",
  [CancellationPolicyType.CUSTOM]: "Koşulları kendin belirlersin.",
};

export const CANCELLATION_SENTENCES = [
  "Hava koşulları nedeniyle iptal olursa ücretin tamamı iade edilir.",
  "Tarih değişikliği ücretsizdir.",
  "Geç gelen ya da gelmeyen misafire iade yapılmaz.",
];

/** Kademe tablosu için hazır başlangıçlar; kaptan sonra satırları değiştirebilir. */
export const TIER_PRESETS: { label: string; tiers: { daysBefore: number; refundPercent: number }[] }[] = [
  { label: "Esnek", tiers: [{ daysBefore: 1, refundPercent: 100 }] },
  {
    label: "Orta",
    tiers: [
      { daysBefore: 7, refundPercent: 100 },
      { daysBefore: 3, refundPercent: 50 },
    ],
  },
  {
    label: "Sıkı",
    tiers: [
      { daysBefore: 30, refundPercent: 100 },
      { daysBefore: 14, refundPercent: 50 },
    ],
  },
];

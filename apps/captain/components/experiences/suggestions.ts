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

/** "Neler yapacaksın?" için hazır adımlar: misafirin sırayla yaptığı şeyler, özellik övgüsü değil. */
const PLAN_IDEAS: Partial<Record<ExperienceCategory, string[]>> = {
  [ExperienceCategory.BOAT_TOUR]: ["Koyda yüzme molası", "Teknede ikram", "Kıyı boyunca gezinti"],
  [ExperienceCategory.WATER_SPORTS]: ["Kısa eğitim ve ısınma", "Ekipmanı hazırlama", "Eğitmenle suya çıkış"],
  [ExperienceCategory.FISHING]: ["Olta ve yem hazırlığı", "Balık tutma", "Tuttuklarını birlikte pişirme"],
  [ExperienceCategory.DIVING_SNORKELING]: ["Ekipman ve güvenlik anlatımı", "Eğitmenle dalış", "Teknede dinlenme"],
  [ExperienceCategory.SUNSET_CRUISE]: ["Kıyı boyunca gezinti", "Teknede ikram", "Gün batımını denizden izleme"],
  [ExperienceCategory.PRIVATE_CHARTER_EXPERIENCE]: ["Rotayı birlikte belirleme", "Koyda yüzme molası", "Kutlama ve ikram"],
  [ExperienceCategory.WORKSHOP_CLASS]: ["Kısa anlatım", "Uygulama", "Soru ve cevap"],
};

export const planIdeas = (category: ExperienceCategory | null | undefined): string[] => [
  "Buluşma ve tanışma",
  ...((category && PLAN_IDEAS[category]) ?? []),
  "Fotoğraf molası",
  "Dönüş yolculuğu",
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

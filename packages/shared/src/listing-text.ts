/**
 * İlan başlığı ve açıklaması: panelde elle yazılır ya da "Başlık ve açıklama" adımında
 * yapay zekâya yazdırılır (POST /boats/:id/listing-text).
 */
export const LISTING_TEXT_LIMITS = {
  /** Sunucudaki başlık/açıklama şemasıyla aynı (buildDescriptionRulesSchema). */
  titleMin: 3,
  titleMax: 120,
  descriptionMax: 5000,
  /** Yapay zekânın yazdığı başlık bu kadarla sınırlı tutulur (arama sonuçlarında kesilmesin). */
  aiTitleMax: 70,
} as const;

export interface ListingTextDTO {
  title: string;
  description: string;
}

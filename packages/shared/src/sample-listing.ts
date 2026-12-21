/**
 * Örnek ilanlar: pazar yeri boşken sitenin nasıl görüneceğini göstermek için Ahoy Boat'ın
 * eklediği, gerçek bir kaptana ait olmayan tekneler. Teknenin `structuredRules` JSON'unda
 * `sample_listing: true` ile işaretlenir (veritabanı değişikliği yok).
 *
 * Kurallar: sitede "Örnek ilan" etiketiyle görünür; rezervasyon ve mesaj kabul etmez;
 * konum sayılarına, site haritasına, llms.txt'ye ve sohbet asistanının önerilerine girmez;
 * arama motorlarına kapalıdır (noindex).
 */
export const SAMPLE_LISTING_KEY = "sample_listing";

export const SAMPLE_LISTING_NOTICE =
  "Bu bir örnek ilandır. Sitenin nasıl çalıştığını göstermek için eklendi; rezervasyon ve mesaj kabul etmez.";

export function isSampleListing(rules: unknown): boolean {
  return !!rules && typeof rules === "object" && (rules as Record<string, unknown>)[SAMPLE_LISTING_KEY] === true;
}

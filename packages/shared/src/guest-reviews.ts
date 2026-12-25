import type { RentalType } from "./enums";

/** What visitors see of the ratings guests left after their tours. */

/** "Misafirlerin favorisi": enough ratings, and nearly all of them the best. */
export const GUEST_FAVORITE = { minReviews: 5, minRating: 4.8 } as const;

export interface RatingSummary {
  /** One decimal; null without ratings. */
  rating: number | null;
  reviewCount: number;
  guestFavorite: boolean;
}

export function summarizeRatings(ratings: readonly number[]): RatingSummary {
  const count = ratings.length;
  if (count === 0) return { rating: null, reviewCount: 0, guestFavorite: false };
  const mean = ratings.reduce((a, b) => a + b, 0) / count;
  return {
    rating: Math.round(mean * 10) / 10,
    reviewCount: count,
    // The real mean, not the rounded one: 4.75 is not 4.8.
    guestFavorite: count >= GUEST_FAVORITE.minReviews && mean >= GUEST_FAVORITE.minRating,
  };
}

/** What a guest may rate next to the overall stars, in the order the page shows them. */
export const REVIEW_ASPECTS = ["cleanliness", "accuracy", "boarding", "communication", "location", "value"] as const;
export type ReviewAspect = (typeof REVIEW_ASPECTS)[number];
export type ReviewScores = Partial<Record<ReviewAspect, number>>;

export interface RatingBreakdown {
  /** How many gave 5, 4, 3, 2 and 1 stars. */
  stars: number[];
  /** Averages of the aspects somebody rated; the others are left out. */
  aspects: { key: ReviewAspect; rating: number }[];
}

/** `scores` comes from a JSON column: anything but 1–5 under a known name is ignored. */
export function ratingBreakdown(rows: readonly { rating: number; scores?: unknown }[]): RatingBreakdown {
  const stars = [5, 4, 3, 2, 1].map((n) => rows.filter((r) => r.rating === n).length);
  const aspects = REVIEW_ASPECTS.flatMap((key) => {
    const given = rows
      .map((r) => (r.scores as Record<string, unknown> | null | undefined)?.[key])
      .filter((v): v is number => typeof v === "number" && v >= 1 && v <= 5);
    if (given.length === 0) return [];
    return [{ key, rating: Math.round((given.reduce((a, b) => a + b, 0) / given.length) * 10) / 10 }];
  });
  return { stars, aspects };
}

/** Word beginnings (Turkish endings follow them) that tell what a review talks about. */
const TOPIC_WORDS = {
  captain: "kaptan|mürettebat|captain|skipper|crew",
  route: "rota|güzergah|güzergâh|route|itinerary",
  cleanliness: "temiz|tertemiz|clean|spotless",
  comfort: "rahat(?!sız)|konfor|comfort|comfy",
  view: "manzara|gün ?batımı|view|sunset",
  food: "yemek|ikram|kahvaltı|lezzet|menü|food|lunch|breakfast|dinner",
  swimming: "yüzme|yüzdü|yüzer|swim|swam",
  music: "müzik|music",
  family: "aile|çocuk|family|families|kids|child",
  celebration: "doğum ?gün|kutla|evlilik teklif|evlenme teklif|birthday|celebrat|proposal",
} as const;
export type ReviewTopic = keyof typeof TOPIC_WORDS;
const TOPICS = (Object.keys(TOPIC_WORDS) as ReviewTopic[]).map((key) => ({ key, words: new RegExp(`(?:^|[^\\p{L}])(?:${TOPIC_WORDS[key]})`, "u") }));

export function reviewTopics(comment: string | null): ReviewTopic[] {
  if (!comment) return [];
  // Both ways: "İkram" needs Turkish lowercase, "Itinerary" the plain one.
  const text = `${comment.toLocaleLowerCase("tr")} ${comment.toLowerCase()}`;
  return TOPICS.filter((topic) => topic.words.test(text)).map((topic) => topic.key);
}

export interface PublicReviewDTO {
  id: string;
  /** First name only. */
  name: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  rentalType: `${RentalType}`;
  guestCount: number;
}

/** "ayşe nur YILMAZ" → "Ayşe": the surname is never shown. */
export function reviewerName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  if (!first || /[@\d]/.test(first)) return "Misafir";
  return first.charAt(0).toLocaleUpperCase("tr") + first.slice(1).toLocaleLowerCase("tr");
}

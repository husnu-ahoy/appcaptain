import type { CaptainReplies } from "./captain-story";

/**
 * The "Önerilen" order of the boats and the boats like this one. Both are plain sums of
 * points, so anybody can be told why a boat stands where it does. Nothing here knows who
 * is looking: the order is the same for everyone.
 */

/** The most points each part can bring; 100 together. */
export const RANK_POINTS = { quality: 35, reviews: 25, captain: 20, price: 15, fresh: 5 } as const;
export type RankPart = keyof typeof RANK_POINTS;
/** On top of the 100: how close the boat is to the middle of the searched place. */
export const PLACE_POINTS = 15;

/** New listings get their points for this long, fewer every day. */
export const FRESH_DAYS = 30;
/** Fewer comparable boats than this say nothing about a price. */
const MIN_COMPARABLE = 3;

export interface ListingPrice {
  listingModelKey: string;
  price: number;
}

export interface RankFacts {
  id: string;
  captainId: string;
  isSample: boolean;
  photos: number;
  descriptionLength: number;
  amenities: number;
  /** Share of the basic facts (capacity, length, year …) that are filled in, 0–1. */
  factsFilled: number;
  ratings: readonly number[];
  /** null while too few guests have written to the captain. */
  replies: CaptainReplies | null;
  /** The captain's decided requests: taken, and refused, called off or left unanswered. */
  accepted: number;
  declined: number;
  typeKey: string | null;
  capacity: number | null;
  province: string | null;
  prices: readonly ListingPrice[];
  listedAt: Date;
}

export type RankScore = Record<RankPart, number> & { total: number };

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const median = (sorted: readonly number[]) => {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

function quality(b: RankFacts): number {
  return 0.45 * clamp(b.photos / 12) + 0.2 * clamp(b.descriptionLength / 500) + 0.2 * clamp(b.factsFilled) + 0.15 * clamp(b.amenities / 12);
}

/**
 * A few ratings are pulled towards an ordinary score, so one happy (or unhappy) guest does
 * not decide the place; a boat without reviews stands in the middle.
 */
function reviews(ratings: readonly number[]): number {
  const [usual, weight] = [4.2, 5];
  const mean = (usual * weight + ratings.reduce((a, r) => a + r, 0)) / (weight + ratings.length);
  return clamp((mean - 3) / 2);
}

const SPEED = { hour: 1, hours: 0.8, day: 0.5, days: 0.1 } as const;

function captain(b: RankFacts): number {
  const answers = b.replies ? b.replies.rate / 100 : 0.7;
  const speed = b.replies?.speed ? SPEED[b.replies.speed] : 0.6;
  const accepts = (b.accepted + 0.8 * 5) / (b.accepted + b.declined + 5);
  return 0.4 * answers + 0.2 * speed + 0.4 * accepts;
}

const similarSize = (a: number | null, b: number | null) => a != null && b != null && a > 0 && b > 0 && Math.max(a, b) / Math.min(a, b) <= 1.6;

/** The price next to boats of the same type and size, rented the same way in the same province. */
function price(b: RankFacts, all: readonly RankFacts[]): number {
  const values = b.prices.flatMap((own) => {
    if (!(own.price > 0)) return [];
    const others = all
      .filter((o) => o.id !== b.id && !o.isSample && o.typeKey === b.typeKey && o.province === b.province && similarSize(o.capacity, b.capacity))
      .flatMap((o) => o.prices.filter((p) => p.listingModelKey === own.listingModelKey && p.price > 0).map((p) => p.price))
      .sort((x, y) => x - y);
    if (others.length < MIN_COMPARABLE) return [];
    // Half the usual price brings no more than 30 % below it: an unreal price is no advantage.
    return [clamp(0.5 + (1 - own.price / median(others)) / 0.6)];
  });
  return values.length > 0 ? values.reduce((x, y) => x + y, 0) / values.length : 0.5;
}

function fresh(b: RankFacts, now: Date): number {
  return clamp(1 - (now.getTime() - b.listedAt.getTime()) / (FRESH_DAYS * 86_400_000));
}

export function rankScore(b: RankFacts, all: readonly RankFacts[], now: Date): RankScore {
  const shares: Record<RankPart, number> = {
    quality: quality(b),
    reviews: reviews(b.ratings),
    captain: captain(b),
    price: price(b, all),
    fresh: fresh(b, now),
  };
  const points = (part: RankPart) => Math.round(shares[part] * RANK_POINTS[part] * 10) / 10;
  const parts = { quality: points("quality"), reviews: points("reviews"), captain: points("captain"), price: points("price"), fresh: points("fresh") };
  return { ...parts, total: Math.round(Object.values(parts).reduce((x, y) => x + y, 0) * 10) / 10 };
}

/**
 * Keeps the order, but does not put two boats of one captain next to each other while
 * another captain's boat is still to come.
 */
export function spreadCaptains<T>(list: readonly T[], captainOf: (item: T) => string | number | null | undefined): T[] {
  const rest = [...list];
  const out: T[] = [];
  let last: string | number | null | undefined;
  while (rest.length > 0) {
    const i = last == null ? 0 : rest.findIndex((item) => captainOf(item) !== last);
    const [next] = rest.splice(Math.max(0, i), 1);
    out.push(next!);
    last = captainOf(next!);
  }
  return out;
}

/* ---- boats like this one ---- */

export interface SimilarFacts {
  id: string;
  isSample?: boolean;
  boatType: { key: string } | null;
  capacity: number | null;
  pricing: readonly ListingPrice[];
  location?: { lat: number; lng: number } | null;
  province?: string | null;
  city: string | null;
}

/** Further than this, in another province, is another holiday. */
const AROUND_KM = 60;

function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** 1 for equal amounts, 0 when one is `times` as much as the other. */
const closeness = (a: number, b: number, times: number) => clamp(1 - Math.abs(Math.log(a / b)) / Math.log(times));

/** 0–100: boat type 30, distance 30, group size 20, price 20. */
export function similarity(a: SimilarFacts, b: SimilarFacts): number {
  const type = a.boatType && a.boatType.key === b.boatType?.key ? 1 : 0;
  const size = a.capacity && b.capacity ? closeness(a.capacity, b.capacity, 2.5) : 0;
  const prices = a.pricing.flatMap((p) => {
    const other = b.pricing.find((o) => o.listingModelKey === p.listingModelKey);
    return other && p.price > 0 && other.price > 0 ? [closeness(p.price, other.price, 3)] : [];
  });
  const cost = prices.length > 0 ? Math.max(...prices) : 0;
  const place = a.location && b.location ? Math.exp(-kmBetween(a.location, b.location) / 15) : a.city && a.city === b.city ? 0.5 : 0;
  return 30 * type + 30 * place + 20 * size + 20 * cost;
}

/** The most alike boats around, real listings before samples; from further away only when there is none around. */
export function similarBoats<T extends SimilarFacts>(boat: SimilarFacts, pool: readonly T[], count: number): T[] {
  const around = (b: T) =>
    (boat.location && b.location && kmBetween(boat.location, b.location) <= AROUND_KM) ||
    (boat.province ? boat.province === b.province : !!boat.city && boat.city === b.city);
  const others = pool.filter((b) => b.id !== boat.id);
  const near = others.filter(around);
  return (near.length > 0 ? near : others)
    .map((b) => ({ b, score: similarity(boat, b) }))
    .sort((x, y) => Number(!!x.b.isSample) - Number(!!y.b.isSample) || y.score - x.score)
    .slice(0, count)
    .map((x) => x.b);
}

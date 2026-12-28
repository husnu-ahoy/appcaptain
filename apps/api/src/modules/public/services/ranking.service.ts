import { bookingRepository, rankingRepository, type RankingRow } from "@ahoy/database";
import { PLACE_POINTS, provinceOf, rankScore, spreadCaptains, summarizeReplies, type RankFacts, type RankScore, type ReplyRow } from "@ahoy/shared";

/**
 * The "Önerilen" order of the boats (points: listing-rank.ts in @ahoy/shared). It is worked
 * out for all published boats at once and kept for a few minutes, so a list never waits for
 * it twice. When it cannot be worked out, the last known order stays, or the newest first.
 */

const DAY_MS = 86_400_000;
const KEEP_MS = 5 * 60_000;
/** How far back a captain's answers and decisions count. */
const WINDOW_DAYS = 180;

interface Ranking {
  scores: Map<string, RankScore>;
  at: number;
}
let kept: Ranking | null = null;
let running: Promise<Ranking | null> | null = null;

const number = (value: string | null) => {
  const n = Number(value);
  return value !== null && Number.isFinite(n) && n > 0 ? n : null;
};

const groupBy = <T extends { captainId: string }>(rows: readonly T[]) => {
  const groups = new Map<string, T[]>();
  for (const r of rows) groups.set(r.captainId, [...(groups.get(r.captainId) ?? []), r]);
  return groups;
};

async function compute(now: Date): Promise<Ranking> {
  const [{ boats, decisions, replies }, ratingRows] = await Promise.all([
    rankingRepository.facts(new Date(now.getTime() - WINDOW_DAYS * DAY_MS)),
    bookingRepository.listPublicReviews(undefined, now),
  ]);
  const ratings = new Map<string, number[]>();
  for (const r of ratingRows) ratings.set(r.boatId, [...(ratings.get(r.boatId) ?? []), r.rating]);
  const conversations = groupBy(replies as Array<ReplyRow & { captainId: string }>);
  const decided = new Map(decisions.map((d) => [d.captainId, d]));
  const facts = boats.map(
    (b: RankingRow): RankFacts => ({
      id: b.id,
      captainId: b.captainId,
      isSample: b.isSample,
      photos: b.photos,
      descriptionLength: b.descriptionLength,
      amenities: b.amenities,
      factsFilled: b.factsFilled,
      ratings: ratings.get(b.id) ?? [],
      replies: summarizeReplies(conversations.get(b.captainId) ?? [], now),
      accepted: decided.get(b.captainId)?.accepted ?? 0,
      declined: decided.get(b.captainId)?.declined ?? 0,
      typeKey: b.typeKey,
      capacity: number(b.capacity),
      province: provinceOf(b),
      prices: b.prices,
      listedAt: b.listedAt,
    })
  );
  return { scores: new Map(facts.map((f) => [f.id, rankScore(f, facts, now)])), at: now.getTime() };
}

async function ranking(now: Date): Promise<Ranking | null> {
  if (kept && now.getTime() - kept.at < KEEP_MS) return kept;
  running ??= compute(now)
    .then((fresh) => (kept = fresh))
    .catch((err) => {
      console.error("boat ranking:", err);
      return kept;
    })
    .finally(() => {
      running = null;
    });
  return running;
}

/** For tests: the next list works the order out again. */
export const forgetRanking = () => {
  kept = null;
};

export interface Rankable {
  id: string;
  ownerId: string;
  createdAt: Date;
  isSample: boolean;
  /** 0–1: how close to the middle of the searched place; 0 when no place was searched. */
  closeness?: number;
}

/** A listing published a moment ago has no points yet: it starts in the middle. */
const UNKNOWN = 50;

/** Best first, samples after every real boat, one captain's boats apart. */
export async function recommendedOrder<T extends Rankable>(boats: readonly T[], now = new Date()): Promise<T[]> {
  if (boats.length < 2) return [...boats];
  const scores = (await ranking(now))?.scores;
  const points = new Map(boats.map((b) => [b.id, (scores ? (scores.get(b.id)?.total ?? UNKNOWN) : 0) + (b.closeness ?? 0) * PLACE_POINTS]));
  const sorted = [...boats].sort(
    (a, b) =>
      Number(a.isSample) - Number(b.isSample) ||
      points.get(b.id)! - points.get(a.id)! ||
      b.createdAt.getTime() - a.createdAt.getTime() ||
      (a.id < b.id ? -1 : 1)
  );
  const real = sorted.filter((b) => !b.isSample);
  return [...spreadCaptains(real, (b) => b.ownerId), ...sorted.slice(real.length)];
}

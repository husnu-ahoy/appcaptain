import { Prisma } from "../../generated/client/index.js";
import { prisma } from "../client.js";

/** Facts every listing is expected to fill in; their share counts towards its place in the list. */
const FACT_KEYS = [
  "capacity",
  "length_ft_m",
  "year_of_manufacture",
  "manufacturer_brand",
  "model",
  "total_engine_power_hp",
  "number_of_crew_members",
] as const;

export interface RankingRow {
  id: string;
  captainId: string;
  isSample: boolean;
  typeKey: string | null;
  listedAt: Date;
  descriptionLength: number;
  photos: number;
  amenities: number;
  /** 0–1. */
  factsFilled: number;
  capacity: string | null;
  city: string | null;
  region: string | null;
  address: string | null;
  prices: Array<{ listingModelKey: string; price: number }>;
}

/** What the "Önerilen" order needs to know about every published boat, in one query. */
export function buildRankingQuery(): Prisma.Sql {
  return Prisma.sql`
    select b.id, b."ownerId"::text as "captainId",
           coalesce(b."structuredRules"->>'sample_listing', '') = 'true' as "isSample",
           b."boatTypeKey" as "typeKey", b."createdAt" as "listedAt",
           length(trim(coalesce(b.description, '')))::int as "descriptionLength",
           (select count(*)::int from public.boat_photos p where p."boatId" = b.id and p."publicUrl" is not null) as photos,
           (select count(*)::int from public.boat_amenities a where a."boatId" = b.id and a."isIncluded") as amenities,
           coalesce(f.filled, 0)::float8 / ${FACT_KEYS.length}::float8 as "factsFilled",
           f.capacity, f.city, f.region, f.address,
           coalesce((select json_agg(json_build_object('listingModelKey', p."listingModelKey", 'price', p.price::float8))
                       from public.boat_pricing p where p."boatId" = b.id and p.price > 0), '[]'::json) as prices
      from public.boats b
      left join lateral (
        select count(*) filter (where v."featureKey" in (${Prisma.join([...FACT_KEYS])}))::int as filled,
               max(v.value) filter (where v."featureKey" = 'capacity') as capacity,
               max(v.value) filter (where v."featureKey" = 'city') as city,
               max(v.value) filter (where v."featureKey" = 'region') as region,
               max(v.value) filter (where v."featureKey" = 'address') as address
          from public.boat_feature_values v
         where v."boatId" = b.id and trim(coalesce(v.value, '')) <> ''
      ) f on true
     where b.status = 'ACTIVE'`;
}

export interface CaptainDecisionRow {
  captainId: string;
  accepted: number;
  declined: number;
}

/** Requests each captain took, and those refused or left unanswered. */
export function buildCaptainDecisionsQuery(since: Date): Prisma.Sql {
  return Prisma.sql`
    select k."captainId"::text as "captainId",
           count(*) filter (where k.status in ('OFFERED', 'APPROVED', 'COMPLETED'))::int as accepted,
           count(*) filter (where k.status in ('REJECTED', 'EXPIRED', 'CANCELLED') and k."closedBy" = 'CAPTAIN')::int as declined
      from public.bookings k
     where k."createdAt" >= ${since}
     group by k."captainId"`;
}

export interface CaptainReplyRow {
  captainId: string;
  guestAt: Date | null;
  captainAt: Date | null;
  bookingStatus: string | null;
}

/** First message of the guest and of the captain in every conversation. */
export function buildCaptainRepliesQuery(since: Date): Prisma.Sql {
  return Prisma.sql`
    select c."captainId"::text as "captainId",
           min(m."createdAt") filter (where m."senderType" = 'GUEST') as "guestAt",
           min(m."createdAt") filter (where m."senderType" = 'CAPTAIN') as "captainAt",
           k.status::text as "bookingStatus"
      from public.guest_conversations c
      join public.guest_messages m on m."conversationId" = c.id
      left join public.bookings k on k.id = c."bookingId"
     where c."createdAt" >= ${since}
     group by c.id, c."captainId", k.status`;
}

export const rankingRepository = {
  async facts(since: Date): Promise<{ boats: RankingRow[]; decisions: CaptainDecisionRow[]; replies: CaptainReplyRow[] }> {
    const [boats, decisions, replies] = await Promise.all([
      prisma.$queryRaw<RankingRow[]>(buildRankingQuery()),
      prisma.$queryRaw<CaptainDecisionRow[]>(buildCaptainDecisionsQuery(since)),
      prisma.$queryRaw<CaptainReplyRow[]>(buildCaptainRepliesQuery(since)),
    ]);
    return { boats, decisions, replies };
  },
};

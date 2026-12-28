import type { ListingEventInput } from "@ahoy/shared";
import { Prisma } from "../../generated/client/index.js";
import { prisma } from "../client.js";

/**
 * Adds to today's counters. Listings that are not published and sample listings are left
 * out here, so nobody can fill the table with made-up ids. Rows are written in one order,
 * so two messages at the same moment never wait for each other in a circle.
 */
export function buildCountListingEvents(events: readonly ListingEventInput[]): Prisma.Sql {
  return Prisma.sql`
    insert into public.listing_daily_stats as s ("boatId", "day", "event", "surface", "count")
    select b.id, (now() at time zone 'Europe/Istanbul')::date, e.event, e.surface, count(*)::int
      from (values ${Prisma.join(events.map((e) => Prisma.sql`(${e.id}::text, ${e.event}::text, ${e.surface}::text)`))}) as e (id, event, surface)
      join public.boats b on b.id = e.id
     where b.status = 'ACTIVE' and coalesce(b."structuredRules"->>'sample_listing', '') <> 'true'
     group by b.id, e.event, e.surface
     order by b.id, e.event, e.surface
    on conflict ("boatId", "day", "event", "surface") do update set "count" = s."count" + excluded."count"`;
}

export const listingStatsRepository = {
  async count(events: readonly ListingEventInput[]): Promise<number> {
    if (events.length === 0) return 0;
    return prisma.$executeRaw(buildCountListingEvents(events));
  },
};

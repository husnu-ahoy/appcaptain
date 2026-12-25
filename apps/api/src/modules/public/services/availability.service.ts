import { bookingRepository, prisma } from "@ahoy/database";
import { ALTERNATIVE_DAYS, isSampleListing, rentalAlternatives, rentalFits, type RentalSearch } from "@ahoy/shared";

const DAY_MS = 86_400_000;
/** Weekly rentals look eight weeks ahead. */
const REACH_MS = Math.max(ALTERNATIVE_DAYS, 8 * 7) * DAY_MS;

export interface TakenBoat {
  id: string;
  /** The closest times it is free instead, best first; empty when there are none nearby. */
  alternatives: RentalSearch[];
}

/**
 * Published boats that cannot be booked as searched. Every other boat is free, so a boat
 * this answer does not mention is never hidden by mistake.
 */
export async function listTakenBoats(search: RentalSearch, now = new Date()): Promise<TakenBoat[]> {
  const from = new Date(Date.parse(`${search.start}T00:00:00.000Z`) - REACH_MS);
  const to = new Date(Date.parse(`${search.end}T00:00:00.000Z`) + REACH_MS);
  const [boats, taken] = await Promise.all([
    prisma.boat.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, structuredRules: true, pricing: { where: { price: { gt: 0 } }, select: { listingModelKey: true } } },
    }),
    bookingRepository.listTaken(from, to),
  ]);
  return boats.flatMap((b) => {
    // Sample listings take no bookings, so they are never full.
    if (isSampleListing(b.structuredRules)) return [];
    const boat = {
      rules: (b.structuredRules as Record<string, unknown> | null) ?? null,
      models: b.pricing.map((p) => p.listingModelKey),
      taken: taken.get(b.id) ?? [],
    };
    return rentalFits(boat, search, now) ? [] : [{ id: b.id, alternatives: rentalAlternatives(boat, search, 1, now) }];
  });
}

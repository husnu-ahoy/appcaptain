import { z } from "zod";

/**
 * Daily counters of a listing: how often it was seen in a list, opened, viewed and saved.
 * Only totals per day are kept. Who looked, from which device or address, is never sent
 * or stored, and nothing is written to the visitor's device.
 */
export const LISTING_EVENTS = ["impression", "click", "view", "favorite", "unfavorite"] as const;
export type ListingEvent = (typeof LISTING_EVENTS)[number];

/** Where on the site it happened. */
export const LISTING_SURFACES = ["list", "map", "similar", "nearby", "favorites", "listing"] as const;
export type ListingSurface = (typeof LISTING_SURFACES)[number];

/** One message of the website carries at most this many. */
export const LISTING_EVENTS_MAX = 60;

export const listingEventsSchema = z.object({
  events: z
    .array(z.object({ id: z.string().regex(/^[a-z0-9_-]{8,40}$/i), event: z.enum(LISTING_EVENTS), surface: z.enum(LISTING_SURFACES) }).strict())
    .min(1)
    .max(LISTING_EVENTS_MAX),
}).strict();
export type ListingEventInput = z.infer<typeof listingEventsSchema>["events"][number];

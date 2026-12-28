import type { FastifyInstance } from "fastify";
import { listingStatsRepository } from "@ahoy/database";
import { listingEventsSchema } from "@ahoy/shared";
import { HttpError } from "../../lib/errors.js";

/** Messages one address may send per window; a visitor scrolling through every list sends far fewer. */
const LIMIT = 60;
const WINDOW_MS = 10 * 60_000;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|facebookexternalhit|whatsapp/i;

/**
 * Addresses are counted in this process's memory only and forgotten after ten minutes: the
 * shared limiter would write them to the database, and these counters are about no one.
 */
let windowEnds = 0;
const hits = new Map<string, number>();
function tooMany(ip: string): boolean {
  if (Date.now() > windowEnds) {
    hits.clear();
    windowEnds = Date.now() + WINDOW_MS;
  }
  const count = (hits.get(ip) ?? 0) + 1;
  hits.set(ip, count);
  return count > LIMIT;
}

/**
 * POST /public/listing-events — adds to the daily totals of listings (listing-stats.ts in
 * @ahoy/shared). The body arrives as text (navigator.sendBeacon sends no JSON type without
 * a preflight). Always a quick 204: a counter must never disturb the page.
 */
export async function listingStatsRoutes(app: FastifyInstance) {
  app.post("/listing-events", { bodyLimit: 16 * 1024 }, async (req, reply) => {
    let body: unknown = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        body = null;
      }
    }
    const parsed = listingEventsSchema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, "Geçersiz sayaç mesajı", "INVALID_EVENTS");
    if (!BOT.test(req.headers["user-agent"] ?? "bot") && !tooMany(req.ip)) {
      // Awaited: a Vercel function may stop right after the response.
      await listingStatsRepository.count(parsed.data.events).catch((err) => req.log.error({ err }, "listing stats"));
    }
    return reply.code(204).send();
  });
}

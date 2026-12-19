import { prisma } from "@ahoy/database";
import { HttpError } from "./errors.js";

/**
 * Rate limits shared by every API instance.
 *
 * The API runs as Vercel functions: an in-memory counter is per warm instance,
 * so a limit of "5 per 15 minutes" was really 5 × (number of instances) and
 * reset on every cold start (security audit 2026-12-19, A-14). These counters
 * live in Postgres (`rate_limit_counters`): one row per limiter, window and
 * subject, updated with a single atomic UPSERT. Fixed windows, not sliding:
 * simpler, one round trip, and good enough for abuse control.
 *
 * On a database error the check logs and lets the request through: the
 * request needs the database anyway, and a limiter must never be the reason
 * a working login fails.
 */

export interface WindowRule {
  /** Hits allowed per window. */
  limit: number;
  /** Window length in milliseconds. */
  ms: number;
}

export interface RateLimitVerdict {
  ok: boolean;
  /** Milliseconds until the exceeded window resets (0 when ok). */
  retryAfterMs: number;
  /** Hits counted in the exceeded window (or the largest window when ok). */
  count: number;
}

/** One atomic "count this hit" against a fixed window; swapped for a map in tests. */
export interface CounterStore {
  (key: string, windowMs: number): Promise<{ count: number; windowStart: Date }>;
  /** Drops one counter row, so the subject starts from zero (used after a successful login). */
  forget?: (key: string) => Promise<void>;
}

const prismaStore: CounterStore = async (key, windowMs) => {
  const rows = await prisma.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO "rate_limit_counters" ("key", "windowStart", "count")
    VALUES (${key}, CURRENT_TIMESTAMP, 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "rate_limit_counters"."windowStart" < CURRENT_TIMESTAMP - make_interval(secs => ${windowMs / 1000})
          THEN 1 ELSE "rate_limit_counters"."count" + 1 END,
      "windowStart" = CASE
        WHEN "rate_limit_counters"."windowStart" < CURRENT_TIMESTAMP - make_interval(secs => ${windowMs / 1000})
          THEN CURRENT_TIMESTAMP ELSE "rate_limit_counters"."windowStart" END
    RETURNING "count", "windowStart"`;
  const row = rows[0]!;
  return { count: Number(row.count), windowStart: new Date(row.windowStart) };
};
prismaStore.forget = async (key) => {
  await prisma.$executeRaw`DELETE FROM "rate_limit_counters" WHERE "key" = ${key}`;
};

/** In-memory store with the same semantics, for tests and for `memoryLimiter`. */
export function memoryStore(now: () => number = Date.now): CounterStore {
  const rows = new Map<string, { count: number; windowStart: number }>();
  const store: CounterStore = async (key, windowMs) => {
    const t = now();
    const row = rows.get(key);
    if (!row || row.windowStart < t - windowMs) {
      const fresh = { count: 1, windowStart: t };
      rows.set(key, fresh);
      return { count: 1, windowStart: new Date(t) };
    }
    row.count += 1;
    return { count: row.count, windowStart: new Date(row.windowStart) };
  };
  store.forget = async (key) => {
    rows.delete(key);
  };
  return store;
}

/** The API tests run without a database (test/setup.ts sets RATE_LIMIT_STORE=memory); everything else counts in Postgres. */
const defaultStore: CounterStore =
  process.env.RATE_LIMIT_STORE === "memory" || process.env.NODE_ENV === "test" ? memoryStore() : prismaStore;

let sweepCounter = 0;
/** Every ~500 hits, drop rows whose window ended more than a day ago. */
async function sweep(): Promise<void> {
  if (++sweepCounter % 500 !== 0) return;
  await prisma.$executeRaw`DELETE FROM "rate_limit_counters" WHERE "windowStart" < CURRENT_TIMESTAMP - interval '1 day'`;
}

export class RateLimiter {
  constructor(
    /** Namespace of the counter rows, e.g. "captain-login:ip". */
    readonly name: string,
    readonly rules: WindowRule[],
    private readonly store: CounterStore = defaultStore,
    private readonly log: (err: unknown) => void = (err) => console.error("rate-limit: store failed, allowing request", err)
  ) {}

  /** Counts one hit for `subject` in every window; the strictest verdict wins. */
  async hit(subject: string): Promise<RateLimitVerdict> {
    let worst: RateLimitVerdict = { ok: true, retryAfterMs: 0, count: 0 };
    for (const rule of this.rules) {
      let row: { count: number; windowStart: Date };
      try {
        row = await this.store(`${this.name}:${rule.ms}:${subject}`, rule.ms);
      } catch (err) {
        this.log(err);
        continue;
      }
      if (row.count > rule.limit) {
        const retryAfterMs = Math.max(1000, row.windowStart.getTime() + rule.ms - Date.now());
        if (worst.ok || retryAfterMs > worst.retryAfterMs) worst = { ok: false, retryAfterMs, count: row.count };
      } else if (worst.ok) {
        worst = { ok: true, retryAfterMs: 0, count: Math.max(worst.count, row.count) };
      }
    }
    if (this.store === prismaStore) void sweep().catch(() => undefined);
    return worst;
  }

  /**
   * Forgets every window of `subject`. Used where only failures should count
   * (sign-in): every attempt is counted up front, so the attempt over the
   * limit is refused before the password is even compared, and a successful
   * sign-in wipes the count again.
   */
  async reset(subject: string): Promise<void> {
    if (!this.store.forget) return;
    for (const rule of this.rules) {
      try {
        await this.store.forget(`${this.name}:${rule.ms}:${subject}`);
      } catch (err) {
        this.log(err);
      }
    }
  }

  /** Throws 429 with Retry-After when the subject is over the limit. */
  async assert(subject: string, message = "Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar dene."): Promise<void> {
    const verdict = await this.hit(subject);
    if (verdict.ok) return;
    const err = new HttpError(429, message, "RATE_LIMITED");
    (err as HttpError & { retryAfterSeconds?: number }).retryAfterSeconds = Math.ceil(verdict.retryAfterMs / 1000);
    throw err;
  }
}

/* ---- legacy helper kept for the captain messaging socket (per-process, 30/min) ---- */
const buckets = new Map<string, number[]>();

/** Simple in-memory per-user send rate limit (messages per minute). */
export function assertSendRateLimit(userId: string, maxPerMinute = 30): void {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (buckets.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= maxPerMinute) {
    throw new Error("RATE_LIMIT");
  }
  recent.push(now);
  buckets.set(userId, recent);
}

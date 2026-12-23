import { badRequest } from "./errors.js";

/** `?page=` and `?limit=` as whole numbers inside sane bounds; rubbish falls back to the default. */
export function pageParams(
  q: { page?: unknown; limit?: unknown },
  { defaultLimit = 20, maxLimit = 100 }: { defaultLimit?: number; maxLimit?: number } = {}
): { page: number; limit: number; skip: number } {
  const int = (raw: unknown, fallback: number) => {
    const n = Number(raw);
    return raw === undefined || raw === "" || !Number.isFinite(n) ? fallback : Math.trunc(n);
  };
  const page = Math.min(100_000, Math.max(1, int(q.page, 1)));
  const limit = Math.min(maxLimit, Math.max(1, int(q.limit, defaultLimit)));
  return { page, limit, skip: (page - 1) * limit };
}

/** A query value that must be one of an enum's values; absent stays undefined, anything else is a 400. */
export function enumParam<T extends string>(raw: unknown, values: readonly T[], name: string): T | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (typeof raw === "string" && (values as readonly string[]).includes(raw)) return raw as T;
  throw badRequest(`Geçersiz ${name}`);
}

export function dateParam(raw: unknown, name: string): Date | undefined {
  if (raw === undefined || raw === "") return undefined;
  const date = typeof raw === "string" ? new Date(raw) : new Date(Number.NaN);
  if (Number.isNaN(date.getTime())) throw badRequest(`Geçersiz ${name}`);
  return date;
}

/** Turkey has no daylight saving time: a day there is always UTC+3. */
const TURKEY_OFFSET = "+03:00";

/**
 * `?dateFrom=` / `?dateTo=` (calendar days, both included) as a filter on a timestamp column.
 * The days are Turkish days: "23 Aralık" starts at 00:00 in Istanbul and ends at midnight.
 */
export function dayRange(from: unknown, to: unknown): { gte?: Date; lt?: Date } | undefined {
  const start = dayStart(from, "başlangıç tarihi");
  const last = dayStart(to, "bitiş tarihi");
  if (!start && !last) return undefined;
  return { ...(start ? { gte: start } : {}), ...(last ? { lt: new Date(last.getTime() + 86_400_000) } : {}) };
}

function dayStart(raw: unknown, name: string): Date | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw badRequest(`Geçersiz ${name}`);
  return dateParam(`${raw}T00:00:00${TURKEY_OFFSET}`, name);
}

/** The Turkish calendar day of a moment, as "YYYY-MM-DD". */
export const turkishDay = (at: Date) => new Date(at.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);

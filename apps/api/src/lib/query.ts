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

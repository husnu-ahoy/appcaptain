import type Anthropic from "@anthropic-ai/sdk";
import type { FastifyBaseLogger } from "fastify";
import { boatRepository, experienceRepository, prisma, type Prisma } from "@ahoy/database";
import {
  TRANSLATION_LOCALES,
  type ListingTranslations,
  type ListingTranslationView,
  type SerializedBoatDTO,
  type TranslationLocale,
  type TranslationStatus,
} from "@ahoy/shared";
import { runInBackground } from "../../lib/background.js";
import { HttpError, notFound } from "../../lib/errors.js";
import { RateLimiter } from "../../lib/rate-limit.js";
import { translateListing, translationEnabled } from "./translation.claude.js";
import {
  boatSource,
  experienceSource,
  fieldLimit,
  isDone,
  META_DESCRIPTION,
  META_TITLE,
  pendingWork,
  prune,
  readFields,
  usableTitle,
  type ListingSource,
  type StoredFields,
} from "./translation.source.js";

/**
 * Keeps the translations of published listings up to date.
 *
 * Approving a listing (or changing a published one) creates or marks its rows in
 * listing_translations and translates in the background; publishing never waits for it. There is
 * no job queue, so the row itself is the to-do: what fails or is cut short stays PENDING, FAILED or
 * (stale) RUNNING and is picked up by the next translation, by the daily sweep, or from the admin panel.
 */

export type ListingKind = "BOAT" | "EXPERIENCE";
export interface ListingRef {
  kind: ListingKind;
  id: string;
}

const MAX_ATTEMPTS = 5;
const RETRY_AFTER_MS = [10, 60, 6 * 60, 24 * 60].map((min) => min * 60_000);
/** A run that has not finished by now was cut off (the function lives 60 seconds). */
const STALE_RUN_MS = 3 * 60_000;
/** The wizard saves while the captain types: wait until it has been quiet for this long. */
const QUIET_MS = 20_000;

/** Upper bounds on what this can spend, whatever triggers it. */
const listingLimiter = new RateLimiter("translation:listing", [{ limit: 30, ms: 24 * 60 * 60_000 }]);
const totalLimiter = new RateLimiter("translation:all", [{ limit: 1000, ms: 24 * 60 * 60_000 }]);

const whereRow = ({ kind, id }: ListingRef, locale: TranslationLocale) =>
  kind === "BOAT" ? { boatId_locale: { boatId: id, locale } } : { experienceId_locale: { experienceId: id, locale } };
const idOf = ({ kind, id }: ListingRef) => (kind === "BOAT" ? { boatId: id } : { experienceId: id });
const refOf = (row: { boatId: string | null; experienceId: string | null }): ListingRef =>
  row.boatId ? { kind: "BOAT", id: row.boatId } : { kind: "EXPERIENCE", id: row.experienceId! };

/** An approved experience is translated before the captain switches it on. */
const LIVE_EXPERIENCE = ["APPROVED", "ACTIVE", "PAUSED"] as const;

async function loadSource({ kind, id }: ListingRef): Promise<{ source: ListingSource; live: boolean } | null> {
  if (kind === "BOAT") {
    const boat = (await boatRepository.getState(id)) as SerializedBoatDTO | null;
    return boat && { source: boatSource(boat), live: boat.status === "ACTIVE" };
  }
  const experience = await experienceRepository.getById(id);
  return experience && { source: experienceSource(experience), live: LIVE_EXPERIENCE.some((s) => s === experience.status) };
}

/** Changes the stored texts without losing what someone else saved meanwhile. */
async function updateFields(rowId: string, change: (fields: StoredFields) => StoredFields, source: ListingSource, data: Prisma.ListingTranslationUpdateManyMutationInput = {}) {
  for (let i = 0; i < 5; i++) {
    const row = await prisma.listingTranslation.findUnique({ where: { id: rowId }, select: { fields: true, updatedAt: true } });
    if (!row) return null; // the listing was deleted meanwhile
    const fields = prune(source, change(readFields(row.fields)));
    const { count } = await prisma.listingTranslation.updateMany({
      where: { id: rowId, updatedAt: row.updatedAt },
      data: { ...data, fields: fields as unknown as Prisma.InputJsonValue, title: usableTitle(source, fields) },
    });
    if (count === 1) return fields;
  }
  throw new HttpError(409, "Çeviri aynı anda başka bir yerden değiştirildi. Yeniden dene.", "TRANSLATION_CONFLICT");
}

export type RunResult = "ready" | "failed" | "busy" | "skipped";

/** Translates what is missing or out of date for one listing in one language. */
export async function runTranslation(
  ref: ListingRef,
  locale: TranslationLocale,
  log: FastifyBaseLogger,
  { client }: { client?: Anthropic } = {}
): Promise<RunResult> {
  const row = await prisma.listingTranslation.findUnique({ where: whereRow(ref, locale), select: { id: true, attempts: true } });
  if (!row) return "skipped";
  const now = new Date();
  const claimed = await prisma.listingTranslation.updateMany({
    where: { id: row.id, OR: [{ status: { not: "RUNNING" } }, { startedAt: null }, { startedAt: { lt: new Date(now.getTime() - STALE_RUN_MS) } }] },
    data: { status: "RUNNING", startedAt: now },
  });
  if (claimed.count === 0) return "busy"; // that run looks at the listing again before it ends

  const finish = (status: TranslationStatus, data: Prisma.ListingTranslationUpdateInput = {}) =>
    prisma.listingTranslation.updateMany({ where: { id: row.id }, data: { status, startedAt: null, ...(data as object) } });
  const fail = async (reason: string, waitMs = RETRY_AFTER_MS[Math.min(row.attempts, RETRY_AFTER_MS.length - 1)]!) => {
    await finish("FAILED", { attempts: row.attempts + 1, lastError: reason, nextAttemptAt: new Date(Date.now() + waitMs) });
    log.warn({ ...ref, locale, reason, attempt: row.attempts + 1 }, "listing translation failed");
    return "failed" as const;
  };

  try {
    // The last round only checks: a text may have changed while the one before was translating.
    for (let round = 0; round < 3; round++) {
      const loaded = await loadSource(ref);
      if (!loaded) return "skipped";
      const { source } = loaded;
      const stored = await prisma.listingTranslation.findUnique({ where: { id: row.id }, select: { fields: true } });
      const work = pendingWork(source, readFields(stored?.fields));
      if (isDone(work)) {
        await updateFields(row.id, (f) => f, source);
        await finish("READY", { attempts: 0, lastError: null, nextAttemptAt: null, ...(round > 0 ? { translatedAt: new Date() } : {}) });
        return "ready";
      }
      if (round === 2) break;
      if (!client && !translationEnabled()) {
        await finish("PENDING", { lastError: "AI_DISABLED", nextAttemptAt: null });
        return "failed";
      }
      const allowed = await listingLimiter.hit(`${ref.kind}:${ref.id}`);
      const total = allowed.ok ? await totalLimiter.hit("all") : allowed;
      if (!total.ok) return await fail("DAILY_LIMIT", total.retryAfterMs);

      const result = await translateListing({ source, work, locale, subject: `${ref.kind}:${ref.id}`, client });
      const hashes = new Map(source.fields.map((f) => [f.key, f.hash]));
      await updateFields(
        row.id,
        (fields) => {
          const next = { ...fields };
          for (const [key, text] of Object.entries(result.texts)) {
            if (next[key]?.manual) continue; // corrected by the team while this was running
            next[key] = { text, source: hashes.get(key) ?? source.meta.hash };
          }
          return next;
        },
        source,
        { inputTokens: { increment: result.inputTokens }, outputTokens: { increment: result.outputTokens } }
      );
      const problems = Object.values(result.problems);
      log.info(
        { ...ref, locale, texts: Object.keys(result.texts).length, problems, inputTokens: result.inputTokens, outputTokens: result.outputTokens },
        "listing translated"
      );
      if (problems.length > 0) return await fail(`CHECK:${[...new Set(problems)].join(",")}`);
    }
    // Still changing: leave the rest to the next trigger.
    await finish("PENDING", { nextAttemptAt: null });
    return "failed";
  } catch (err) {
    log.warn({ err: err instanceof Error ? err.message : String(err), ...ref, locale }, "listing translation: request failed");
    return await fail("REQUEST_FAILED");
  }
}

const dueRows = (now: Date): Prisma.ListingTranslationWhereInput => ({
  attempts: { lt: MAX_ATTEMPTS },
  OR: [
    { status: { in: ["PENDING", "FAILED"] }, nextAttemptAt: null },
    { status: { in: ["PENDING", "FAILED"] }, nextAttemptAt: { lte: now } },
    { status: "RUNNING", startedAt: { lt: new Date(now.getTime() - STALE_RUN_MS) } },
  ],
});

/** Picks up what was left behind: failed, cut short, or saved while Claude was not configured. */
export async function sweepTranslations(limit: number, log: FastifyBaseLogger, options: { client?: Anthropic } = {}) {
  if (!options.client && !translationEnabled()) return { tried: 0, ready: 0 };
  const rows = await prisma.listingTranslation.findMany({
    where: dueRows(new Date()),
    orderBy: { updatedAt: "asc" },
    take: limit,
    select: { boatId: true, experienceId: true, locale: true },
  });
  const results = await inTurns(rows, (r) => runTranslation(refOf(r), r.locale as TranslationLocale, log, options));
  return { tried: rows.length, ready: results.filter((r) => r === "ready").length };
}

/** A few at a time: the database pool and Claude's rate limit are shared with visitors. */
async function inTurns<T, R>(items: T[], work: (item: T) => Promise<R>, atOnce = 3): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += atOnce) out.push(...(await Promise.all(items.slice(i, i + atOnce).map(work))));
  return out;
}

/* ------------------------------ triggers ------------------------------ */

const ensureRow = (ref: ListingRef, locale: TranslationLocale) =>
  prisma.listingTranslation.upsert({
    where: whereRow(ref, locale),
    create: { ...idOf(ref), locale },
    // Asked for again (approved again, or from the panel): start counting attempts afresh.
    update: { attempts: 0, nextAttemptAt: null },
    select: { id: true },
  });

/** A listing was approved: translate it in the background, then try one that failed earlier. */
export function translateApproved(refs: ListingRef[], log: FastifyBaseLogger) {
  if (refs.length === 0) return;
  runInBackground(
    "translate approved listings",
    async () => {
      for (const ref of refs) for (const locale of TRANSLATION_LOCALES) await ensureRow(ref, locale);
      await inTurns(
        refs.flatMap((ref) => TRANSLATION_LOCALES.map((locale) => ({ ref, locale }))),
        ({ ref, locale }) => runTranslation(ref, locale, log)
      );
      if (refs.length === 1) await sweepTranslations(1, log);
    },
    log
  );
}

/**
 * A listing's text may have changed. Only listings that already have a translation row are
 * followed, so editing never starts a first translation; saves in quick succession run once.
 */
export function translateChanged(ref: ListingRef, log: FastifyBaseLogger, quietMs = QUIET_MS) {
  runInBackground(
    "translate changed listing",
    async () => {
      const quiet = () => new Promise((resolve) => setTimeout(resolve, quietMs));
      const mark = async () => {
        const due = new Date(Date.now() + quietMs);
        const { count } = await prisma.listingTranslation.updateMany({
          where: { ...idOf(ref), status: { not: "RUNNING" } },
          data: { status: "PENDING", attempts: 0, nextAttemptAt: due },
        });
        return count > 0 ? due : null;
      };
      let due = await mark();
      if (!due) {
        if ((await prisma.listingTranslation.count({ where: idOf(ref) })) === 0) return;
        // Being translated right now, perhaps from the text before this change: look again after it.
        await quiet();
        due = await mark();
        if (!due) return;
      }
      await quiet();
      for (const locale of TRANSLATION_LOCALES) {
        const row = await prisma.listingTranslation.findUnique({ where: whereRow(ref, locale), select: { nextAttemptAt: true, status: true } });
        // A later save moved the time on: that one translates.
        if (row?.status !== "PENDING" || !row.nextAttemptAt || row.nextAttemptAt.getTime() > due.getTime()) continue;
        const loaded = await loadSource(ref);
        if (loaded?.live) await runTranslation(ref, locale, log);
      }
    },
    log
  );
}

/* ------------------------------ public reads ------------------------------ */

/**
 * Translations of these listings, by listing id. The public pages must open whatever happens here
 * (also before the table exists), so a failure means "not translated".
 */
export async function readTranslations(kind: ListingKind, ids: string[], locale: TranslationLocale): Promise<Map<string, StoredFields>> {
  if (ids.length === 0) return new Map();
  try {
    const rows = await prisma.listingTranslation.findMany({
      where: { ...(kind === "BOAT" ? { boatId: { in: ids } } : { experienceId: { in: ids } }), locale, title: { not: null } },
      select: { boatId: true, experienceId: true, fields: true },
    });
    return new Map(rows.map((r) => [(r.boatId ?? r.experienceId)!, readFields(r.fields)]));
  } catch (err) {
    console.error("listing translations:", err instanceof Error ? err.message : err);
    return new Map();
  }
}

/** The languages each listing can be shown in, with its title there (addresses, hreflang, sitemap). */
export async function readTranslatedTitles(kind: ListingKind, ids: string[]): Promise<Map<string, ListingTranslations>> {
  const out = new Map<string, ListingTranslations>();
  if (ids.length === 0) return out;
  try {
    const rows = await prisma.listingTranslation.findMany({
      where: { ...(kind === "BOAT" ? { boatId: { in: ids } } : { experienceId: { in: ids } }), title: { not: null } },
      select: { boatId: true, experienceId: true, locale: true, title: true },
    });
    for (const r of rows) {
      const id = (r.boatId ?? r.experienceId)!;
      out.set(id, { ...out.get(id), [r.locale]: { title: r.title! } });
    }
  } catch (err) {
    console.error("listing translation titles:", err instanceof Error ? err.message : err);
  }
  return out;
}

/* ------------------------------ admin panel ------------------------------ */

const META_LABELS = { [META_TITLE]: "Google başlığı", [META_DESCRIPTION]: "Google açıklaması" } as const;

export async function getTranslationView(ref: ListingRef, locale: TranslationLocale): Promise<ListingTranslationView> {
  const [loaded, row] = await Promise.all([loadSource(ref), prisma.listingTranslation.findUnique({ where: whereRow(ref, locale) })]);
  if (!loaded) throw notFound("İlan bulunamadı.");
  const { source } = loaded;
  const stored = readFields(row?.fields);
  const meta = ([META_TITLE, META_DESCRIPTION] as const).map((key) => ({ key, label: META_LABELS[key], source: null, hash: source.meta.hash, long: key === META_DESCRIPTION }));
  const texts = source.fields.map((f) => ({ key: f.key, label: f.label, source: f.text, hash: f.hash, long: f.text.length > 80 || f.text.includes("\n") }));
  return {
    locale,
    status: (row?.status as TranslationStatus | undefined) ?? "NONE",
    usable: usableTitle(source, stored) !== null,
    lastError: row?.lastError ?? null,
    translatedAt: row?.translatedAt?.toISOString() ?? null,
    fields: [...texts, ...meta].map(({ hash, ...f }) => ({
      ...f,
      text: stored[f.key]?.text ?? "",
      manual: stored[f.key]?.manual === true,
      outdated: Boolean(stored[f.key]) && stored[f.key]!.source !== hash,
      max: fieldLimit(f.key),
    })),
  };
}

/** Saves corrections: a text locks the field against the automatic translation, null hands it back. */
export async function saveTranslation(ref: ListingRef, locale: TranslationLocale, changes: Record<string, string | null>) {
  const loaded = await loadSource(ref);
  if (!loaded) throw notFound("İlan bulunamadı.");
  const { source } = loaded;
  const hashes = new Map<string, string>([
    ...source.fields.map((f) => [f.key, f.hash] as const),
    [META_TITLE, source.meta.hash],
    [META_DESCRIPTION, source.meta.hash],
  ]);
  for (const [key, text] of Object.entries(changes)) {
    if (!hashes.has(key)) throw new HttpError(409, "İlanın Türkçesi bu arada değişti. Sayfayı yenile.", "TRANSLATION_CONFLICT");
    if (text !== null && text.length > fieldLimit(key)) throw new HttpError(400, `Metin en fazla ${fieldLimit(key)} karakter olabilir.`, "TOO_LONG");
  }
  const row = await ensureRow(ref, locale);
  const fields = await updateFields(
    row.id,
    (current) => {
      const next = { ...current };
      for (const [key, text] of Object.entries(changes)) {
        if (text === null) delete next[key];
        else next[key] = { text, source: hashes.get(key)!, manual: true };
      }
      return next;
    },
    source
  );
  if (fields && isDone(pendingWork(source, fields))) {
    await prisma.listingTranslation.updateMany({ where: { id: row.id, status: { not: "RUNNING" } }, data: { status: "READY", lastError: null } });
  }
}

/** Translates now, while the admin waits; used by the panel's button. */
export async function translateNow(ref: ListingRef, locale: TranslationLocale, log: FastifyBaseLogger, options: { client?: Anthropic } = {}): Promise<RunResult> {
  if (!(await loadSource(ref))) throw notFound("İlan bulunamadı.");
  if (!options.client && !translationEnabled()) throw new HttpError(503, "Otomatik çeviri kapalı: yapay zekâ anahtarı tanımlı değil.", "AI_DISABLED");
  await ensureRow(ref, locale);
  return runTranslation(ref, locale, log, options);
}

const missingBoats = (locale: string): Prisma.BoatWhereInput => ({ status: "ACTIVE", translations: { none: { locale } } });
const missingExperiences = (locale: string): Prisma.ExperienceWhereInput => ({ status: { in: [...LIVE_EXPERIENCE] }, translations: { none: { locale } } });

/** Published listings that were never sent to translation (approved before this existed). */
export const countMissing = (kind: ListingKind, locale: TranslationLocale) =>
  kind === "BOAT" ? prisma.boat.count({ where: missingBoats(locale) }) : prisma.experience.count({ where: missingExperiences(locale) });

/** Translates a handful of them; the panel calls again until none is left. */
export async function translateMissing(kind: ListingKind, locale: TranslationLocale, log: FastifyBaseLogger, options: { client?: Anthropic; limit?: number } = {}) {
  if (!options.client && !translationEnabled()) throw new HttpError(503, "Otomatik çeviri kapalı: yapay zekâ anahtarı tanımlı değil.", "AI_DISABLED");
  const take = options.limit ?? 3;
  const orderBy = { updatedAt: "desc" as const };
  const rows =
    kind === "BOAT"
      ? await prisma.boat.findMany({ where: missingBoats(locale), take, orderBy, select: { id: true } })
      : await prisma.experience.findMany({ where: missingExperiences(locale), take, orderBy, select: { id: true } });
  const results = await inTurns(rows, async ({ id }) => {
    await ensureRow({ kind, id }, locale);
    return runTranslation({ kind, id }, locale, log, options);
  });
  return { ready: results.filter((r) => r === "ready").length, failed: results.filter((r) => r !== "ready").length, remaining: await countMissing(kind, locale) };
}

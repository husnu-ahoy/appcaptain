import { createHash } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@ahoy/database";
import { getBoatTypeLabel, readIstanbulProfile, type SerializedBoatDTO, type TourPlacesDTO, type TranslationLocale } from "@ahoy/shared";
import { runInBackground } from "../../lib/background.js";
import { RateLimiter } from "../../lib/rate-limit.js";
import { surroundingsOf, type TourSurroundings } from "./places.js";
import { tourPlacesEnabled, writeTourText } from "./tour-places.claude.js";

/**
 * The "places to see around …" line of a boat page.
 *
 * The page never waits for Claude: the first visit shows the nearest places as a plain list and
 * has the sentence written in the background; from then on the stored sentence is shown. It is
 * written again only when the boat leaves from somewhere else.
 */

const log = {
  info: (obj: unknown, msg: string) => console.log(msg, JSON.stringify(obj)),
  error: (obj: unknown, msg?: string) => console.error(msg, obj),
};

/** Upper bounds on what this can spend: a sentence that keeps failing is not tried on every visit. */
const boatLimiter = new RateLimiter("tour-places:boat", [{ limit: 2, ms: 24 * 60 * 60_000 }]);
const totalLimiter = new RateLimiter("tour-places:all", [{ limit: 300, ms: 24 * 60 * 60_000 }]);

const LIST_LOCALE = { tr: "tr-TR", en: "en-GB" } as const;

/** Without Claude: "A, B ve C kalkış noktasına yakın." */
export function plainTourText(area: TourSurroundings, language: "tr" | "en"): string {
  const names = area.places.slice(0, 3).map((p) => p[language]);
  const list = new Intl.ListFormat(LIST_LOCALE[language]).format(names);
  return language === "tr" ? `${list} kalkış noktasına yakın.` : `${list} are close to the departure point.`;
}

/** Changes with the departure point and with our list of places around it. */
const sourceOf = (area: TourSurroundings) =>
  createHash("sha256").update(["v1", area.from, ...area.places.map((p) => p.tr)].join("|")).digest("hex").slice(0, 16);

const coordinate = (boat: SerializedBoatDTO, key: "latitude" | "longitude") => {
  const value = boat.features.find((f) => f.key === key)?.value?.trim();
  return value ? Number(value) : NaN;
};

export function boatSurroundings(boat: SerializedBoatDTO): TourSurroundings | null {
  return surroundingsOf(coordinate(boat, "latitude"), coordinate(boat, "longitude"), readIstanbulProfile(boat.structuredRules).ports?.[0]);
}

/** Writes and stores the sentence of one boat; false when there is none to show. */
export async function writeBoatTourPlaces(boat: SerializedBoatDTO, area: TourSurroundings, { client }: { client?: Anthropic } = {}): Promise<boolean> {
  if (!(await boatLimiter.hit(boat.id)).ok || !(await totalLimiter.hit("all")).ok) return false;
  const boatType = boat.boatType ? getBoatTypeLabel(boat.boatType.key, boat.boatType.label) : null;
  const result = await writeTourText(area, { boatType, subject: boat.id, client });
  if ("problem" in result) {
    log.info({ boatId: boat.id, problem: result.problem }, "tour places: text refused");
    return false;
  }
  const { tr, en, inputTokens, outputTokens } = result;
  const row = { source: sourceOf(area), tr, en };
  await prisma.boatTourPlaces.upsert({
    where: { boatId: boat.id },
    create: { boatId: boat.id, ...row, inputTokens, outputTokens },
    update: { ...row, inputTokens: { increment: inputTokens }, outputTokens: { increment: outputTokens } },
  });
  log.info({ boatId: boat.id, inputTokens, outputTokens }, "tour places written");
  return true;
}

/** For the public boat page. Never fails it, also before the table exists. */
export async function readBoatTourPlaces(boat: SerializedBoatDTO, locale?: TranslationLocale): Promise<TourPlacesDTO | null> {
  let plain: TourPlacesDTO | null = null;
  try {
    const area = boatSurroundings(boat);
    if (!area) return null;
    const language = locale === "en" ? "en" : "tr";
    plain = { from: area.from, text: plainTourText(area, language) };
    const row = await prisma.boatTourPlaces.findUnique({ where: { boatId: boat.id }, select: { source: true, tr: true, en: true } });
    if (row?.source === sourceOf(area)) return { from: area.from, text: row[language] };
    if (tourPlacesEnabled()) runInBackground("write tour places", () => writeBoatTourPlaces(boat, area), log);
  } catch (err) {
    console.error("tour places:", err instanceof Error ? err.message : err);
  }
  return plain;
}

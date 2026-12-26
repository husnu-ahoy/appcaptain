import { z } from "zod";

/**
 * What a captain tells guests about themselves: a short text and answers to a few
 * questions, asked in the captain panel and shown on the boat's page. Everything is
 * optional and public, so contact details are refused (guests get those with an
 * approved booking).
 */
export const CAPTAIN_ABOUT_MAX = 500;

/** Questions answered with a few words, and how many characters fit. */
export const CAPTAIN_TEXT_QUESTIONS = {
  home: 40,
  work: 50,
  favoriteBay: 50,
  dreamRoute: 50,
  guestsAlways: 70,
  boatLove: 70,
  galley: 60,
  song: 50,
  funFact: 70,
  bookTitle: 50,
  pet: 50,
} as const;
export type CaptainTextQuestion = keyof typeof CAPTAIN_TEXT_QUESTIONS;

export const CAPTAIN_LANGUAGES = ["tr", "en", "de", "ru", "ar", "fr", "es", "it", "el", "uk", "nl", "bg", "ro", "fa", "az", "ku"] as const;
export type CaptainLanguage = (typeof CAPTAIN_LANGUAGES)[number];

export const CAPTAIN_BIRTH_DECADES = [1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000] as const;
export type CaptainBirthDecade = (typeof CAPTAIN_BIRTH_DECADES)[number];

export const CAPTAIN_SEA_SINCE_MIN = 1950;

export type CaptainAnswers = Partial<Record<CaptainTextQuestion, string>> & {
  /** The year the captain first worked at sea. */
  seaSince?: number;
  languages?: CaptainLanguage[];
  bornDecade?: CaptainBirthDecade;
};
export type CaptainQuestion = CaptainTextQuestion | "seaSince" | "languages" | "bornDecade";

/** The order guests read the answers in. */
export const CAPTAIN_QUESTION_ORDER: readonly CaptainQuestion[] = [
  "seaSince",
  "languages",
  "home",
  "favoriteBay",
  "guestsAlways",
  "boatLove",
  "galley",
  "work",
  "bornDecade",
  "dreamRoute",
  "song",
  "pet",
  "funFact",
  "bookTitle",
];

export interface CaptainStory {
  about: string | null;
  answers: CaptainAnswers;
}

const CONTACT = [
  /@/, // e-mail addresses and social media names
  /https?:|www\./i,
  /[\p{L}\d-]\.(?:com|net|org|tr|co|io|me|app|info|biz)(?![\p{L}\d])/iu,
  /(?:\d[\s().+/-]*){7,}/, // phone numbers, however they are spaced
];

/** A phone number, an e-mail address, a link or a social media name in the text. */
export function hasContactDetails(text: string): boolean {
  // "2009 - 2024" is a span of years, not a number to call.
  const rest = text.replace(/\b(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}\b(?!\s*\d)/g, "");
  return CONTACT.some((re) => re.test(rest));
}

const CONTACT_MESSAGE = "Telefon, e-posta, bağlantı ya da sosyal medya adı yazma; misafirler sana mesajlardan ulaşır.";
const tidyLine = (v: string) => v.replace(/\s+/g, " ").trim();
const tidyText = (v: string) =>
  v
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const answer = (max: number, tidy = tidyLine) =>
  z
    .string()
    .max(5000)
    .transform(tidy)
    .pipe(z.string().max(max, `En fazla ${max} karakter yazabilirsin`).refine((v) => !hasContactDetails(v), CONTACT_MESSAGE))
    // Clearing the field takes the answer down.
    .transform((v) => v || null);

const few = (key: CaptainTextQuestion) => answer(CAPTAIN_TEXT_QUESTIONS[key]).nullable();

const answersSchema = z.object({
  home: few("home"),
  work: few("work"),
  favoriteBay: few("favoriteBay"),
  dreamRoute: few("dreamRoute"),
  guestsAlways: few("guestsAlways"),
  boatLove: few("boatLove"),
  galley: few("galley"),
  song: few("song"),
  funFact: few("funFact"),
  bookTitle: few("bookTitle"),
  pet: few("pet"),
  seaSince: z
    .number()
    .int("Yılı dört haneli yaz")
    .min(CAPTAIN_SEA_SINCE_MIN, `${CAPTAIN_SEA_SINCE_MIN} ya da sonrası bir yıl yaz`)
    .refine((y) => y <= new Date().getFullYear(), "Gelecekte bir yıl yazamazsın")
    .nullable(),
  languages: z
    .array(z.enum(CAPTAIN_LANGUAGES))
    .max(CAPTAIN_LANGUAGES.length)
    .transform((list) => (list.length > 0 ? CAPTAIN_LANGUAGES.filter((code) => list.includes(code)) : null))
    .nullable(),
  bornDecade: z
    .number()
    .refine((d): d is CaptainBirthDecade => (CAPTAIN_BIRTH_DECADES as readonly number[]).includes(d), "Listeden bir dönem seç")
    .nullable(),
});

/** One save of the captain panel: only the fields sent change; null (or empty) removes an answer. */
export const captainStoryPatchSchema = z
  .object({ about: answer(CAPTAIN_ABOUT_MAX, tidyText).nullable().optional(), answers: answersSchema.partial().strict().optional() })
  .strict();
export type CaptainStoryPatch = z.infer<typeof captainStoryPatchSchema>;
/** What the panel sends. */
export interface CaptainStoryInput {
  about?: string | null;
  answers?: { [K in CaptainQuestion]?: CaptainAnswers[K] | null };
}

/** The stored value, keeping only what is still valid: a wrong record never breaks a page. */
export function readCaptainStory(stored: unknown): CaptainStory {
  const raw = (stored && typeof stored === "object" ? stored : {}) as { about?: unknown; answers?: unknown };
  const given = (raw.answers && typeof raw.answers === "object" ? raw.answers : {}) as Record<string, unknown>;
  const about = answer(CAPTAIN_ABOUT_MAX, tidyText).safeParse(raw.about);
  const answers: Record<string, unknown> = {};
  for (const key of CAPTAIN_QUESTION_ORDER) {
    const parsed = answersSchema.shape[key].safeParse(given[key]);
    if (parsed.success && parsed.data != null) answers[key] = parsed.data;
  }
  return { about: about.success ? about.data : null, answers: answers as CaptainAnswers };
}

export function applyStoryPatch(story: CaptainStory, patch: CaptainStoryPatch): CaptainStory {
  return readCaptainStory({
    about: patch.about === undefined ? story.about : patch.about,
    answers: { ...story.answers, ...patch.answers },
  });
}

/* ---- how quickly the captain answers ---- */

/** Below this many conversations the numbers say nothing, so none are shown. */
export const CAPTAIN_REPLY_MIN = 5;
const HOUR = 3_600_000;

export type ReplySpeed = "hour" | "hours" | "day" | "days";
export interface CaptainReplies {
  /** Share of guests who got an answer, 0–100. */
  rate: number;
  /** The usual (median) time to the first answer; null when the captain answered by deciding bookings only. */
  speed: ReplySpeed | null;
}

export interface ReplyRow {
  /** First message of the guest and of the captain. */
  guestAt: Date | null;
  captainAt: Date | null;
  bookingStatus: string | null;
}

/** Deciding on a request is an answer too, even without a message. */
const DECIDED = new Set(["OFFERED", "APPROVED", "REJECTED", "COMPLETED"]);

export function summarizeReplies(rows: readonly ReplyRow[], now: Date): CaptainReplies | null {
  let counted = 0;
  let answered = 0;
  const waits: number[] = [];
  for (const { guestAt, captainAt, bookingStatus } of rows) {
    if (!guestAt || (captainAt && captainAt < guestAt)) continue;
    const decided = bookingStatus !== null && DECIDED.has(bookingStatus);
    // Still within its first day, or called off before anyone answered: neither good nor bad.
    if (!captainAt && !decided && (now.getTime() - guestAt.getTime() < 24 * HOUR || bookingStatus === "CANCELLED")) continue;
    counted += 1;
    if (captainAt || decided) answered += 1;
    if (captainAt) waits.push(captainAt.getTime() - guestAt.getTime());
  }
  if (counted < CAPTAIN_REPLY_MIN) return null;
  waits.sort((a, b) => a - b);
  const median = waits[Math.floor((waits.length - 1) / 2)];
  const speed = median === undefined ? null : median <= HOUR ? "hour" : median <= 6 * HOUR ? "hours" : median <= 24 * HOUR ? "day" : "days";
  return { rate: Math.round((answered / counted) * 100), speed };
}

/** The numbers on the captain's card; all counted from real records. */
export interface CaptainStats {
  /** Published boats, sample listings left out. */
  boats: number;
  /** Guest reviews of all the captain's boats. */
  rating: number | null;
  reviewCount: number;
  replies: CaptainReplies | null;
}

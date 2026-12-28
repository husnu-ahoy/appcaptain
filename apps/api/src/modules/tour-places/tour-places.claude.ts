import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import { env } from "../../config/env.js";
import type { TourSurroundings } from "./places.js";

/**
 * One sentence about what is near a boat's departure point, in Turkish and English.
 *
 * Claude does not get to name places on its own: it chooses from our list (places.ts) and the
 * answer is checked in code. A sentence with any other proper name, a number or a link is asked
 * for once more and then dropped; the page shows the plain list instead.
 *
 * Same low-cost settings as the listing text writer (Claude Haiku 5.5, thinking off, low effort).
 */

export const TOUR_PLACES_MODEL = "claude-haiku-5-5";
export const TOUR_TEXT_MAX = 170;

export const tourPlacesEnabled = () => Boolean(env.ANTHROPIC_API_KEY);

let sharedClient: Anthropic | undefined;
function defaultClient(): Anthropic {
  sharedClient ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20_000 });
  return sharedClient;
}

export const TOUR_PLACES_SYSTEM = `AhoyBoat, Türkiye'de tekne kiralama pazar yeridir. Bir teknenin ilan sayfasına, kalkış noktasının yakınında denizden görülebilecek ya da uğranabilecek yerleri anlatan kısacık bir metin yazıyorsun: Türkçesi (tr) ve İngilizcesi (en).

Kurallar:
- Yalnız <yerler> listesindeki yerlerden 3 ya da 4 tanesini seç (liste kısaysa hepsini). Kalkışa yakın ve tanınmış olanları tercih et, turda sırayla geçilecek gibi diz.
- Listede olmayan hiçbir yer, semt, saray, koy ya da ada adı yazma. Yer adlarını listedeki yazımıyla kullan; Türkçede ekleri kesme işaretiyle ayır (Kız Kulesi'ni, Bebek Koyu'na).
- Tek cümle, en fazla 130 karakter. Sade ve sıcak. Türkçede misafire "sen" de.
- Söz verme: teknenin mutlaka oraya gittiğini yazma; "yakınında", "görebilirsin", "uğrayabilirsin" gibi söyle.
- Sayı, süre, mesafe, fiyat, saat, ünlem, emoji, tırnak ve bağlantı yazma. "Eşsiz", "muhteşem", "unutulmaz", "büyüleyici" gibi övgüler yok.
- İngilizce metin Türkçeyle aynı şeyi söyler ve listedeki İngilizce adları kullanır.

- "bunları", "bunlara", "yakınlarında;" gibi kopuk bağlantılar kurma; cümle bir insanın söyleyeceği gibi aksın.

Örnek (şehir, tr): Dolmabahçe Sarayı, Ortaköy Camii ve Kız Kulesi hemen yakında; hepsini denizden görebilirsin.
Örnek (şehir, en): Dolmabahçe Palace, Ortaköy Mosque and the Maiden’s Tower are close by, and you can see them all from the water.
Örnek (koy ve ada, tr): Yakındaki Cennet Adası, Turunç ve Kumlubük'e uğrayıp yüzme molası verebilirsin.
Örnek (koy ve ada, en): You can stop for a swim at nearby Paradise Island, Turunç and Kumlubük.`;

const outputSchema = z.object({ tr: z.string(), en: z.string() });

const straight = (s: string) => s.replace(/[’‘ʼ]/g, "'");
const words = (s: string) => straight(s).match(/[\p{L}]+/gu) ?? [];

/** Proper names that may appear besides the places on the list. */
const COMMON_NAMES = {
  tr: ["Boğaz", "Haliç", "Marmara", "Ege", "Akdeniz"],
  en: ["Bosphorus", "Golden", "Horn", "Marmara", "Aegean", "Mediterranean", "You", "I"],
};

/** Ordinary words a sentence may open with; any other capitalised word must be a name from the list. */
const OPENERS = {
  tr: ["Yakınında", "Yakındaki", "Yakınlarda", "Hemen", "Kalkış", "Kalkıştan", "Buradan", "Turda", "Turunda", "Turun", "Denizden", "Tekneyle", "Suyun", "Kısa", "Yol", "Yolda", "Rotada", "Açılınca"],
  en: ["The", "From", "Close", "Nearby", "Near", "Just", "On", "See", "Sail", "Pass", "Short", "Along", "Right", "Out"],
};

/** Why a sentence cannot be shown, or null. */
export function tourTextProblem(text: string, language: "tr" | "en", area: TourSurroundings): string | null {
  if (text.length < 20) return "EMPTY";
  if (text.length > TOUR_TEXT_MAX) return "TOO_LONG";
  if (/\d|https?:|www\.|@|[!"“”<>*#]/.test(text)) return "CHARACTERS";
  const flat = straight(text);
  const names = area.places.map((p) => straight(p[language]));
  if (names.filter((name) => flat.includes(name)).length < Math.min(2, names.length)) return "TOO_FEW_PLACES";
  const known = new Set([...area.places.map((p) => p[language]), area.from, ...COMMON_NAMES[language], ...OPENERS[language]].flatMap(words));
  for (const [name] of flat.matchAll(/(?<!\p{L})\p{Lu}\p{L}*/gu)) if (!known.has(name)) return "UNKNOWN_NAME";
  return null;
}

const HINTS: Record<string, string> = {
  EMPTY: "metin boştu",
  TOO_LONG: "metin çok uzundu",
  CHARACTERS: "sayı, tırnak, ünlem ya da bağlantı vardı",
  TOO_FEW_PLACES: "listedeki yer adları listedeki yazımıyla geçmiyordu",
  UNKNOWN_NAME: "listede olmayan bir özel ad vardı",
};

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

export interface TourText {
  tr: string;
  en: string;
  inputTokens: number;
  outputTokens: number;
}

/** The checked sentences, or the reason there are none. Throws when Claude cannot be reached. */
export async function writeTourText(
  area: TourSurroundings,
  { boatType, subject, client }: { boatType: string | null; /** Sent only as a hash. */ subject: string; client?: Anthropic }
): Promise<TourText | { problem: string }> {
  let inputTokens = 0;
  let outputTokens = 0;
  let problem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await (client ?? defaultClient()).messages.parse({
      model: TOUR_PLACES_MODEL,
      max_tokens: 400,
      thinking: { type: "disabled" },
      output_config: { effort: "low", format: zodOutputFormat(outputSchema) },
      system: TOUR_PLACES_SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            `Kalkış: ${area.from}`,
            ...(boatType ? [`Tekne: ${boatType}`] : []),
            `<yerler>\n${area.places.map((p) => `${p.tr} (en: ${p.en})`).join("\n")}\n</yerler>`,
            ...(problem ? [`Önceki metin kullanılamadı: ${HINTS[problem] ?? "kurallara uymuyordu"}. Yeniden yaz.`] : []),
          ].join("\n\n"),
        },
      ],
      metadata: { user_id: createHash("sha256").update(`ahoy-tour-places:${subject}`).digest("hex").slice(0, 32) },
    });
    inputTokens += response.usage.input_tokens;
    outputTokens += response.usage.output_tokens;
    const answer = response.stop_reason === "end_turn" ? response.parsed_output : null;
    const tr = tidy(answer?.tr ?? "");
    const en = tidy(answer?.en ?? "");
    const found = tourTextProblem(tr, "tr", area) ?? tourTextProblem(en, "en", area);
    if (!found) return { tr, en, inputTokens, outputTokens };
    problem = found;
  }
  return { problem };
}

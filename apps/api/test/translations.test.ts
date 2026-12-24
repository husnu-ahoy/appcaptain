import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import type { FastifyBaseLogger } from "fastify";
import type { ExperienceDTO, SerializedBoatDTO } from "@ahoy/shared";

/**
 * Automatic translation of listings: which texts are translated, the checks on Claude's answer,
 * retries, the team's corrections and what the public pages get. No request leaves the test: Claude
 * is a stand-in and listing_translations lives in memory.
 */

const db = await import("@ahoy/database");
const src = await import("../src/modules/translations/translation.source.ts");
const { translationProblem, numbersIn, fit, translationSystem } = await import("../src/modules/translations/translation.claude.ts");
const service = await import("../src/modules/translations/translation.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;
const log = { info() {}, warn() {}, error() {} } as unknown as FastifyBaseLogger;

const TITLE = "Göcek'te 12 kişilik gulet · Mavi Rüya";
const DESCRIPTION = "Mavi Rüya, Göcek'te 12 misafir ağırlayan bir gulettir.\n\nTeknede 6 kabin var, biniş saat 10.00'dadır.";
const ownOffer = { id: "o1", name: "Karides tava", description: "Tereyağlı, 200 gram", price: 500, unit: "person" };

let boat: SerializedBoatDTO;
const newBoat = () =>
  ({
    id: "boat-1",
    status: "ACTIVE",
    ownerId: "secret-owner",
    boatType: { id: "t", key: "gulet", label: "Gulet", sortOrder: 1 },
    title: TITLE,
    description: DESCRIPTION,
    rulesText: "Teknede sigara içilmez.",
    checkInNotes: null,
    checkOutNotes: null,
    structuredRules: { fuel_cost: "Saat başı ₺1.500", min_rental_duration: "4 saat", mooring_fees_not_included: "Kaptana ödenir", cancellation_policy: "flexible" },
    features: [{ key: "city", label: "", group: "", value: "Muğla" }],
    extras: [{ id: "e1", name: "Su kayağı", description: null, price: 1000, currency: "TRY", pricingType: "PER_HOUR" }],
    photos: [],
    documents: [],
    amenities: [],
    pricing: [],
    listingModels: [],
  }) as unknown as SerializedBoatDTO;

/* ---------- listing_translations in memory ---------- */
interface Row {
  id: string;
  boatId: string | null;
  experienceId: string | null;
  locale: string;
  status: string;
  title: string | null;
  fields: Record<string, { text: string; source: string; manual?: boolean }>;
  attempts: number;
  nextAttemptAt: Date | null;
  startedAt: Date | null;
  translatedAt: Date | null;
  lastError: string | null;
  inputTokens: number;
  outputTokens: number;
  updatedAt: Date;
}
let rows: Row[];
let clock = 0;
const value = (v: unknown) => (v instanceof Date ? v.getTime() : v);
function matches(row: Record<string, unknown>, where: Record<string, unknown> = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === "OR") return (cond as Record<string, unknown>[]).some((c) => matches(row, c));
    if (key === "boatId_locale" || key === "experienceId_locale") return matches(row, cond as Record<string, unknown>);
    const have = value(row[key]) as number;
    if (cond === null || typeof cond !== "object" || cond instanceof Date) return have === value(cond);
    const c = cond as { not?: unknown; in?: unknown[]; lt?: unknown; lte?: unknown };
    if ("not" in c) return have !== value(c.not);
    if (c.in) return c.in.includes(have);
    if (c.lt !== undefined) return have !== null && have < (value(c.lt) as number);
    return have !== null && have <= (value(c.lte) as number);
  });
}
function write(row: Row, data: Record<string, unknown>) {
  for (const [key, v] of Object.entries(data)) {
    const inc = (v as { increment?: number } | null)?.increment;
    (row as unknown as Record<string, unknown>)[key] = inc === undefined ? structuredClone(v) : (row as unknown as Record<string, number>)[key]! + inc;
  }
  row.updatedAt = new Date(++clock);
}
const table = {
  findUnique: async ({ where }: { where: Record<string, unknown> }) => structuredClone(rows.find((r) => matches(r as never, where)) ?? null),
  findMany: async ({ where }: { where: Record<string, unknown> }) => structuredClone(rows.filter((r) => matches(r as never, where))),
  count: async ({ where }: { where: Record<string, unknown> }) => rows.filter((r) => matches(r as never, where)).length,
  updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
    const hit = rows.filter((r) => matches(r as never, where));
    for (const r of hit) write(r, data);
    return { count: hit.length };
  },
  upsert: async ({ where, create, update }: Record<"where" | "create" | "update", Record<string, unknown>>) => {
    let row = rows.find((r) => matches(r as never, where));
    if (row) write(row, update);
    else {
      row = { id: `r${rows.length}`, boatId: null, experienceId: null, locale: "", status: "PENDING", title: null, fields: {}, attempts: 0, nextAttemptAt: null, startedAt: null, translatedAt: null, lastError: null, inputTokens: 0, outputTokens: 0, updatedAt: new Date(++clock) };
      Object.assign(row, create);
      rows.push(row);
    }
    return { id: row.id };
  },
};

/* ---------- Claude ---------- */
const ENGLISH: Record<string, string> = {
  [TITLE]: "Gulet for 12 guests in Göcek · Mavi Rüya",
  [DESCRIPTION]: "Mavi Rüya is a gulet in Göcek that welcomes 12 guests.\n\nThere are 6 cabins on board and boarding is at 10:00.",
  "Teknede sigara içilmez.": "No smoking on board.",
  "Saat başı ₺1.500": "₺1,500 per hour",
  "Kaptana ödenir": "Paid to the captain",
  "Su kayağı": "Water skiing",
  "Karides tava": "Pan-fried prawns",
  "Tereyağlı, 200 gram": "With butter, 200 grams",
};
interface Call {
  content: string;
  texts: string[];
  meta: boolean;
  body: Record<string, unknown>;
}
let calls: Call[];
type Answer = (text: string, call: number) => string;
function claude(answer: Answer = (t) => ENGLISH[t] ?? `EN ${t}`, meta = { title: "Gulet rental in Göcek: Mavi Rüya", description: "Rent the gulet Mavi Rüya in Göcek for up to 12 guests, with 6 cabins on board and a captain who knows the bays." }) {
  return {
    messages: {
      parse: async (body: { messages: Array<{ content: string }> } & Record<string, unknown>) => {
        const content = body.messages[0]!.content;
        const texts = [...content.matchAll(/<text id="\d+" kind="[^"]*">\n([\s\S]*?)\n<\/text>/g)].map((m) => m[1]!);
        const wants = content.endsWith("Search texts: requested.");
        calls.push({ content, texts, meta: wants, body });
        return {
          stop_reason: "end_turn",
          usage: { input_tokens: 100, output_tokens: 50 },
          parsed_output: { translations: texts.map((t, i) => ({ id: i + 1, text: answer(t, calls.length) })), metaTitle: wants ? meta.title : "", metaDescription: wants ? meta.description : "" },
        };
      },
    },
  } as unknown as Anthropic;
}

const BOAT = { kind: "BOAT", id: "boat-1" } as const;
/** A fresh id per test: the daily limit is counted per listing. */
let run = 0;
beforeEach(() => {
  rows = [];
  calls = [];
  boat = newBoat();
  run++;
  Object.assign(stub(db.prisma.listingTranslation), table);
  stub(db.boatRepository).getState = async () => structuredClone(boat);
});
const translate = async (client = claude()) => {
  await table.upsert({ where: { boatId_locale: { boatId: "boat-1", locale: "en" } }, create: { boatId: "boat-1", locale: "en" }, update: {} });
  return service.runTranslation(BOAT, "en", log, { client });
};
const fieldsNow = () => src.readFields(rows[0]!.fields);

test("numbers, currency, links and length are checked in code", () => {
  assert.deepEqual(numbersIn("₺1.500, 09:00, 16,5 m"), ["1500", "900", "165"]);
  assert.equal(translationProblem("Fiyat 1.500 TL, saat 10.00", "Price 1,500 TL, at 10:00"), null);
  assert.equal(translationProblem("12 kişi", "Twelve guests"), "NUMBERS");
  assert.equal(translationProblem("12 kişi", "21 guests"), "NUMBERS");
  assert.equal(translationProblem("On iki kişi", "12 guests"), "NUMBERS");
  assert.equal(translationProblem("Kaptana 100 TL", "€100 to the captain"), "CURRENCY");
  assert.equal(translationProblem("Bize yaz", "Write to us at www.example.com"), "LINK");
  assert.equal(translationProblem("Bize yaz", ""), "EMPTY");
  assert.equal(translationProblem("a".repeat(200), "short"), "TOO_SHORT");
  assert.equal(translationProblem("Teknede sigara içilmez ve ışıklar açık kalır.", "Teknede sigara içilmez ve ışıklar açık kalır."), "NOT_TRANSLATED");
  assert.equal(fit("one two three", 8), "one two");
  assert.equal(fit("A first sentence. Then more", 22, true), "A first sentence.");
  assert.match(translationSystem("en"), /mavi tur = blue cruise/);
});

test("a boat's own texts are collected, listed values and ready menus are not", () => {
  const texts = src.boatSource(boat).fields.map((f) => f.text);
  assert.deepEqual(texts, [TITLE, DESCRIPTION, "Teknede sigara içilmez.", "Saat başı ₺1.500", "Kaptana ödenir", "Su kayağı"]);
  boat.structuredRules = {
    market: "istanbul",
    fuel_cost: "Fiyata dahil",
    services_dj_photoshoot_decoration_birthday_laser_show_etc: "Klasik Yemek Menü, Karides tava",
    istanbul_profile: JSON.stringify({ menus: [{ ...ownOffer, id: "m", name: "Klasik Yemek Menü", description: "" }, ownOffer], extras: [{ ...ownOffer, id: "x", name: "Özel DJ", description: "" }] }),
  };
  boat.extras = [];
  assert.deepEqual(src.boatSource(boat).fields.slice(3).map((f) => f.text), ["Karides tava", "Tereyağlı, 200 gram"]);
});

test("a first run translates everything in one request and becomes usable", async () => {
  assert.equal(await translate(), "ready");
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.body.model, "claude-haiku-5-5");
  assert.ok(!JSON.stringify(calls[0]!.body).includes("secret-owner"));
  const row = rows[0]!;
  assert.equal(row.status, "READY");
  assert.equal(row.title, ENGLISH[TITLE]);
  assert.ok(row.translatedAt);
  assert.equal(row.inputTokens, 100);

  const stored = await service.readTranslations("BOAT", ["boat-1"], "en");
  const out = src.applyToBoat(boat, stored.get("boat-1")!);
  assert.equal(out.title, ENGLISH[TITLE]);
  assert.equal(out.description, ENGLISH[DESCRIPTION]);
  assert.equal(out.rulesText, "No smoking on board.");
  assert.equal(out.structuredRules!.fuel_cost, "₺1,500 per hour");
  assert.equal(out.structuredRules!.mooring_fees_not_included, "Paid to the captain");
  assert.equal(out.structuredRules!.min_rental_duration, "4 saat");
  assert.equal(out.extras[0]!.name, "Water skiing");
  assert.equal(src.metaOf(stored.get("boat-1")!).metaTitle, "Gulet rental in Göcek: Mavi Rüya");
  assert.equal(boat.title, TITLE);

  assert.equal(await translate(), "ready");
  assert.equal(calls.length, 1, "nothing changed, nothing asked");
});

test("only the changed text is translated again; a changed rule never keeps the old translation", async () => {
  await translate();
  boat.rulesText = "Teknede sigara içilebilir.";
  assert.equal(src.applyToBoat(boat, fieldsNow()).rulesText, "Teknede sigara içilebilir.");
  await translate();
  assert.deepEqual(calls[1]!.texts, ["Teknede sigara içilebilir."]);
  assert.equal(calls[1]!.meta, false);
  assert.ok(!JSON.stringify(rows[0]!.fields).includes("No smoking on board."), "the old rule's translation is dropped");

  boat.title = "Göcek'te 14 kişilik gulet · Mavi Rüya";
  assert.equal(src.applyToBoat(boat, fieldsNow()).title, ENGLISH[TITLE], "the address stays put until the new title is ready");
  await translate();
  assert.deepEqual(calls[2]!.texts, [boat.title]);
  assert.equal(calls[2]!.meta, true);
  assert.ok(calls[2]!.content.includes(DESCRIPTION), "the search texts are written from the whole listing");
});

test("a text that fails a check is asked for once more, then left in Turkish", async () => {
  const wrong: Answer = (t) => (t === "Saat başı ₺1.500" ? "₺2,500 per hour" : ENGLISH[t]!);
  assert.equal(await translate(claude(wrong)), "failed");
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1]!.texts, ["Saat başı ₺1.500"]);
  assert.match(calls[1]!.content, /numbers must be exactly/);
  const row = rows[0]!;
  assert.equal(row.status, "FAILED");
  assert.equal(row.lastError, "CHECK:NUMBERS");
  assert.equal(row.title, ENGLISH[TITLE], "the rest is still used");
  assert.equal(src.applyToBoat(boat, fieldsNow()).structuredRules!.fuel_cost, "Saat başı ₺1.500");

  // The next try only asks for what is missing.
  row.nextAttemptAt = new Date(0);
  assert.deepEqual(await service.sweepTranslations(5, log, { client: claude() }), { tried: 1, ready: 1 });
  assert.deepEqual(calls[2]!.texts, ["Saat başı ₺1.500"]);
});

test("search texts may not invent numbers", async () => {
  assert.equal(await translate(claude(undefined, { title: "Gulet for 99 guests", description: "Up to 12 guests in Göcek, a calm day at sea with the crew." })), "failed");
  assert.equal(rows[0]!.lastError, "CHECK:META");
  assert.equal(fieldsNow()["meta.title"], undefined);
  assert.ok(fieldsNow()["meta.description"]);
});

test("an outage is retried later and not forever", async () => {
  const down = { messages: { parse: async () => Promise.reject(new Error("overloaded")) } } as unknown as Anthropic;
  assert.equal(await translate(down), "failed");
  assert.equal(rows[0]!.lastError, "REQUEST_FAILED");
  assert.ok(rows[0]!.nextAttemptAt!.getTime() > Date.now());
  assert.equal(rows[0]!.title, null);
  assert.equal((await service.readTranslations("BOAT", ["boat-1"], "en")).size, 0);
  assert.equal((await service.sweepTranslations(5, log, { client: claude() })).tried, 0, "not due yet");
  Object.assign(rows[0]!, { nextAttemptAt: new Date(0), attempts: 5 });
  assert.equal((await service.sweepTranslations(5, log, { client: claude() })).tried, 0, "given up");
});

test("two runs never translate the same listing at once; a cut-off run is taken over", async () => {
  await translate();
  boat.title = "Yeni başlık burada";
  Object.assign(rows[0]!, { status: "RUNNING", startedAt: new Date() });
  assert.equal(await translate(), "busy");
  rows[0]!.startedAt = new Date(Date.now() - 10 * 60_000);
  assert.equal(await translate(), "ready");
});

test("the team's correction is never overwritten, and can be handed back", async () => {
  await translate();
  await service.saveTranslation(BOAT, "en", { title: "My own title", "meta.title": "My search title" });
  assert.equal(rows[0]!.title, "My own title");
  boat.title = "Bambaşka bir başlık";
  boat.description = `${DESCRIPTION} Yeni cümle.`;
  await translate();
  assert.deepEqual(calls[1]!.texts, [boat.description]);
  assert.equal(fieldsNow().title!.text, "My own title");
  assert.equal(fieldsNow()["meta.title"]!.text, "My search title");
  const view = await service.getTranslationView(BOAT, "en");
  const title = view.fields.find((f) => f.key === "title")!;
  assert.deepEqual([title.manual, title.outdated, title.source], [true, true, "Bambaşka bir başlık"]);

  await service.saveTranslation(BOAT, "en", { title: null });
  await translate();
  assert.equal(fieldsNow().title!.text, "EN Bambaşka bir başlık");
  await assert.rejects(service.saveTranslation(BOAT, "en", { "t:unknown": "x" }), /değişti/);
  await assert.rejects(service.saveTranslation(BOAT, "en", { title: "x".repeat(121) }), /120/);
});

test("a save made while Claude answers is not lost", async () => {
  await translate();
  boat.title = "Yeni başlık burada";
  let saved = false;
  const slow: Answer = (t) => {
    if (!saved) {
      saved = true;
      Object.assign(rows[0]!.fields, { title: { text: "Team title", source: "x", manual: true } });
    }
    return ENGLISH[t] ?? `EN ${t}`;
  };
  await translate(claude(slow));
  assert.equal(fieldsNow().title!.text, "Team title");
});

test("editing: one translation after the saves stop, none for a listing never translated", async () => {
  service.translateChanged(BOAT, log, 20);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(rows.length, 0);

  await translate();
  for (let i = 0; i < 3; i++) service.translateChanged(BOAT, log, 30);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(rows[0]!.status, "PENDING");
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(rows[0]!.status, "READY");
});

test("experiences: lists line by line, addresses stay Turkish", async () => {
  const e = {
    title: "Kaş'ta dalış",
    shortDescription: "İlk dalışını yap.",
    fullDescription: "2 saat sürer.",
    highlights: ["Batık gemi", "Kaplumbağalar"],
    included: ["Yakıt"],
    notIncluded: [],
    notAllowed: [],
    toBring: ["Havlu"],
    knowBeforeYouGo: [],
    requiredEquipment: [],
    accessibilityInfo: null,
    cancellationPolicyText: null,
    pickupAreas: null,
    seasonalPricingRules: [{ id: "s", label: "Yaz", price: 1, startDate: "", endDate: "" }],
    category: "DIVING",
    meetingPoint: "Kaş Marina, Kaş",
  } as unknown as ExperienceDTO;
  const source = src.experienceSource(e);
  assert.ok(!source.fields.some((f) => f.text.includes("Marina")));
  const stored = Object.fromEntries(source.fields.map((f) => [f.key, { text: `EN ${f.text}`, source: f.hash }]));
  assert.equal(src.usableTitle(source, stored), "EN Kaş'ta dalış");
  assert.equal(src.usableTitle(source, { title: stored.title! }), null);
  const out = src.applyToExperience(e, stored);
  assert.deepEqual(out.highlights, ["EN Batık gemi", "EN Kaplumbağalar"]);
  assert.equal(out.seasonalPricingRules[0]!.label, "EN Yaz");
  assert.equal(out.meetingPoint, "Kaş Marina, Kaş");
});

test("public pages open without the table", async () => {
  stub(db.prisma.listingTranslation).findMany = async () => Promise.reject(new Error("relation does not exist"));
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.equal((await service.readTranslations("BOAT", ["boat-1"], "en")).size, 0);
    assert.equal((await service.readTranslatedTitles("BOAT", ["boat-1"])).size, 0);
  } finally {
    console.error = quiet;
  }
});

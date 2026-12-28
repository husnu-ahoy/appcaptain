import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { ISTANBUL_HARBOURS } from "@ahoy/shared";

/** "… çevresinde gezilecek yerler": the list around a harbour, the checks and the Claude request (a fake client). */

const { surroundingsOf } = await import("../src/modules/tour-places/places.ts");
const { tourTextProblem, writeTourText, TOUR_PLACES_MODEL } = await import("../src/modules/tour-places/tour-places.claude.ts");
const { plainTourText } = await import("../src/modules/tour-places/tour-places.service.ts");

const ortakoy = surroundingsOf(41.0473, 29.0256, "ortakoy")!;
const GOOD = {
  tr: "Ortaköy Camii, Beylerbeyi Sarayı ve Kız Kulesi hemen yakında; Boğaz'dan geçerken Dolmabahçe Sarayı'nı da görebilirsin.",
  en: "Ortaköy Mosque, Beylerbeyi Palace and the Maiden's Tower are close by, and you can see Dolmabahçe Palace from the water.",
};

function fakeClient(...answers: Array<{ tr: string; en: string } | null>) {
  const calls: Array<{ messages: Array<{ content: string }>; model: string }> = [];
  const parse = async (body: (typeof calls)[number]) => {
    calls.push(body);
    return { stop_reason: "end_turn", parsed_output: answers[calls.length - 1] ?? null, usage: { input_tokens: 700, output_tokens: 90 } };
  };
  return { client: { messages: { parse } } as unknown as Anthropic, calls };
}

test("every harbour but the far one has places around it, none named after itself", () => {
  for (const h of ISTANBUL_HARBOURS) {
    const area = surroundingsOf(h.latitude, h.longitude, h.slug);
    if (h.slug === "buyukcekmece") assert.equal(area, null);
    else {
      assert.ok(area && area.places.length >= 2, h.slug);
      assert.equal(area.from, h.name);
      assert.ok(area.places.every((p) => p.tr !== h.name && p.tr !== `${h.name} Koyu`), h.slug);
    }
  }
});

test("the coast is named by where the boat is, inland and unknown points say nothing", () => {
  assert.equal(surroundingsOf(38.323, 26.303)?.from, "Çeşme");
  assert.equal(surroundingsOf(36.752, 28.941)?.places[0]?.tr, "Göcek Adası");
  assert.equal(surroundingsOf(39.93, 32.86), null);
  assert.equal(surroundingsOf(NaN, 29), null);
});

test("the plain sentence has the three nearest places", () => {
  assert.equal(plainTourText(ortakoy, "tr"), "Ortaköy Camii, Çırağan Sarayı ve Beylerbeyi Sarayı kalkış noktasına yakın.");
  assert.equal(plainTourText(ortakoy, "en"), "Ortaköy Mosque, Çırağan Palace and Beylerbeyi Palace are close to the departure point.");
});

test("checks: a place that is not on the list, numbers, links and praise marks are refused", () => {
  assert.equal(tourTextProblem(GOOD.tr, "tr", ortakoy), null);
  assert.equal(tourTextProblem(GOOD.en, "en", ortakoy), null);
  assert.equal(tourTextProblem("Ortaköy Camii, Kız Kulesi ve Büyükada yakınında.", "tr", ortakoy), "UNKNOWN_NAME");
  assert.equal(tourTextProblem("Büyükada, Ortaköy Camii ve Kız Kulesi yakınında.", "tr", ortakoy), "UNKNOWN_NAME");
  assert.equal(tourTextProblem("Kız Kulesi ve Ortaköy Camii 10 dakika uzakta.", "tr", ortakoy), "CHARACTERS");
  assert.equal(tourTextProblem("Kız Kulesi ve Ortaköy Camii seni bekliyor!", "tr", ortakoy), "CHARACTERS");
  assert.equal(tourTextProblem("Kız Kulesi yakınında, denizden görebilirsin.", "tr", ortakoy), "TOO_FEW_PLACES");
  assert.equal(tourTextProblem("", "tr", ortakoy), "EMPTY");
});

test("Claude gets only the departure point, the boat type and our list", async () => {
  const { client, calls } = fakeClient(GOOD);
  const result = await writeTourText(ortakoy, { boatType: "Motoryat", subject: "boat-1", client });
  assert.deepEqual(result, { ...GOOD, inputTokens: 700, outputTokens: 90 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.model, TOUR_PLACES_MODEL);
  assert.match(calls[0]!.messages[0]!.content, /^Kalkış: Ortaköy\n\nTekne: Motoryat\n\n<yerler>\nOrtaköy Camii \(en: Ortaköy Mosque\)/);
  assert.doesNotMatch(JSON.stringify(calls[0]), /boat-1/);
});

test("a refused text is asked for once more with the reason, then dropped", async () => {
  const bad = { ...GOOD, tr: "Ortaköy Camii, Kız Kulesi ve Büyükada yakınında." };
  const second = fakeClient(bad, GOOD);
  assert.equal("tr" in (await writeTourText(ortakoy, { boatType: null, subject: "b", client: second.client })), true);
  assert.match(second.calls[1]!.messages[0]!.content, /listede olmayan bir özel ad vardı/);
  const never = fakeClient(bad, bad, GOOD);
  assert.deepEqual(await writeTourText(ortakoy, { boatType: null, subject: "b", client: never.client }), { problem: "UNKNOWN_NAME" });
  assert.equal(never.calls.length, 2);
});

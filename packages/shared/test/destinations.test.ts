import { test } from "node:test";
import assert from "node:assert/strict";
import { destinationInputSchema, destinationTexts, slugifyDestination } from "../src/destinations.ts";

const base = {
  slug: "bodrum",
  kind: "DISTRICT" as const,
  centerLat: 37.035,
  centerLng: 27.4,
  radiusKm: 20,
  content: { tr: { name: "Bodrum" } },
};

test("slugs are Turkish-aware and URL-safe", () => {
  assert.equal(slugifyDestination("Çeşme"), "cesme");
  assert.equal(slugifyDestination("Göcek Koyları"), "gocek-koylari");
  assert.equal(slugifyDestination("  İSTANBUL  "), "istanbul");
  assert.equal(slugifyDestination("Kaş / Kekova (Üçağız)"), "kas-kekova-ucagiz");
  assert.equal(slugifyDestination("Arnavutköy -- Boğaz"), "arnavutkoy-bogaz");
  assert.equal(slugifyDestination("x".repeat(100)).length, 80);
});

test("a circle or a drawn area is required, and either is enough", () => {
  assert.equal(destinationInputSchema.safeParse(base).success, true);
  const drawn = {
    ...base,
    radiusKm: null,
    areaGeojson: { type: "Polygon", coordinates: [[[27.2, 36.9], [27.6, 36.9], [27.6, 37.2], [27.2, 36.9]]] },
  };
  assert.equal(destinationInputSchema.safeParse(drawn).success, true);
  const none = destinationInputSchema.safeParse({ ...base, radiusKm: null });
  assert.equal(none.success, false);
  assert.equal(none.error?.issues[0]?.path.join("."), "radiusKm");
});

test("bad slugs, areas and texts are refused with the field to fix", () => {
  const issue = (input: object) => destinationInputSchema.safeParse(input).error?.issues[0]?.path.join(".");
  assert.equal(issue({ ...base, slug: "Bodrum Marina" }), "slug");
  assert.equal(issue({ ...base, slug: "bodrum--marina" }), "slug");
  assert.equal(issue({ ...base, radiusKm: 0 }), "radiusKm");
  assert.equal(issue({ ...base, radiusKm: 301 }), "radiusKm");
  assert.equal(issue({ ...base, centerLat: 95 }), "centerLat");
  assert.equal(issue({ ...base, content: { tr: { name: "B" } } }), "content.tr.name");
  assert.equal(issue({ ...base, content: { tr: { name: "Bodrum", seoTitle: "x".repeat(71) } } }), "content.tr.seoTitle");
  const open = { type: "Polygon", coordinates: [[[27.2, 36.9], [27.6, 36.9], [27.6, 37.2], [27.3, 37.0]]] };
  assert.equal(issue({ ...base, radiusKm: null, areaGeojson: open }), "areaGeojson.coordinates.0");
  const huge = { type: "Polygon", coordinates: [Array.from({ length: 5001 }, (_, i) => (i === 5000 ? [27, 37] : [27 + i / 1e5, 37]))] };
  assert.equal(issue({ ...base, radiusKm: null, areaGeojson: huge }), "areaGeojson");
});

test("empty optional texts are dropped, not stored as empty strings", () => {
  const parsed = destinationInputSchema.parse({ ...base, content: { tr: { name: " Bodrum ", intro: "  ", seoTitle: "" } } });
  assert.equal(JSON.stringify(parsed.content), '{"tr":{"name":"Bodrum"}}', "what is saved has no empty strings");
});

test("page texts fall back to sensible defaults", () => {
  const t = destinationTexts({ tr: { name: "Göcek", intro: "Koylarıyla ünlü." } });
  assert.equal(t.title, "Göcek tekne kiralama");
  assert.equal(t.seoTitle, "Göcek Tekne Kiralama | Ahoy");
  assert.equal(t.seoDescription, "Koylarıyla ünlü.");
  const bare = destinationTexts({ tr: { name: "Kaş" } });
  assert.match(bare.seoDescription, /^Kaş çevresinden kalkan tekneleri/);
  assert.equal(destinationTexts({ tr: { name: "Bodrum" }, en: { name: "Bodrum EN" } }, "en").name, "Bodrum EN");
  assert.equal(destinationTexts({ tr: { name: "Bodrum" } }, "en").name, "Bodrum", "missing English falls back to Turkish");
  assert.equal(destinationTexts(null).name, "Destinasyon");
});

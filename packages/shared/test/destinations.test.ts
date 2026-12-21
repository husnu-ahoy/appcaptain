import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ablativeSuffixForNumber,
  destinationInputSchema,
  destinationTexts,
  parseDestinationBody,
  slugifyDestination,
  turkishCase,
} from "../src/destinations.ts";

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
  assert.equal(t.seoTitle, "Göcek Tekne Kiralama | AhoyBoat");
  assert.equal(t.seoDescription, "Koylarıyla ünlü.");
  const bare = destinationTexts({ tr: { name: "Kaş" } });
  assert.match(bare.seoDescription, /^Kaş çevresinden kalkan tekneleri/);
  assert.equal(destinationTexts({ tr: { name: "Bodrum" }, en: { name: "Bodrum EN" } }, "en").name, "Bodrum EN");
  assert.equal(destinationTexts({ tr: { name: "Bodrum" } }, "en").name, "Bodrum", "missing English falls back to Turkish");
  assert.equal(destinationTexts(null).name, "Destinasyon");
});

test("questions and answers are validated, and an empty list is not stored", () => {
  const faq = [{ q: "Teknede yüzebilir miyim?", a: "Boğaz'da akıntı güçlü; yüzme molasını kaptanla planla." }];
  const parsed = destinationInputSchema.parse({ ...base, content: { tr: { name: "Bodrum", faq } } });
  assert.deepEqual(parsed.content.tr.faq, faq);
  const empty = destinationInputSchema.parse({ ...base, content: { tr: { name: "Bodrum", faq: [] } } });
  assert.equal(JSON.stringify(empty.content), '{"tr":{"name":"Bodrum"}}');
  const issue = (tr: object) => destinationInputSchema.safeParse({ ...base, content: { tr: { name: "Bodrum", ...tr } } }).error?.issues[0]?.path.join(".");
  assert.equal(issue({ faq: [{ q: "Ne?", a: "Kısa ama yeterli bir cevap." }] }), "content.tr.faq.0.q");
  assert.equal(issue({ faq: [{ q: "Uzunca bir soru metni", a: "" }] }), "content.tr.faq.0.a");
  assert.equal(issue({ faq: Array.from({ length: 11 }, () => faq[0]) }), "content.tr.faq");
});

test("names get the right Turkish case endings, with hand-set exceptions", () => {
  assert.equal(turkishCase("Kandilli", "locative"), "Kandilli'de");
  assert.equal(turkishCase("Kandilli", "ablative"), "Kandilli'den");
  assert.equal(turkishCase("Bebek", "locative"), "Bebek'te");
  assert.equal(turkishCase("Bebek", "ablative"), "Bebek'ten");
  assert.equal(turkishCase("Üsküdar", "ablative"), "Üsküdar'dan");
  assert.equal(turkishCase("Kalamış", "locative"), "Kalamış'ta");
  assert.equal(turkishCase("Karaköy", "ablative"), "Karaköy'den");
  assert.equal(turkishCase("Kuruçeşme", "locative"), "Kuruçeşme'de");
  const t = destinationTexts({ tr: { name: "Eminönü", nameIn: "Eminönü'nde", nameFrom: "Eminönü'nden" } });
  assert.equal(t.nameIn, "Eminönü'nde");
  assert.equal(t.nameFrom, "Eminönü'nden");
  assert.equal(destinationTexts({ tr: { name: "Kuleli" } }).nameFrom, "Kuleli'den");
  assert.equal(destinationTexts({ tr: { name: "Kuleli" }, en: { name: "Kuleli" } }, "en").nameIn, "in Kuleli");
});

test("the ablative after a number follows how the number is read", () => {
  const cases: [number, string][] = [
    [950, "den"], [1240, "tan"], [1230, "dan"], [3, "ten"], [6, "dan"], [9, "dan"], [10, "dan"], [20, "den"],
    [60, "tan"], [70, "ten"], [80, "den"], [90, "dan"], [1500, "den"], [15000, "den"], [2_000_000, "dan"], [0, "dan"],
  ];
  for (const [n, want] of cases) assert.equal(ablativeSuffixForNumber(n), want, String(n));
});

test("the long text: headings, lists and paragraphs, and old texts unchanged", () => {
  const blocks = parseDestinationBody(
    "## Kandilli'den rotalar\nGiriş cümlesi\nikinci satır.\n\n- Kuzeye: iki hisar.\n- Güneye: köprü.\n\n### Saatlik\nKısa tur. ##\n\n# tek kare başlık değil\n<b>html</b> metin kalır"
  );
  assert.deepEqual(blocks, [
    { type: "h2", text: "Kandilli'den rotalar" },
    { type: "p", text: "Giriş cümlesi ikinci satır." },
    { type: "ul", items: ["Kuzeye: iki hisar.", "Güneye: köprü."] },
    { type: "h3", text: "Saatlik" },
    { type: "p", text: "Kısa tur. ##" },
    { type: "p", text: "# tek kare başlık değil <b>html</b> metin kalır" },
  ]);
  assert.deepEqual(parseDestinationBody("Bir.\n\nİki.\r\n\r\nÜç."), [
    { type: "p", text: "Bir." },
    { type: "p", text: "İki." },
    { type: "p", text: "Üç." },
  ]);
  assert.deepEqual(parseDestinationBody(null), []);
});

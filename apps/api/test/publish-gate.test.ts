import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

/**
 * Title and description of a listing: no way out of AhoyBoat in them, at
 * publishing and at every save (edits to a published listing are public at once).
 */

const db = await import("@ahoy/database");
const { assertListingTextClean, listingTextLeaks } = await import("../src/lib/publish-gate.ts");
const service = await import("../src/modules/boat-onboarding/services/onboarding.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

test("ordinary listing texts pass: sizes, years, engines, prices, hours", () => {
  const fine = [
    "Boğaz'da 12 kişilik motoryat: Boğaz Yıldızı",
    "17 metre, 2015 model, 2023 yenilendi. 2 x 800 HP motor, 4.8 m genişlik, 12 kişi kapasite, 2 tuvalet.",
    "4 saatlik Boğaz turu 9.500 TL, 6 saat 13.500 TL. Kuruçeşme'den 10:00, 14:00 ve 19:30 kalkışları var.",
    "Bluetooth müzik sistemi, WiFi, USB şarj, 220 V priz. 1 Mayıs - 31 Ekim arası her gün.",
    "Göcek 12 Adalar turu; Tersane, Yassıca ve Bedri Rahmi koyları. Tamam. Site koyunda öğle molası.",
  ];
  for (const text of fine) assert.equal(listingTextLeaks([text]), false, text);
  assert.doesNotThrow(() => assertListingTextClean(fine));
});

test("a phone, an address, a link, an account or an IBAN in the text is refused", () => {
  const leaks = [
    "Rezervasyon: 0532 123 45 67",
    "Bilgi için sıfır beş otuz iki yüz yirmi üç kırk beş altmış yedi",
    "info@maviruya.com adresine yazın",
    "www.maviruya.com.tr",
    "Instagram: @mavi.ruya.tekne",
    "WhatsApp hattımızdan yazabilirsiniz",
    "Kapora için TR33 0006 1005 1978 6457 8413 26",
  ];
  for (const text of leaks) {
    assert.equal(listingTextLeaks(["Mavi Rüya", text]), true, text);
    assert.throws(() => assertListingTextClean(["Mavi Rüya", text]), (e: { statusCode: number; code: string }) => e.statusCode === 422 && e.code === "LISTING_TEXT_HAS_CONTACT");
  }
});

let saved: Array<{ title: string; description: string }>;
beforeEach(() => {
  saved = [];
  const repo = stub(db.boatRepository);
  repo.setDescriptionRules = async (...args: never[]) => void saved.push(args[1] as (typeof saved)[number]);
  repo.getCompletedSteps = async () => [];
  repo.updateProgress = async () => undefined;
  repo.getState = async () => ({ id: "b1", structuredRules: {}, progress: { completedSteps: [] }, photos: [], pricing: [], documents: [], features: [], listingModelKeys: [] });
});

test("saving the description step refuses the text before anything is written", async () => {
  const save = (description: string) => service.updateDescriptionRules("b1", { title: "Mavi Rüya", description, fieldValues: {} } as never);
  await assert.rejects(save("Hemen arayın: 0532 123 45 67"), (e: { code: string }) => e.code === "LISTING_TEXT_HAS_CONTACT");
  assert.equal(saved.length, 0);
  await save("12 kişilik, 2015 model motoryat. 4 saat 9.500 TL.").catch(() => undefined);
  assert.equal(saved.length, 1, "a clean text is written");
});

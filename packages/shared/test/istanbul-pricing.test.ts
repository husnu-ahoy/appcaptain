import assert from "node:assert/strict";
import test from "node:test";
import {
  brandModelText,
  hourlyRentalTotal,
  istanbulCancellationText,
  istanbulHourPriceList,
  istanbulProfilePatchSchema,
  istanbulDocumentLabel,
  istanbulServiceFee,
  serializeIstanbulProfile,
  toBoatDetailViewModel,
  type IstanbulProfile,
  type SerializedBoatDTO,
} from "../src/index";

const rulesOf = (profile: IstanbulProfile, extra: Record<string, string> = {}) => ({
  market: "istanbul",
  istanbul_profile: serializeIstanbulProfile(profile),
  ...extra,
});

test("süre fiyatı varsa o, yoksa saat × saatlik fiyat", () => {
  const prices = { "2": 9000, "4": 16000 };
  assert.equal(hourlyRentalTotal(2, 5000, prices), 9000);
  assert.equal(hourlyRentalTotal(3, 5000, prices), 15000);
  assert.equal(hourlyRentalTotal(4, 5000, prices), 16000);
  assert.equal(hourlyRentalTotal(1, 5000, prices), 5000);
  assert.equal(hourlyRentalTotal(3, 5000), 15000);
});

test("7 saatten uzun turda 7 saat fiyatı + kalan saatler", () => {
  assert.equal(hourlyRentalTotal(7, 5000, { "7": 28000 }), 28000);
  assert.equal(hourlyRentalTotal(9, 5000, { "7": 28000 }), 38000);
  assert.equal(hourlyRentalTotal(9, 5000, { "6": 25000 }), 45000);
});

test("en kısa turdan kısa süreler misafire gösterilmez; genel ilanda liste boştur", () => {
  const profile: IstanbulProfile = {
    schedule: { startTime: "09:00", endTime: "23:00", minHours: 3 },
    pricing: { hourPrices: { "2": 9000, "3": 13000, "7": 28000 } },
  };
  assert.deepEqual(istanbulHourPriceList(rulesOf(profile)), [
    { hours: 3, price: 13000 },
    { hours: 7, price: 28000 },
  ]);
  assert.deepEqual(istanbulHourPriceList({ ...rulesOf(profile), market: "coastal" }), []);
});

test("servis ücreti yalnız var / yok; eski tutarlı kayıt da okunur", () => {
  assert.equal(istanbulServiceFee(rulesOf({})), null);
  assert.equal(istanbulServiceFee(rulesOf({ pricing: { serviceFee: { charged: false } } })), false);
  assert.equal(istanbulServiceFee(rulesOf({ pricing: { serviceFee: { charged: true } } })), true);
  const old = { market: "istanbul", istanbul_profile: '{"pricing":{"serviceFee":{"charged":true,"amount":250,"unit":"person"}}}' };
  assert.equal(istanbulServiceFee(old), true);
});

test("belge adları yalnız İstanbul teknelerinde değişir", () => {
  const ist = { market: "istanbul" };
  assert.equal(istanbulDocumentLabel(ist, "certificate_of_insurance"), "Yolcu sigortası");
  assert.equal(istanbulDocumentLabel(ist, "certificate_of_ownership"), "Denize elverişlilik belgesi");
  assert.equal(istanbulDocumentLabel(ist, "captain_license"), null);
  assert.equal(istanbulDocumentLabel({}, "certificate_of_insurance"), null);
});

test("kayıt isteği sıfır ya da eksi süre fiyatını reddeder", () => {
  const ok = (hourPrices: object) => istanbulProfilePatchSchema.safeParse({ pricing: { hourPrices } }).success;
  assert.ok(ok({ "2": 9000 }));
  assert.ok(ok({}));
  assert.ok(!ok({ "2": 0 }));
  assert.ok(!ok({ "2": -5 }));
});

test("İstanbul iptal koşulu 1 / 3 / 7 gün, kısmi iade yok; genel ilanda metin yok", () => {
  assert.match(istanbulCancellationText("flexible") ?? "", /1 gün öncesine.*iade yapılmaz/);
  assert.match(istanbulCancellationText("moderate") ?? "", /3 gün öncesine/);
  assert.match(istanbulCancellationText("strict") ?? "", /7 gün öncesine/);
  assert.equal(istanbulCancellationText("esnek"), null);

  const boat = (rules: Record<string, string>) =>
    ({ photos: [], features: [], amenities: [], pricing: [], documents: [], structuredRules: rules }) as unknown as SerializedBoatDTO;
  assert.match(toBoatDetailViewModel(boat(rulesOf({}, { cancellation_policy: "strict" }))).cancellationText ?? "", /7 gün/);
  assert.equal(toBoatDetailViewModel(boat({ cancellation_policy: "strict" })).cancellationText, null);
});

test("özel yapım marka ve model tek kez yazılır", () => {
  assert.equal(brandModelText("Özel yapım", "Özel yapım tekne"), "Özel yapım tekne");
  assert.equal(brandModelText("Azimut", "46"), "Azimut 46");
  assert.equal(brandModelText(null, null), null);
});

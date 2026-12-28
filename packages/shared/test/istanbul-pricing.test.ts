import assert from "node:assert/strict";
import test from "node:test";
import {
  brandModelText,
  hourlyRentalTotal,
  istanbulCancellationText,
  istanbulHourPriceList,
  istanbulProfilePatchSchema,
  istanbulDocumentLabel,
  FUEL_EXCLUDED_NOTE,
  formatFuelFee,
  istanbulServiceFee,
  istanbulServiceFeeText,
  cancellationTerms,
  offerCost,
  offerPeople,
  istanbulBookableOffers,
  SERVICE_FEE_OFFER_ID,
  parseFuelFee,
  readFuelMode,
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

test("servis ücreti: tutarıyla, tutarsız eski kayıt ve hiç yok", () => {
  assert.equal(istanbulServiceFee(rulesOf({})), null);
  assert.deepEqual(istanbulServiceFee(rulesOf({ pricing: { serviceFee: { charged: false, amount: null } } })), { charged: false, amount: null, unit: "booking" });
  // 23-27 Aralık arasında yalnız var / yok saklanıyordu.
  const old = istanbulServiceFee({ market: "istanbul", istanbul_profile: '{"pricing":{"serviceFee":{"charged":true}}}' });
  assert.deepEqual(old, { charged: true, amount: null, unit: "booking" });
  assert.equal(istanbulServiceFeeText(old), null);
  const fee = istanbulServiceFee(rulesOf({ pricing: { serviceFee: { charged: true, amount: 1250, unit: "person" } } }));
  assert.equal(istanbulServiceFeeText(fee), "₺1.250 kişi başı");
});

test("servis ücreti ekstraların başında seçilir; tutarı yazılmamışsa seçenek olmaz", () => {
  const extras = [{ id: "x1", name: "Kemancı", description: "", price: 3000, unit: "hour" as const }];
  const ids = (serviceFee?: { charged: boolean; amount: number | null; unit?: "person" | "booking" }) => istanbulBookableOffers({ extras, pricing: { serviceFee } }).map((o) => o.id);
  assert.deepEqual(ids({ charged: true, amount: 250, unit: "person" }), [SERVICE_FEE_OFFER_ID, "x1"]);
  assert.deepEqual(ids({ charged: true, amount: null }), ["x1"]);
  assert.deepEqual(ids({ charged: false, amount: null }), ["x1"]);
  assert.deepEqual(ids(), ["x1"]);
  const [fee] = istanbulBookableOffers({ pricing: { serviceFee: { charged: true, amount: 250, unit: "person" } } });
  assert.equal(offerCost(fee!, offerPeople(fee!, 7), 4), 1750);
});

test("yakıt ücreti yazıldığı gibi geri okunur; serbest metin tutar sayılmaz", () => {
  for (const [amount, unit, text] of [[1500, "hour", "Saat başı ₺1.500"], [12000, "tour", "Tur başı ₺12.000"], [900, "hour", "Saat başı ₺900"]] as const) {
    assert.equal(formatFuelFee(amount, unit), text);
    assert.deepEqual(parseFuelFee(text), { amount, unit });
    assert.equal(readFuelMode(text, false), "priced");
  }
  assert.equal(formatFuelFee(0, "hour"), FUEL_EXCLUDED_NOTE);
  for (const text of [FUEL_EXCLUDED_NOTE, "Saatte 40 litre", "", null]) assert.equal(parseFuelFee(text), null);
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

test("İstanbul iptal koşulu 1 / 3 / 7 gün, kısmi iade yok; genel ilanda 1 / 5 / 14 gün", () => {
  assert.match(istanbulCancellationText("flexible") ?? "", /1 gün öncesine.*iade yapılmaz/);
  assert.match(istanbulCancellationText("moderate") ?? "", /3 gün öncesine/);
  assert.match(istanbulCancellationText("strict") ?? "", /7 gün öncesine/);
  assert.equal(istanbulCancellationText("esnek"), null);

  const boat = (rules: Record<string, string>) =>
    ({ photos: [], features: [], amenities: [], pricing: [], documents: [], structuredRules: rules }) as unknown as SerializedBoatDTO;
  assert.match(toBoatDetailViewModel(boat(rulesOf({}, { cancellation_policy: "strict" }))).cancellationText ?? "", /7 gün/);
  assert.match(toBoatDetailViewModel(boat({ cancellation_policy: "strict" })).cancellationText ?? "", /14 gün öncesine.*iade yapılmaz/);
  assert.match(toBoatDetailViewModel(boat({ cancellation_policy: "moderate" })).cancellationText ?? "", /5 gün öncesine.*%50/);
  assert.equal(toBoatDetailViewModel(boat(rulesOf({}, { cancellation_policy: "moderate" }))).cancellationLabel, "3 gün öncesine kadar ücretsiz iptal");
  // Kaptanın gördüğü adlar misafire hiç yazılmaz; bilinmeyen değer de.
  assert.equal(cancellationTerms({ cancellation_policy: "constructor" }), null);
  assert.equal(toBoatDetailViewModel(boat({ cancellation_policy: "Orta" })).cancellationLabel, null);
});

test("özel yapım marka ve model tek kez yazılır", () => {
  assert.equal(brandModelText("Özel yapım", "Özel yapım tekne"), "Özel yapım tekne");
  assert.equal(brandModelText("Azimut", "46"), "Azimut 46");
  assert.equal(brandModelText(null, null), null);
});

test("menü adedi: 7 misafirin 4'üne tavuk, 3'üne et; sayı yazılmazsa herkese", () => {
  const chicken = { id: "m1", price: 900, unit: "person" as const };
  const beef = { id: "m2", price: 1400, unit: "person" as const };
  const counts = { m1: 4, m2: 3, e1: 5 };
  assert.equal(offerCost(chicken, offerPeople(chicken, 7, counts), 3), 3600);
  assert.equal(offerCost(beef, offerPeople(beef, 7, counts), 3), 4200);
  assert.equal(offerPeople(chicken, 7), 7);
  assert.equal(offerPeople(chicken, 3, counts), 3, "misafirden fazla olamaz");
  for (const bad of [0, -2, 1.5, NaN]) assert.equal(offerPeople(chicken, 7, { m1: bad }), 7);
  assert.equal(offerPeople({ id: "constructor", unit: "person" }, 7, {}), 7);
  assert.equal(offerCost({ price: 1500, unit: "booking" }, offerPeople({ id: "e1", unit: "booking" }, 7, counts), 3), 1500);
});

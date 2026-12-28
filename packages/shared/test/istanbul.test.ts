import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ISTANBUL_CONDITIONS,
  ISTANBUL_HARBOURS,
  ISTANBUL_PROFILE_KEY,
  ISTANBUL_PROFILE_OWNED_RULE_KEYS,
  createBoatSchema,
  getIstanbulHarbour,
  isIstanbulBoat,
  isIstanbulConditionsAnswered,
  isIstanbulPaymentAnswered,
  istanbulConditionLines,
  winterReady,
  istanbulProfilePatchSchema,
  istanbulProfileSchema,
  istanbulWorkingHours,
  minRentalHours,
  missingIstanbulSections,
  readBoatMarket,
  readIstanbulProfile,
  serializeIstanbulProfile,
} from "../src/istanbul.ts";
import { buildValidationErrorResponse, validationSummary } from "../src/validation/error-format.ts";

test("harbours have unique slugs and sit inside Istanbul", () => {
  const slugs = ISTANBUL_HARBOURS.map((h) => h.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const h of ISTANBUL_HARBOURS) {
    assert.match(h.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(h.latitude > 40.7 && h.latitude < 41.4, `${h.slug} latitude`);
    assert.ok(h.longitude > 28.4 && h.longitude < 29.5, `${h.slug} longitude`);
  }
  assert.equal(getIstanbulHarbour("bebek")?.name, "Bebek");
  assert.equal(getIstanbulHarbour("bodrum"), undefined);
});

test("the market is read only from a known value", () => {
  assert.equal(readBoatMarket({ market: "istanbul" }), "istanbul");
  assert.equal(readBoatMarket({ market: "coastal" }), "coastal");
  assert.equal(readBoatMarket({ market: "mars" }), null);
  assert.equal(readBoatMarket(null), null);
  assert.ok(isIstanbulBoat({ market: "istanbul" }));
  assert.ok(!isIstanbulBoat({ market: "coastal" }));
  assert.ok(!isIstanbulBoat({}), "a boat from before the question keeps the general flow");
});

test("creating a boat accepts no body, a known market, nothing else", () => {
  assert.deepEqual(createBoatSchema.parse({}), {});
  assert.equal(createBoatSchema.parse({ market: "istanbul" }).market, "istanbul");
  assert.ok(!createBoatSchema.safeParse({ market: "antalya" }).success);
});

test("profile sections validate on their own", () => {
  assert.ok(istanbulProfileSchema.safeParse({}).success);
  assert.ok(istanbulProfileSchema.safeParse({ ports: ["bebek", "kuleli"] }).success);
  assert.ok(!istanbulProfileSchema.safeParse({ ports: [] }).success, "at least one port");
  assert.ok(!istanbulProfileSchema.safeParse({ ports: ["gocek"] }).success, "unknown port");
  assert.ok(
    istanbulProfileSchema.safeParse({ schedule: { startTime: "09:00", endTime: "02:00", minHours: 2, specialDayMinHours: null } }).success
  );
  assert.ok(!istanbulProfileSchema.safeParse({ schedule: { startTime: "9", endTime: "23:00", minHours: 2 } }).success);
  assert.ok(!istanbulProfileSchema.safeParse({ schedule: { startTime: "09:00", endTime: "23:00", minHours: 0 } }).success);
  assert.ok(!istanbulProfileSchema.safeParse({ conditions: { alcohol: "maybe" } }).success);
  assert.ok(istanbulProfileSchema.safeParse({ payment: { remainingMethods: [] } }).success, "full payment: nothing paid on board");
  assert.ok(!istanbulProfileSchema.safeParse({ payment: { remainingMethods: ["cheque"] } }).success);
  assert.ok(!istanbulProfileSchema.safeParse({ menus: [{ id: "a", name: "Balık menü", price: -1, unit: "person" }] }).success);
});

test("a stored profile round-trips; a broken one reads as empty", () => {
  const profile = istanbulProfileSchema.parse({
    ports: ["bebek"],
    menus: [{ id: "m1", name: "Balık menü", price: 2500, unit: "person" }],
  });
  const rules = { [ISTANBUL_PROFILE_KEY]: serializeIstanbulProfile(profile) };
  assert.deepEqual(readIstanbulProfile(rules), profile);
  assert.deepEqual(readIstanbulProfile({ [ISTANBUL_PROFILE_KEY]: "{not json" }), {});
  assert.deepEqual(readIstanbulProfile({ [ISTANBUL_PROFILE_KEY]: '{"ports":["nowhere"]}' }), {});
  assert.deepEqual(readIstanbulProfile({}), {});
  assert.deepEqual(readIstanbulProfile(null), {});
});

test("missing sections are named; offers and the swim tour are not asked", () => {
  assert.deepEqual(missingIstanbulSections({}), [
    "Kalkış limanı",
    "Tur düzeni",
    "Tekne koşulları",
    "Rezervasyon ve ödeme",
  ]);
  const full = {
    ports: ["bebek"],
    schedule: { startTime: "09:00", endTime: "23:00", minHours: 2 },
    conditions: {
      alcohol: "yes",
      outside_alcohol: "no",
      outside_food: "no",
      tea_coffee: "yes",
      kitchen: "no",
      barbecue: "no",
      pets: "no",
      smoking: "no",
      music: "yes",
    } as const,
    payment: { remainingMethods: ["cash" as const] },
  };
  assert.deepEqual(missingIstanbulSections(full), []);
  // The cabin question moved to the features step: it is not needed here, and alone it is not enough.
  assert.ok(isIstanbulConditionsAnswered(full));
  assert.deepEqual(missingIstanbulSections({ ...full, conditions: { cabins: "no" } }), ["Tekne koşulları"]);
  assert.deepEqual(missingIstanbulSections({ ...full, conditions: { alcohol: "yes" } }), ["Tekne koşulları"]);
  // With the boat's rules: the payment screen's two answers are looked for as well.
  assert.deepEqual(missingIstanbulSections(full, {}), ["Rezervasyon ve ödeme"]);
  assert.deepEqual(missingIstanbulSections(full, { deposit_type_payment_before: "other", cancellation_policy: "flexible" }), [
    "Rezervasyon ve ödeme",
  ]);
  const rules = { deposit_type_payment_before: "percent_20", cancellation_policy: "flexible" };
  assert.ok(isIstanbulPaymentAnswered(rules));
  assert.deepEqual(missingIstanbulSections(full, rules), []);
  assert.deepEqual(missingIstanbulSections({}, rules).length, 4, "the section itself is still needed");
});

test("a save takes one port and the payment answers; stored profiles stay readable", () => {
  assert.ok(istanbulProfilePatchSchema.safeParse({ ports: ["bebek"] }).success);
  assert.ok(!istanbulProfilePatchSchema.safeParse({ ports: ["bebek", "kuleli"] }).success, "one port only");
  assert.ok(!istanbulProfilePatchSchema.safeParse({ ports: [] }).success);
  assert.ok(istanbulProfileSchema.safeParse({ ports: ["bebek", "kuleli"] }).success, "older drafts still read");

  const payment = { remainingMethods: ["cash"], depositType: "percent_20", cancellationPolicy: "moderate" };
  assert.ok(istanbulProfilePatchSchema.safeParse({ payment }).success);
  // Two choices only: 20% now + 80% on board, or everything at booking (then no on-board method).
  assert.ok(istanbulProfilePatchSchema.safeParse({ payment: { ...payment, depositType: "full", remainingMethods: [] } }).success);
  assert.ok(!istanbulProfilePatchSchema.safeParse({ payment: { ...payment, depositType: "percent_50" } }).success);
  assert.ok(!istanbulProfilePatchSchema.safeParse({ payment: { ...payment, remainingMethods: [] } }).success);
  assert.ok(!istanbulProfilePatchSchema.safeParse({ payment: { remainingMethods: ["cash"] } }).success);
  assert.ok(!istanbulProfilePatchSchema.safeParse({ payment: { ...payment, depositType: "other" } }).success);
  assert.ok(!istanbulProfilePatchSchema.safeParse({ payment: { ...payment, cancellationPolicy: "esnek" } }).success);

  // The swim tour is dropped from a save, kept when reading an older profile.
  assert.equal("swim" in istanbulProfilePatchSchema.parse({ swim: { enabled: true, areas: ["Riva"] } }), false);
  assert.deepEqual(istanbulProfileSchema.parse({ swim: { enabled: false } }).swim?.areas, []);

  for (const key of ["deposit_type_payment_before", "cancellation_policy", "min_rental_duration"]) {
    assert.ok(ISTANBUL_PROFILE_OWNED_RULE_KEYS.includes(key), key);
  }
});

test("validation errors come back in Turkish, never as a bare \"Validation failed\"", () => {
  const two = istanbulProfilePatchSchema.safeParse({ ports: ["bebek", "kuleli"] });
  assert.ok(!two.success);
  const payload = buildValidationErrorResponse(two.error);
  assert.equal(payload.message, "Kalkış limanı için en fazla 1 seçim yapılabilir.");
  assert.deepEqual(payload.fields, [{ field: "ports", message: payload.message }]);

  const pay = istanbulProfilePatchSchema.safeParse({ payment: { remainingMethods: ["cash"], depositType: "x" } });
  assert.ok(!pay.success);
  const fields = buildValidationErrorResponse(pay.error).fields;
  assert.deepEqual(fields.map((f) => f.field), ["depositType", "cancellationPolicy"]);
  assert.equal(fields[0]?.message, "Ödeme şeklini seç");
  assert.equal(fields[1]?.message, "İptal koşulunu seç");

  assert.equal(validationSummary([]), "Bilgileri kontrol edip tekrar dene.");
  const many = ["a", "b", "c", "d", "e"].map((field) => ({ field, message: `${field} zorunludur.` }));
  assert.equal(validationSummary(many), "a zorunludur. b zorunludur. c zorunludur. (+2 alan daha)");
});

test("working hours handle a day that ends after midnight", () => {
  assert.equal(istanbulWorkingHours("09:00", "23:00"), 14);
  assert.equal(istanbulWorkingHours("18:00", "02:00"), 8);
  assert.equal(istanbulWorkingHours("10:30", "12:00"), 1.5);
  assert.equal(istanbulWorkingHours("09:00", "09:00"), 24);
});

test("every condition has a sentence for each answer it offers", () => {
  const keys = ISTANBUL_CONDITIONS.map((c) => c.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const c of ISTANBUL_CONDITIONS) {
    assert.ok(c.answers.length >= 2);
    for (const a of c.answers) assert.ok(c.lines[a], `${c.key}/${a}`);
  }
  const lines = istanbulConditionLines({ pets: "no", alcohol: "yes", unknown_key: "yes" });
  assert.deepEqual(lines.map((l) => l.key), ["alcohol", "pets"], "question order, unknown keys dropped");
  assert.deepEqual(istanbulConditionLines(undefined), []);
});

test("winter: Istanbul boats are covered unless the captain says no, heating only when marked", () => {
  const rules = (conditions: Record<string, string>) => ({ market: "istanbul", istanbul_profile: JSON.stringify({ conditions }) });
  assert.deepEqual(winterReady(rules({}), []), { cover: true, heating: false });
  assert.deepEqual(winterReady(rules({ winter_cover: "yes" }), ["heating_isinma_webasto"]), { cover: true, heating: true });
  assert.deepEqual(winterReady(rules({ winter_cover: "no" }), ["heating_isinma_webasto"]), { cover: false, heating: true });
  assert.deepEqual(winterReady({ market: "coastal" }, []), { cover: false, heating: false });
  assert.deepEqual(winterReady(null, ["heating_isinma_webasto"]), { cover: false, heating: true });
});

test("minRentalHours reads the profile first, then an hour-based rule text", () => {
  const schedule = { startTime: "10:00", endTime: "22:00", minHours: 3 };
  assert.equal(minRentalHours({ istanbul_profile: JSON.stringify({ schedule }), min_rental_duration: "2 saat" }), 3);
  assert.equal(minRentalHours({ min_rental_duration: "2 saat" }), 2);
  assert.equal(minRentalHours({ min_rental_duration: "3 gece" }), null);
  assert.equal(minRentalHours(null), null);
});

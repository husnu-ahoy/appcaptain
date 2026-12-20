import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ISTANBUL_CONDITIONS,
  ISTANBUL_HARBOURS,
  ISTANBUL_PROFILE_KEY,
  createBoatSchema,
  getIstanbulHarbour,
  isIstanbulBoat,
  istanbulConditionLines,
  istanbulProfileSchema,
  istanbulWorkingHours,
  missingIstanbulSections,
  readBoatMarket,
  readIstanbulProfile,
  serializeIstanbulProfile,
} from "../src/istanbul.ts";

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
  assert.ok(!istanbulProfileSchema.safeParse({ payment: { remainingMethods: [] } }).success);
  assert.ok(!istanbulProfileSchema.safeParse({ menus: [{ id: "a", name: "Balık menü", price: -1, unit: "person" }] }).success);
  const swim = istanbulProfileSchema.parse({ swim: { enabled: false } }).swim;
  assert.deepEqual(swim?.areas, []);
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

test("missing sections are named; offers are optional", () => {
  assert.deepEqual(missingIstanbulSections({}), [
    "Kalkış limanları",
    "Tur düzeni",
    "Yüzme turu",
    "Tekne koşulları",
    "Ödeme ve rezervasyon",
  ]);
  assert.deepEqual(
    missingIstanbulSections({
      ports: ["bebek"],
      schedule: { startTime: "09:00", endTime: "23:00", minHours: 2 },
      swim: { enabled: false, areas: [] },
      conditions: { alcohol: "yes" },
      payment: { remainingMethods: ["cash"] },
    }),
    []
  );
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

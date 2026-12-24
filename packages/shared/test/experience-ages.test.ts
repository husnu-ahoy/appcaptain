import assert from "node:assert/strict";
import test from "node:test";
import {
  ageGroupPriceOn,
  ageGroupsOverlap,
  ageRangeText,
  experienceStep4Schema,
  experienceStep5Schema,
  remainingAges,
} from "../src/index";

const price = (over: object = {}) => ({ basePrice: 1500, pricingType: "PER_PERSON", ...over });

test("age groups: ages outside the list pay the base price", () => {
  const groups = [
    { minAge: 65, maxAge: null },
    { minAge: 0, maxAge: 2 },
    { minAge: 3, maxAge: 12 },
  ];
  assert.deepEqual(remainingAges(groups).map(ageRangeText), ["13–64"]);
  assert.deepEqual(remainingAges([{ minAge: 7, maxAge: 12 }], 5).map(ageRangeText), ["5–6", "13+"]);
  assert.deepEqual(remainingAges([]).map(ageRangeText), ["0+"]);
  assert.deepEqual(remainingAges([{ minAge: 0, maxAge: null }]), []);
});

test("age groups: overlap, order and limits are checked", () => {
  assert.equal(ageGroupsOverlap([{ minAge: 0, maxAge: 6 }, { minAge: 6, maxAge: 12 }]), true);
  assert.equal(ageGroupsOverlap([{ minAge: 7, maxAge: 12 }, { minAge: 0, maxAge: 6 }]), false);
  const parsed = experienceStep5Schema.parse(price({ ageGroups: [{ minAge: 7, maxAge: 12, price: 700 }, { minAge: 0, maxAge: 6, price: 0 }] }));
  assert.deepEqual(parsed.ageGroups?.map((g) => g.minAge), [0, 7]);
  assert.equal(experienceStep5Schema.safeParse(price({ ageGroups: [{ minAge: 0, maxAge: 7, price: 1 }, { minAge: 7, maxAge: 9, price: 1 }] })).success, false);
  assert.equal(experienceStep5Schema.safeParse(price({ ageGroups: [{ minAge: 9, maxAge: 7, price: 1 }] })).success, false);
  assert.equal(experienceStep5Schema.parse(price()).ageGroups, undefined);
});

test("age groups: a season changes the group price in proportion, free stays free", () => {
  assert.equal(ageGroupPriceOn(750, 1500, 2000), 1000);
  assert.equal(ageGroupPriceOn(0, 1500, 2000), 0);
  assert.equal(ageGroupPriceOn(700, 1500, 1500), 700);
});

test("group price: both ends of the group size go together", () => {
  assert.equal(experienceStep5Schema.safeParse(price({ minParticipants: 1, maxParticipants: 8 })).success, true);
  assert.equal(experienceStep5Schema.safeParse(price({ maxParticipants: 8 })).success, false);
  assert.equal(experienceStep5Schema.safeParse(price({ minParticipants: 9, maxParticipants: 8 })).success, false);
});

test("pickup zone: distance limits, and null clears it", () => {
  const step = (pickupZone: unknown) =>
    experienceStep4Schema.safeParse({
      durationMinutes: 60,
      meetingPoint: "Bodrum Marina",
      meetingTime: "10:00",
      languages: ["Türkçe"],
      minParticipants: 1,
      maxParticipants: 5,
      pickupZone,
    });
  const zone = { latitude: 37.03, longitude: 27.42, radiusKm: 10, label: null };
  assert.equal(step(zone).success, true);
  assert.equal(step(null).success, true);
  assert.equal(step(undefined).success, true);
  assert.equal(step({ ...zone, radiusKm: 0 }).success, false);
  assert.equal(step({ ...zone, radiusKm: 101 }).success, false);
});

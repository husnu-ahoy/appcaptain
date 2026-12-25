import assert from "node:assert/strict";
import test from "node:test";
import { MAX_PLAN_STEPS, experiencePlan, experienceStep2Schema, experienceStep7Schema, planStepsOf } from "../src/index";

const texts = {
  title: "Bodrum gün batımı yelken turu",
  shortDescription: "Bodrum körfezinde sakin bir gün batımı turu.",
  fullDescription: "x".repeat(120),
  highlights: ["Buluşma"],
};

test("plan steps: stored values are cleaned, broken rows dropped", () => {
  assert.deepEqual(planStepsOf(null), []);
  assert.deepEqual(planStepsOf("yanlış"), []);
  assert.deepEqual(
    planStepsOf([{ title: " Buluşma ", text: "", photoUrl: " a.webp " }, { title: "" }, null, { text: "başlıksız" }, { title: "Mola", text: "Yüzeriz" }]),
    [
      { title: "Buluşma", text: null, photoUrl: "a.webp" },
      { title: "Mola", text: "Yüzeriz", photoUrl: null },
    ]
  );
});

test("plan steps: the page shows the captain's steps, else the old highlight lines", () => {
  const photos = { coverPhotoUrl: "kapak.webp", photoUrls: ["iki.webp"] };
  assert.deepEqual(experiencePlan({ highlights: ["Eski bir", "Eski iki"], planSteps: [], ...photos }), [
    { title: "Eski bir", text: null, photoUrl: null },
    { title: "Eski iki", text: null, photoUrl: null },
  ]);
  const own = experiencePlan({
    highlights: ["Buluşma", "Mola"],
    planSteps: [
      { title: "Buluşma", text: "Tanışırız", photoUrl: "iki.webp" },
      { title: "Mola", text: null, photoUrl: "silinmis.webp" },
    ],
    ...photos,
  });
  assert.deepEqual(own, [
    { title: "Buluşma", text: "Tanışırız", photoUrl: "iki.webp" },
    { title: "Mola", text: null, photoUrl: null },
  ]);
  assert.deepEqual(experiencePlan({ highlights: [], planSteps: null }), []);
});

test("plan steps: the form rules", () => {
  const ok = experienceStep2Schema.parse({ ...texts, planSteps: [{ title: " Buluşma ", text: "  ", photoUrl: "" }] });
  assert.deepEqual(ok.planSteps, [{ title: "Buluşma", text: null, photoUrl: null }]);
  assert.equal(experienceStep2Schema.parse(texts).planSteps, undefined, "older screens may leave the steps out");
  const many = Array.from({ length: MAX_PLAN_STEPS + 1 }, (_, i) => ({ title: `Adım ${i}` }));
  assert.equal(experienceStep2Schema.safeParse({ ...texts, planSteps: many }).success, false);
  assert.equal(experienceStep2Schema.safeParse({ ...texts, planSteps: [{ title: "x".repeat(161) }] }).success, false);
  assert.equal(experienceStep2Schema.safeParse({ ...texts, planSteps: [{ title: "Mola", text: "x".repeat(241) }] }).success, false);
  assert.equal(experienceStep2Schema.safeParse({ ...texts, highlights: [] }).success, false, "at least one step");
  const media = experienceStep7Schema.parse({ coverPhotoUrl: "https://foto.example/k.webp", planSteps: [{ title: "Mola", photoUrl: "https://foto.example/k.webp" }] });
  assert.equal(media.planSteps?.[0]?.photoUrl, "https://foto.example/k.webp");
});

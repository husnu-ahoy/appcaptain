import { test } from "node:test";
import assert from "node:assert/strict";
import { applyStoryPatch, captainStoryPatchSchema, hasContactDetails, readCaptainStory, summarizeReplies, type ReplyRow } from "../src/index";

/** The captain's text and answers for guests. Everyone and every number here is made up. */

const ok = (v: unknown) => captainStoryPatchSchema.safeParse(v).success;
const clean = (v: unknown) => captainStoryPatchSchema.parse(v);

test("contact details are found however they are written, ordinary answers are not", () => {
  for (const text of ["0532 000 00 00", "+90 (532) 000-00-00", "5.3.2.0.0.0.0", "ayse@example.com", "Instagram: @kaptan", "www.ornek", "https://ornek", "ornektekne.com", "ornek.com.tr"]) {
    assert.equal(hasContactDetails(text), true, text);
  }
  for (const text of ["1998'den beri 12 metrelik gulet", "Selimiye. Sabah suyu çarşaf gibi", "Saat 07.30'da çay, 20.15'te gün batımı", "2009 - 2024", "Ege'yi kürekle geçtim"]) {
    assert.equal(hasContactDetails(text), false, text);
  }
});

test("answers are tidied, limited and refused with contact details", () => {
  assert.deepEqual(clean({ answers: { home: "  Bozburun \n Marmaris " } }), { answers: { home: "Bozburun Marmaris" } });
  assert.deepEqual(clean({ about: " Bir.\r\n\r\n\r\n\r\nİki.  " }), { about: "Bir.\n\nİki." });
  assert.deepEqual(clean({ answers: { home: "   ", languages: [] } }), { answers: { home: null, languages: null } });
  assert.deepEqual(clean({ answers: { languages: ["de", "tr", "de"] } }), { answers: { languages: ["tr", "de"] } });
  assert.equal(ok({ answers: { home: "x".repeat(41) } }), false);
  assert.equal(ok({ about: "x".repeat(501) }), false);
  assert.equal(ok({ about: "Beni ara: 0532 000 00 00" }), false);
  assert.equal(ok({ answers: { seaSince: 1949 } }), false);
  assert.equal(ok({ answers: { seaSince: new Date().getFullYear() + 1 } }), false);
  assert.equal(ok({ answers: { bornDecade: 1985 } }), false);
  assert.equal(ok({ answers: { languages: ["xx"] } }), false);
  assert.equal(ok({ answers: { bilinmeyen: "a" } }), false);
  assert.equal(ok({ badge: "Süper kaptan" }), false);
});

test("a save changes only what was sent and null takes an answer down", () => {
  const story = readCaptainStory({ about: "Merhaba", answers: { home: "Datça", seaSince: 2009 } });
  assert.deepEqual(applyStoryPatch(story, clean({ answers: { home: null, pet: "Pusula" } })), { about: "Merhaba", answers: { seaSince: 2009, pet: "Pusula" } });
  assert.deepEqual(applyStoryPatch(story, clean({ about: null })), { about: null, answers: { home: "Datça", seaSince: 2009 } });
});

test("a broken record never breaks the page", () => {
  for (const stored of [null, undefined, "x", 3, [], { answers: "x" }, { about: 5, answers: { home: 3, languages: ["xx"], seaSince: "2009" } }]) {
    assert.deepEqual(readCaptainStory(stored), { about: null, answers: {} });
  }
});

const NOW = new Date("2026-12-20T12:00:00Z");
const row = (hoursAgo: number, waitMinutes: number | null, bookingStatus: string | null = null): ReplyRow => {
  const guestAt = new Date(NOW.getTime() - hoursAgo * 3_600_000);
  return { guestAt, captainAt: waitMinutes === null ? null : new Date(guestAt.getTime() + waitMinutes * 60_000), bookingStatus };
};

test("response rate and speed come from enough real conversations only", () => {
  assert.equal(summarizeReplies([row(50, 5), row(50, 5), row(50, 5), row(50, 5)], NOW), null);
  assert.deepEqual(summarizeReplies([row(50, 5), row(50, 20), row(50, 50), row(50, 600), row(50, null)], NOW), { rate: 80, speed: "hour" });
  // Deciding on the booking is an answer; a fresh question and a request called off early do not count.
  const decided = [row(50, null, "APPROVED"), row(50, null, "REJECTED"), row(50, null, "OFFERED"), row(50, null, "COMPLETED"), row(50, null, "EXPIRED")];
  assert.deepEqual(summarizeReplies([...decided, row(2, null), row(50, null, "CANCELLED")], NOW), { rate: 80, speed: null });
  // The captain wrote first: nothing was asked.
  assert.equal(summarizeReplies(Array.from({ length: 6 }, () => row(50, -10)), NOW), null);
});

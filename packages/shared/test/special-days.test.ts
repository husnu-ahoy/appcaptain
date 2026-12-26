import assert from "node:assert/strict";
import { test } from "node:test";
import { specialDaysOf, upcomingSpecialDays } from "../src/special-days";

const day = (year: number, slug: string) => specialDaysOf(year).find((d) => d.id === `${year}-${slug}`);
const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

test("religious holidays: Diyanet's days, three and four days long", () => {
  assert.deepEqual([day(2027, "ramazan-bayrami")!.start, day(2027, "ramazan-bayrami")!.end], ["2027-03-09", "2027-03-11"]);
  assert.deepEqual([day(2027, "kurban-bayrami")!.start, day(2027, "kurban-bayrami")!.end], ["2027-05-16", "2027-05-19"]);
  // Diyanet listesindeki hafta günleri: tarih yanlış yazılırsa burada yakalanır (0 = Pazar).
  const listed: Array<[number, number, number]> = [
    [2027, 2, 0],
    [2028, 6, 5],
    [2029, 3, 2],
    [2030, 1, 6],
  ];
  for (const [year, ramazan, kurban] of listed) {
    assert.equal(weekday(day(year, "ramazan-bayrami")!.start), ramazan, `${year} Ramazan`);
    assert.equal(weekday(day(year, "kurban-bayrami")!.start), kurban, `${year} Kurban`);
  }
});

test("a year without published dates shows no religious holiday", () => {
  assert.equal(day(2031, "ramazan-bayrami"), undefined);
  assert.ok(day(2031, "29-ekim"));
});

test("Mother's Day and Father's Day are the 2nd Sunday of May and the 3rd of June", () => {
  assert.equal(day(2027, "anneler-gunu")!.start, "2027-05-09");
  assert.equal(day(2027, "babalar-gunu")!.start, "2027-06-20");
  // Ayın 1'i pazar olan yıl
  assert.equal(day(2033, "anneler-gunu")!.start, "2033-05-08");
});

test("upcoming days cover one year, in order, each once", () => {
  const list = upcomingSpecialDays("2026-12-26");
  assert.equal(list[0]!.id, "2026-yilbasi-gecesi");
  assert.equal(list[1]!.id, "2027-yeni-yil");
  assert.equal(list.at(-1)!.id, "2027-29-ekim");
  assert.equal(list.length, 14);
  assert.equal(new Set(list.map((d) => d.name)).size, 14);
  assert.deepEqual(list.map((d) => d.start), [...list.map((d) => d.start)].sort());
});

test("a holiday that has begun stays on the list until its last day", () => {
  assert.equal(upcomingSpecialDays("2027-05-18")[0]!.id, "2027-kurban-bayrami");
  assert.ok(!upcomingSpecialDays("2027-05-20").some((d) => d.id === "2027-kurban-bayrami"));
});

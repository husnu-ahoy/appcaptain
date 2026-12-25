import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { rentalAlternatives, rentalFits, type RentableBoat } from "../src/rental-alternatives";
import { ratingBreakdown, reviewTopics, reviewerName, summarizeRatings } from "../src/guest-reviews";

const now = new Date("2027-01-10T06:00:00.000Z"); // 09:00 in Türkiye
const istanbul = { market: "istanbul", istanbul_profile: JSON.stringify({ schedule: { startTime: "10:00", endTime: "22:00", minHours: 2 } }) };
const hourly = (taken: RentableBoat["taken"] = []): RentableBoat => ({ rules: istanbul, models: ["hourly"], taken });
const daily = (taken: RentableBoat["taken"] = [], models = ["daily"]): RentableBoat => ({ rules: null, models, taken });
const at = (day: string, startTime?: string, endTime?: string) => ({ startDate: day, endDate: day, startTime, endTime });

describe("hourly", () => {
  const search = { start: "2027-01-12", end: "2027-01-12", from: "14:00", to: "17:00" };
  test("a free hour fits and needs no alternative", () => {
    assert.equal(rentalFits(hourly(), search, now), true);
    assert.deepEqual(rentalAlternatives(hourly(), search, 3, now), []);
  });
  test("taken hours: the closest ones of the same day, then the next and the previous day", () => {
    const boat = hourly([at("2027-01-12", "15:00", "18:00")]);
    assert.equal(rentalFits(boat, search, now), false);
    assert.deepEqual(rentalAlternatives(boat, search, 3, now), [
      { start: "2027-01-12", end: "2027-01-12", from: "12:00", to: "15:00" },
      { start: "2027-01-13", end: "2027-01-13", from: "14:00", to: "17:00" },
      { start: "2027-01-11", end: "2027-01-11", from: "14:00", to: "17:00" },
    ]);
  });
  test("a full day moves to the next one", () => {
    assert.deepEqual(rentalAlternatives(hourly([at("2027-01-12")]), search, 1, now), [{ start: "2027-01-13", end: "2027-01-13", from: "14:00", to: "17:00" }]);
  });
  test("shorter than the boat's shortest tour: its shortest tour is offered", () => {
    const short = { ...search, to: "15:00" };
    assert.equal(rentalFits(hourly(), short, now), false);
    assert.deepEqual(rentalAlternatives(hourly(), short, 1, now), [{ ...search, to: "16:00" }]);
  });
  test("past hours of today are not offered", () => {
    const evening = new Date("2027-01-10T18:30:00.000Z"); // 21:30
    assert.deepEqual(rentalAlternatives(hourly(), { start: "2027-01-10", end: "2027-01-10", from: "20:00", to: "22:00" }, 1, evening), [
      { start: "2027-01-11", end: "2027-01-11", from: "20:00", to: "22:00" },
    ]);
  });
  test("a day without hours fits while one tour is left; a longer search counts its first day", () => {
    const day = { start: "2027-01-12", end: "2027-01-12" };
    assert.equal(rentalFits(hourly([at("2027-01-12", "10:00", "20:00")]), day, now), true);
    assert.equal(rentalFits(hourly([at("2027-01-12", "10:00", "21:00")]), day, now), false);
    assert.equal(rentalFits(hourly([at("2027-01-13")]), { start: "2027-01-12", end: "2027-01-15" }, now), true);
  });
});

describe("days and weeks", () => {
  test("a taken day: the next day first, never today after its start or the past", () => {
    const day = { start: "2027-01-11", end: "2027-01-11" };
    assert.deepEqual(rentalAlternatives(daily([at("2027-01-11")]), day, 3, now), [
      { start: "2027-01-12", end: "2027-01-12" },
      { start: "2027-01-10", end: "2027-01-10" },
      { start: "2027-01-13", end: "2027-01-13" },
    ]);
    const noon = new Date("2027-01-10T09:00:00.000Z");
    assert.equal(rentalAlternatives(daily([at("2027-01-11")]), day, 3, noon).some((a) => a.start === "2027-01-10"), false);
  });
  test("several days keep their length", () => {
    const boat = daily([{ startDate: "2027-01-20", endDate: "2027-01-21" }]);
    assert.deepEqual(rentalAlternatives(boat, { start: "2027-01-19", end: "2027-01-22" }, 2, now), [
      { start: "2027-01-22", end: "2027-01-25" },
      { start: "2027-01-16", end: "2027-01-19" },
    ]);
  });
  test("a week moves by whole weeks", () => {
    const boat = daily([{ startDate: "2027-02-06", endDate: "2027-02-10" }], ["weekly_charter"]);
    assert.deepEqual(rentalAlternatives(boat, { start: "2027-02-06", end: "2027-02-13" }, 2, now), [
      { start: "2027-02-13", end: "2027-02-20" },
      { start: "2027-02-20", end: "2027-02-27" },
    ]);
  });
  test("nothing free nearby: nothing is offered", () => {
    assert.deepEqual(rentalAlternatives(daily([{ startDate: "2026-12-01", endDate: "2027-06-01" }]), { start: "2027-02-06", end: "2027-02-06" }, 3, now), []);
  });
});

describe("ratings", () => {
  test("the badge needs enough ratings and nearly all of them the best", () => {
    assert.deepEqual(summarizeRatings([]), { rating: null, reviewCount: 0, guestFavorite: false });
    assert.equal(summarizeRatings([5, 5, 5, 5]).guestFavorite, false);
    assert.deepEqual(summarizeRatings([5, 5, 5, 5, 4]), { rating: 4.8, reviewCount: 5, guestFavorite: true });
    assert.deepEqual(summarizeRatings([5, 5, 5, 4]), { rating: 4.8, reviewCount: 4, guestFavorite: false });
    assert.equal(summarizeRatings([5, 5, 5, 4, 5, 5, 5, 4]).guestFavorite, false); // 4.75 reads as 4.8
  });
  test("stars are counted, aspects averaged over those who rated them, junk ignored", () => {
    assert.deepEqual(ratingBreakdown([{ rating: 5, scores: { cleanliness: 5, value: 9 } }, { rating: 4, scores: { cleanliness: 4 } }, { rating: 5, scores: null }]), {
      stars: [2, 1, 0, 0, 0],
      aspects: [{ key: "cleanliness", rating: 4.5 }],
    });
  });
  test("topics come from the words of the review", () => {
    assert.deepEqual(reviewTopics("Kaptanımız harikaydı, İkramlar boldu. Tertemizdi!"), ["captain", "cleanliness", "food"]);
    assert.deepEqual(reviewTopics("In particular the VIEW. Itinerary was fine."), ["route", "view"]);
    assert.deepEqual(reviewTopics("Yüzde yüz memnunuz, hiç rahatsız olmadık. Good review."), []);
    assert.deepEqual(reviewTopics(null), []);
  });
  test("only the first name is shown", () => {
    assert.equal(reviewerName(" ilker  Yılmaz "), "İlker");
    assert.equal(reviewerName("ayse@example.com"), "Misafir");
  });
});

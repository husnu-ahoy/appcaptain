import { test } from "node:test";
import assert from "node:assert/strict";
import { listingEventsSchema, provinceOf, rankScore, similarBoats, similarity, spreadCaptains, type RankFacts, type SimilarFacts } from "../src/index.ts";

const NOW = new Date("2027-01-10T12:00:00Z");
const boat = (over: Partial<RankFacts> = {}): RankFacts => ({
  id: "a", captainId: "c1", isSample: false, photos: 12, descriptionLength: 600, amenities: 12, factsFilled: 1, ratings: [], replies: null,
  accepted: 0, declined: 0, typeKey: "motoryacht", capacity: 12, province: "İstanbul", prices: [{ listingModelKey: "hourly", price: 3000 }],
  listedAt: new Date("2026-06-01T00:00:00Z"), ...over,
});
const total = (over: Partial<RankFacts>, all: RankFacts[] = []) => rankScore(boat(over), all, NOW).total;

test("the points never pass 100 and a perfect boat gets close to it", () => {
  const others = ["x", "y", "z"].map((id) => boat({ id, prices: [{ listingModelKey: "hourly", price: 6000 }] }));
  const best = rankScore(boat({ ratings: Array(40).fill(5), replies: { rate: 100, speed: "hour" }, accepted: 60, listedAt: NOW }), others, NOW);
  assert.ok(best.total > 95 && best.total <= 100, String(best.total));
  const worst = rankScore(boat({ photos: 0, descriptionLength: 0, amenities: 0, factsFilled: 0, ratings: Array(40).fill(1), replies: { rate: 0, speed: "days" }, declined: 60, prices: [{ listingModelKey: "hourly", price: 90000 }] }), others, NOW);
  assert.ok(worst.total >= 0 && worst.total < 5, String(worst.total));
});

test("a fuller listing, better reviews and a captain who answers and accepts stand higher", () => {
  assert.ok(total({}) > total({ photos: 5 }));
  assert.ok(total({}) > total({ descriptionLength: 20 }));
  assert.ok(total({ ratings: [5, 5, 5] }) > total({}));
  assert.ok(total({}) > total({ ratings: [2, 3] }));
  assert.ok(total({ ratings: Array(20).fill(4.8) }) > total({ ratings: [5] }), "many good reviews beat a single perfect one");
  assert.ok(total({ replies: { rate: 100, speed: "hour" } }) > total({ replies: { rate: 40, speed: "days" } }));
  assert.ok(total({ accepted: 8, declined: 1 }) > total({ accepted: 1, declined: 8 }));
});

test("a price is compared with at least three like boats, and an unreal one brings nothing extra", () => {
  const others = ["x", "y", "z"].map((id) => boat({ id, prices: [{ listingModelKey: "hourly", price: 4000 }] }));
  const at = (price: number, all = others) => rankScore(boat({ prices: [{ listingModelKey: "hourly", price }] }), all, NOW).price;
  assert.equal(at(4000), 7.5);
  assert.ok(at(3200) > at(4000) && at(4000) > at(5200));
  assert.equal(at(1), at(2700));
  assert.equal(at(1, others.slice(1)), 7.5, "two boats say nothing");
  assert.equal(at(1, others.map((o) => ({ ...o, isSample: true }))), 7.5, "samples have made-up prices");
  assert.equal(at(1, others.map((o) => ({ ...o, province: "Muğla" }))), 7.5, "another province");
  assert.equal(at(1, others.map((o) => ({ ...o, capacity: 40 }))), 7.5, "another size");
});

test("a new listing gets a small push that runs out in 30 days", () => {
  const at = (day: string) => rankScore(boat({ listedAt: new Date(day) }), [], NOW).fresh;
  assert.ok(at("2027-01-09T12:00:00Z") > 4.5);
  assert.ok(at("2026-12-26T12:00:00Z") > 2 && at("2026-12-26T12:00:00Z") < 3);
  assert.equal(at("2026-12-01T00:00:00Z"), 0);
});

test("one captain's boats are kept apart while somebody else's are left", () => {
  const list = ["a1", "a2", "a3", "b1", "c1"];
  assert.deepEqual(spreadCaptains(list, (x) => x[0]), ["a1", "b1", "a2", "c1", "a3"]);
  assert.deepEqual(spreadCaptains(["a1", "a2"], (x) => x[0]), ["a1", "a2"]);
  assert.deepEqual(spreadCaptains(["x", "y"], () => null), ["x", "y"], "unknown captains keep the order");
  assert.deepEqual(spreadCaptains([], () => 1), []);
});

const like = (id: string, over: Partial<SimilarFacts> = {}): SimilarFacts => ({
  id, boatType: { key: "motoryacht" }, capacity: 12, pricing: [{ listingModelKey: "hourly", price: 3000 }], location: { lat: 41.0473, lng: 29.0256 },
  province: "İstanbul", city: "İstanbul", ...over,
});

test("similar boats: type, group size, price and distance all count", () => {
  const me = like("me");
  assert.equal(similarity(me, like("same")), 100);
  const pool = [
    like("gulet", { boatType: { key: "gulet" } }),
    like("big", { capacity: 40 }),
    like("dear", { pricing: [{ listingModelKey: "hourly", price: 20000 }] }),
    like("kartal", { location: { lat: 40.8867, lng: 29.1869 } }),
    like("twin"),
    like("me"),
  ];
  const found = similarBoats(me, pool, 6).map((b) => b.id);
  assert.equal(found[0], "twin");
  assert.ok(!found.includes("me"));
  assert.equal(found.length, 5);
});

test("similar boats stay around, samples come after real ones, and far boats only fill an empty place", () => {
  const me = like("me");
  const far = like("gocek", { location: { lat: 36.753, lng: 28.94 }, province: "Muğla", city: "Göcek" });
  assert.deepEqual(similarBoats(me, [far, like("sample", { isSample: true }), like("real", { capacity: 30 })], 6).map((b) => b.id), ["real", "sample"]);
  assert.deepEqual(similarBoats(me, [far], 6).map((b) => b.id), ["gocek"]);
});

test("the province is found wherever the record says it", () => {
  assert.equal(provinceOf({ city: "İstanbul", region: "Marmara", address: "Bebek, Beşiktaş, İstanbul" }), "İstanbul");
  assert.equal(provinceOf({ city: "Ayvansaray", region: "İstanbul" }), "İstanbul");
  assert.equal(provinceOf({ city: "Menderes", region: "İzmir" }), "İzmir");
  assert.equal(provinceOf({ city: "Menderes", address: "Claros Blv. 170/1, 35472 Menderes/İzmir, Türkiye" }), "İzmir");
  assert.equal(provinceOf({ city: "ISTANBUL" }), "İstanbul");
  assert.equal(provinceOf({ city: "Tuzla", region: "İzmir" }), "İzmir", "the pin's region wins over a typed town");
  assert.equal(provinceOf({ city: "Bebek", region: "Marmara" }), null);
  assert.equal(provinceOf({}), null);
});

test("counter messages carry nothing but the listing, the event and the place on the site", () => {
  const ok = { id: "cmabcdefgh123", event: "view", surface: "listing" };
  assert.ok(listingEventsSchema.safeParse({ events: [ok] }).success);
  assert.ok(!listingEventsSchema.safeParse({ events: [{ ...ok, email: "a@b.co" }] }).success);
  assert.ok(!listingEventsSchema.safeParse({ events: [{ ...ok, event: "buy" }] }).success);
  assert.ok(!listingEventsSchema.safeParse({ events: [] }).success);
  assert.ok(!listingEventsSchema.safeParse({ events: Array(61).fill(ok) }).success);
});

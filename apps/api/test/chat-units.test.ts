import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SlidingWindowLimiter } from "../src/modules/chat/chat.limits.ts";
import { issueSession, readSession, SESSION_TTL_MS } from "../src/modules/chat/chat.session.ts";
import { buildMessages, echoableContent } from "../src/modules/chat/chat.agent.ts";
import { contextMessage, istanbulDate } from "../src/modules/chat/chat.prompt.ts";
import { filterBoats, fold, runTool, type BoatSummary } from "../src/modules/chat/chat.tools.ts";

describe("chat session tokens", () => {
  test("a fresh token reads back as the same session", () => {
    const { token, session } = issueSession(1_000);
    assert.deepEqual(readSession(token, 2_000), session);
    assert.equal(session.expiresAt, 1_000 + SESSION_TTL_MS);
  });

  test("expired, tampered and malformed tokens are refused", () => {
    const { token } = issueSession(1_000);
    assert.equal(readSession(token, 1_000 + SESSION_TTL_MS), null);
    const [payload, signature] = token.split(".") as [string, string];
    const forgedPayload = Buffer.from(JSON.stringify({ v: 1, sid: "someone-else", exp: Date.now() + 60_000 })).toString("base64url");
    assert.equal(readSession(`${forgedPayload}.${signature}`), null);
    assert.equal(readSession(`${payload}.${signature.slice(0, -2)}AA`), null);
    for (const bad of [undefined, null, 42, "", "abc", "a.b.c", "x".repeat(400)]) assert.equal(readSession(bad), null);
  });
});

describe("SlidingWindowLimiter", () => {
  test("allows up to the limit, then says how long to wait", () => {
    const limiter = new SlidingWindowLimiter([{ limit: 2, ms: 10_000 }]);
    assert.equal(limiter.take("a", 0), null);
    assert.equal(limiter.take("a", 1_000), null);
    assert.equal(limiter.take("a", 2_000), 8);
    assert.equal(limiter.take("b", 2_000), null, "other keys are counted apart");
    assert.equal(limiter.take("a", 10_001), null, "the window slides");
  });

  test("checks every window", () => {
    const limiter = new SlidingWindowLimiter([
      { limit: 5, ms: 1_000 },
      { limit: 6, ms: 60_000 },
    ]);
    for (let i = 0; i < 5; i++) assert.equal(limiter.take("a", i), null);
    assert.ok(limiter.take("a", 10) !== null);
    assert.equal(limiter.take("a", 2_000), null);
    assert.ok(limiter.take("a", 3_000) !== null, "the hourly-style window still applies");
  });

  test("forgets idle visitors so memory stays bounded", () => {
    const limiter = new SlidingWindowLimiter([{ limit: 1, ms: 1_000 }], 3);
    for (let i = 0; i < 10; i++) limiter.take(`ip-${i}`, i);
    // @ts-expect-error reading the private map in a test
    assert.ok(limiter.hits.size <= 3);
  });
});

describe("message building", () => {
  test("history goes first, the system note last, one breakpoint on the newest question", () => {
    const now = new Date("2026-11-29T11:05:00Z");
    const messages = buildMessages(
      [
        { role: "user", content: "a" },
        { role: "assistant", content: "b" },
        { role: "user", content: "c" },
      ],
      "/listing/cmr0qlk4k0001l504uv2ebgel",
      now
    );
    assert.deepEqual(
      messages.map((m) => m.role),
      ["user", "assistant", "user", "system"]
    );
    const marked = messages.filter((m) => Array.isArray(m.content) && m.content.some((b) => "cache_control" in b && b.cache_control));
    assert.equal(marked.length, 1);
    assert.equal(marked[0], messages[2]);
    const note = messages[3]!.content as string;
    assert.match(note, /29 Kasım 2026 Pazar \(2026-11-29\), saat 14:05/);
    assert.match(note, /tekne kimliği cmr0qlk4k0001l504uv2ebgel/);
  });

  test("the date is Türkiye's, not the server's", () => {
    assert.equal(istanbulDate(new Date("2026-11-29T22:30:00Z")), "2026-11-30");
    assert.match(contextMessage(new Date("2026-11-29T22:30:00Z"), null), /2026-11-30/);
  });

  test("after a mid-output fallback only text from before the marker is echoed", () => {
    const content = [
      { type: "thinking", thinking: "", signature: "s1" },
      { type: "text", text: "Önce", citations: null },
      { type: "tool_use", id: "t1", name: "search_boats", input: {} },
      { type: "fallback", from: { model: "claude-opus-5-5" }, to: { model: "claude-opus-5" }, trigger: { type: "refusal" } },
      { type: "thinking", thinking: "", signature: "s2" },
      { type: "tool_use", id: "t2", name: "search_boats", input: {} },
    ] as unknown as Parameters<typeof echoableContent>[0];
    const kept = echoableContent(content).map((b) => b.type + ("id" in b ? `:${b.id}` : ""));
    assert.deepEqual(kept, ["text", "thinking", "tool_use:t2"]);
    const plain = content.filter((b) => b.type !== "fallback");
    assert.equal(echoableContent(plain), plain, "without a fallback the content goes back unchanged");
  });
});

describe("tools", () => {
  const boat = (overrides: Partial<BoatSummary>): BoatSummary =>
    ({
      id: "boat-0000001",
      title: "Gulet",
      description: null,
      coverPhotoUrl: null,
      photoUrls: [],
      instantBooking: false,
      brand: null,
      model: null,
      enginePowerHp: null,
      berths: null,
      crewCount: null,
      cancellationPolicy: null,
      city: null,
      country: null,
      marina: null,
      boatType: null,
      listingModels: [],
      pricing: [],
      capacity: null,
      length: null,
      cabinCount: null,
      productionYear: null,
      amenities: [],
      rating: null,
      ...overrides,
    }) as BoatSummary;

  const boats = [
    boat({
      id: "cesme-sail",
      city: "Çeşme",
      boatType: { key: "sailboat", label: "Sailboat" },
      capacity: 8,
      listingModels: [{ key: "daily", label: "Daily" }],
      pricing: [{ listingModelKey: "daily", price: 900, currency: "EUR" }],
      cancellationPolicy: "flexible",
    }),
    boat({
      id: "bodrum-motor",
      city: "Bodrum",
      marina: "Yalıkavak Marina",
      boatType: { key: "motor_yacht", label: "Motor yacht" },
      capacity: 12,
      instantBooking: true,
      listingModels: [{ key: "weekly_charter", label: "Weekly" }],
      pricing: [{ listingModelKey: "weekly_charter", price: 12000, currency: "EUR" }],
    }),
    boat({ id: "tl-boat", city: "Fethiye", capacity: 4, pricing: [{ listingModelKey: "daily", price: 20000, currency: "TRY" }] }),
  ];
  const ids = (list: BoatSummary[]) => list.map((b) => b.id);

  test("location matching ignores case and Turkish letters, and covers marinas", () => {
    assert.equal(fold("ÇEŞME"), "cesme");
    assert.equal(fold("Işıl"), "isil");
    assert.deepEqual(ids(filterBoats(boats, { location: "cesme" })), ["cesme-sail"]);
    assert.deepEqual(ids(filterBoats(boats, { location: "yalıkavak" })), ["bodrum-motor"]);
  });

  test("a place typed with a district, a suffix or a comma still matches", () => {
    assert.deepEqual(ids(filterBoats(boats, { location: "Bodrum'da" })), ["bodrum-motor"]);
    assert.deepEqual(ids(filterBoats(boats, { location: "Yalıkavak, Bodrum" })), ["bodrum-motor"]);
    assert.deepEqual(ids(filterBoats(boats, { location: "Yalıkavak, Çeşme" })), []);
  });

  test("for a group the closest fit comes first", () => {
    assert.deepEqual(ids(filterBoats([...boats].reverse(), { guests: 5 })), ["cesme-sail", "bodrum-motor"]);
  });

  test("type, size, rental type and flags", () => {
    assert.deepEqual(ids(filterBoats(boats, { boat_type: "motoryacht" })), ["bodrum-motor"], "motor_yacht counts as motoryacht");
    assert.deepEqual(ids(filterBoats(boats, { guests: 10 })), ["bodrum-motor"]);
    assert.deepEqual(ids(filterBoats(boats, { rental_type: "daily" })), ["cesme-sail"]);
    assert.deepEqual(ids(filterBoats(boats, { instant_booking_only: true })), ["bodrum-motor"]);
    assert.deepEqual(ids(filterBoats(boats, { flexible_cancellation_only: true })), ["cesme-sail"]);
    assert.deepEqual(ids(filterBoats(boats, { boat_type: "other" })), ["tl-boat"], "no type counts as other");
  });

  test("a budget compares prices in its own currency only", () => {
    assert.deepEqual(ids(filterBoats(boats, { max_price: 1000, currency: "EUR" })), ["cesme-sail"]);
    // Without a currency the budget is in Turkish lira, the currency of every Ahoy price.
    assert.deepEqual(ids(filterBoats(boats, { max_price: 25000 })), ["tl-boat"]);
  });

  test("bad input never reaches the database", async () => {
    const unknown = await runTool("delete_everything", {});
    assert.equal(unknown.isError, true);
    const badDate = await runTool("check_boat_availability", { boat_id: "abcdefghij", start_date: "2026-13-40", end_date: "2026-12-01" });
    assert.equal(badDate.isError, true);
    assert.match(badDate.content, /INVALID_INPUT/);
    const extraField = await runTool("get_boat_details", { boat_id: "abcdefghij", sql: "drop table" });
    assert.equal(extraField.isError, true);
    const badId = await runTool("get_boat_details", { boat_id: "../../etc/passwd" });
    assert.equal(badId.isError, true);
    const past = await runTool(
      "check_boat_availability",
      { boat_id: "abcdefghij", start_date: "2026-11-01", end_date: "2026-11-02" },
      new Date("2026-11-29T10:00:00Z")
    );
    assert.equal(past.isError, true);
    assert.match(past.content, /past/);
    const sample = await runTool("get_experience_details", { experience_id: "ornek-gun-batimi-tekne-turu" });
    assert.equal(sample.isError, true);
    assert.match(sample.content, /sample experience/);
    const notUuid = await runTool("get_experience_details", { experience_id: "not-a-uuid-123" });
    assert.equal(notUuid.isError, true);
  });
});

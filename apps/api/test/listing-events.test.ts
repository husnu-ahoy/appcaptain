import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/** POST /api/v1/public/listing-events: daily totals of listings, about no visitor. */

const db = await import("@ahoy/database");
let app: FastifyInstance;
let counted: unknown[][] = [];
let fail = false;

before(async () => {
  (db.listingStatsRepository as unknown as { count: (e: unknown[]) => Promise<void> }).count = async (events) => {
    if (fail) throw new Error("relation does not exist");
    counted.push(events);
  };
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
});
after(() => app?.close());
beforeEach(() => {
  counted = [];
  fail = false;
});

const event = { id: "boat_real_1", event: "impression", surface: "list" };
const BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1";
const send = (body: unknown, { agent = BROWSER, ip = "10.0.0.1", type = "text/plain;charset=UTF-8" } = {}) =>
  app.inject({
    method: "POST",
    url: "/api/v1/public/listing-events",
    remoteAddress: ip,
    headers: { "content-type": type, "user-agent": agent },
    payload: typeof body === "string" ? body : JSON.stringify(body),
  });

test("a beacon (text) and JSON both count; the answer is an empty 204", async () => {
  const beacon = await send({ events: [event] });
  assert.equal(beacon.statusCode, 204);
  assert.equal(beacon.body, "");
  assert.equal(beacon.headers["set-cookie"], undefined);
  assert.equal((await send({ events: [event] }, { type: "application/json" })).statusCode, 204);
  assert.deepEqual(counted, [[event], [event]]);
});

test("only the listing, the event and the surface get through", async () => {
  await send({ events: [{ ...event, email: "a@example.com", ip: "1.2.3.4" }] });
  for (const e of counted.flat()) assert.deepEqual(Object.keys(e as object).sort(), ["event", "id", "surface"]);
});

test("nonsense is refused and never reaches the database", async () => {
  for (const body of ["", "not json", {}, { events: [] }, { events: [{ ...event, event: "booking" }] }, { events: Array(61).fill(event) }]) {
    assert.equal((await send(body)).statusCode, 400, JSON.stringify(body).slice(0, 60));
  }
  assert.equal((await send("x".repeat(17 * 1024))).statusCode, 413);
  assert.equal(counted.length, 0);
});

test("bots get the same answer but do not count", async () => {
  for (const agent of ["Googlebot/2.1", "facebookexternalhit/1.1", "HeadlessChrome/120"]) {
    assert.equal((await send({ events: [event] }, { agent })).statusCode, 204);
  }
  assert.equal(counted.length, 0);
});

test("one address cannot push a listing up: after 60 messages the rest are dropped quietly", async () => {
  for (let i = 0; i < 65; i++) assert.equal((await send({ events: [event] }, { ip: "10.9.9.9" })).statusCode, 204);
  assert.equal(counted.length, 60);
});

test("a missing table or a slow database never shows on the page", async () => {
  fail = true;
  assert.equal((await send({ events: [event] })).statusCode, 204);
});

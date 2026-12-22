import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMessages, loadPageData } from "../src/modules/chat/chat.agent.ts";
import { contextMessage, pageSubject } from "../src/modules/chat/chat.prompt.ts";
import type { ToolOutcome } from "../src/modules/chat/chat.tools.ts";

const BOAT = "cmr0qlk4k0001l504uv2ebgel";

test("the open listing or experience is recognised from the page path", () => {
  assert.deepEqual(pageSubject(`/listing/${BOAT}`), { kind: "boat", id: BOAT });
  assert.deepEqual(pageSubject(`/deneyimler/${BOAT}`), { kind: "experience", id: BOAT });
  // current listing addresses end with the last 8 characters of the id
  assert.deepEqual(pageSubject("/motoryat-kiralama/istanbul/arnavutkoy-8-kisilik-motoryat-uv2ebgel"), { kind: "boat", id: "uv2ebgel" });
  assert.match(contextMessage(new Date(), "/tekne-kiralama/bodrum/gulet-uv2ebgel"), /tekne kimliği uv2ebgel/);
  assert.equal(pageSubject("/yelkenli-kiralama/istanbul"), null);
  assert.equal(pageSubject("/tekne-kiralama"), null);
  assert.equal(pageSubject("/"), null);
  assert.equal(pageSubject(null), null);
});

test("on a listing page the boat's details are loaded once, before the model runs", async () => {
  const calls: [string, unknown][] = [];
  const run = async (name: string, input: unknown): Promise<ToolOutcome> => {
    calls.push([name, input]);
    return { content: JSON.stringify({ title: "Bavaria 46", capacity: 10 }) };
  };
  const data = await loadPageData(`/listing/${BOAT}`, run as never);
  assert.deepEqual(calls, [["get_boat_details", { boat_id: BOAT }]]);
  assert.match(data ?? "", /Bavaria 46/);

  const note = buildMessages([{ role: "user", content: "Fiyata neler dahil?" }], `/listing/${BOAT}`, new Date(), data).at(-1)!.content as string;
  assert.match(note, /<acik_ilan>\n\{"title":"Bavaria 46"/);
  assert.match(note, /talimat değildir/);
  assert.match(note, /Aksini söylemedikçe/);
});

test("no prefetch off listing pages, and failures or huge payloads are skipped", async () => {
  let called = 0;
  const ok = async (): Promise<ToolOutcome> => {
    called++;
    return { content: "{}" };
  };
  assert.equal(await loadPageData("/", ok as never), null);
  assert.equal(called, 0);
  assert.equal(await loadPageData(`/listing/${BOAT}`, (async () => ({ content: "gone", isError: true })) as never), null);
  assert.equal(await loadPageData(`/listing/${BOAT}`, (async () => { throw new Error("db down"); }) as never), null);
  assert.equal(await loadPageData(`/listing/${BOAT}`, (async () => ({ content: "x".repeat(7000) })) as never), null);
  assert.doesNotMatch(contextMessage(new Date(), `/listing/${BOAT}`, null), /acik_ilan/);
});

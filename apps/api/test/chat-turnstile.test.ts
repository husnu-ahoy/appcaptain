import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { startMockAnthropic, parseEvents } from "./chat-mock-anthropic.ts";

// Turnstile enforced (a test secret is honoured outside deployed builds), with
// Cloudflare's siteverify stubbed so no request leaves the machine.
const mock = await startMockAnthropic(() => ({ blocks: [{ type: "text", text: "Merhaba!" }] }));
process.env.ANTHROPIC_API_KEY = "test-anthropic-key-not-real";
process.env.ANTHROPIC_BASE_URL = mock.url;
process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";

const siteverifyCalls: URLSearchParams[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith("https://challenges.cloudflare.com/")) {
    const form = new URLSearchParams(String(init?.body ?? ""));
    siteverifyCalls.push(form);
    const ok = form.get("response") === "good-token";
    return new Response(JSON.stringify(ok ? { success: true } : { success: false, "error-codes": ["invalid-input-response"] }), {
      headers: { "content-type": "application/json" },
    });
  }
  return realFetch(input, init);
}) as typeof fetch;

let app: FastifyInstance;

before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});

after(async () => {
  globalThis.fetch = realFetch;
  await app?.close();
  await mock.close();
});

const messages = [{ role: "user", content: "Merhaba" }];
const post = (payload: object) => app.inject({ method: "POST", url: "/api/v1/public/chat", payload });

test("a first message without a Turnstile token is refused before the model is called", async () => {
  const res = await post({ messages });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().code, "TURNSTILE_REQUIRED");
  assert.equal(mock.requests.length, 0);
});

test("a rejected token is refused", async () => {
  const res = await post({ messages, turnstileToken: "bad-token" });
  assert.equal(res.statusCode, 403);
  assert.equal(res.json().code, "TURNSTILE_FAILED");
  assert.equal(mock.requests.length, 0);
});

test("a good token opens a session; later messages need no new token", async () => {
  const first = await post({ messages, turnstileToken: "good-token" });
  assert.equal(first.statusCode, 200);
  const events = parseEvents(first.body);
  assert.equal(events[0].type, "session");
  const calls = siteverifyCalls.length;

  const second = await post({
    session: events[0].token,
    messages: [...messages, { role: "assistant", content: "Merhaba!" }, { role: "user", content: "Nasılsın?" }],
  });
  assert.equal(second.statusCode, 200);
  assert.equal(siteverifyCalls.length, calls, "no second siteverify call");
  assert.equal(mock.requests.length, 2);
});

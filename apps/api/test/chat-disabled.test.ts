import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

// Without ANTHROPIC_API_KEY the chat is off and the web hides it.
delete process.env.ANTHROPIC_API_KEY;

let app: FastifyInstance;

before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});

after(() => app?.close());

test("status says the chat is off", async () => {
  const res = await app.inject({ method: "GET", url: "/api/v1/public/chat/status" });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { enabled: false });
});

test("messages are refused with 503 CHAT_DISABLED", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/public/chat",
    payload: { messages: [{ role: "user", content: "Merhaba" }] },
  });
  assert.equal(res.statusCode, 503);
  assert.equal(res.json().code, "CHAT_DISABLED");
});

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { startMockAnthropic } from "./chat-mock-anthropic.ts";

// CHAT_MODEL switches to a larger model: it gets the server-side refusal
// fallback and the lower default effort.
const mock = await startMockAnthropic(() => ({ blocks: [{ type: "text", text: "Tamam." }] }));
process.env.ANTHROPIC_API_KEY = "test-anthropic-key-not-real";
process.env.ANTHROPIC_BASE_URL = mock.url;
process.env.CHAT_MODEL = "claude-opus-5-5";
delete process.env.CHAT_EFFORT;
delete process.env.TURNSTILE_SECRET_KEY;

let app: FastifyInstance;

before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});

after(async () => {
  await app?.close();
  await mock.close();
});

test("a larger model gets the refusal fallback and low effort", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/public/chat",
    payload: { messages: [{ role: "user", content: "Merhaba" }] },
  });
  assert.equal(res.statusCode, 200);
  const { body, headers } = mock.requests[0]!;
  assert.equal(body.model, "claude-opus-5-5");
  assert.equal(body.fallbacks, "default");
  assert.match(String(headers["anthropic-beta"]), /server-side-fallback-2026-07-01/);
  assert.deepEqual(body.output_config, { effort: "low" });
});

test("an unknown CHAT_MODEL value falls back to the default model", async () => {
  const { chatModel } = await import("../src/modules/chat/chat.agent.ts");
  const { env } = await import("../src/config/env.ts");
  const original = env.CHAT_MODEL;
  env.CHAT_MODEL = "gpt-5";
  try {
    assert.equal(chatModel(), "claude-haiku-5-5");
  } finally {
    env.CHAT_MODEL = original;
  }
});

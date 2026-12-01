/**
 * WEB_APP_URL is optional and only feeds e-mail links: a mistyped value (no scheme)
 * must be ignored, not crash the API at startup. Runs in its own process, so the
 * variable is set before env.ts is first imported.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WEB_APP_URL = "www.ahoyboat.com";

test("a WEB_APP_URL without http(s) is ignored instead of failing startup", async () => {
  const { env } = await import("../src/config/env.js");
  assert.equal(env.WEB_APP_URL, undefined);
});

test("e-mail links then fall back to WEB_ORIGIN or localhost", async () => {
  const { webUrl } = await import("../src/lib/mail/links.js");
  assert.match(webUrl("/hesabim"), /^https?:\/\/[^\s]+\/hesabim$/);
});

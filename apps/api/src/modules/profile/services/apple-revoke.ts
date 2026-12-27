import { importPKCS8, SignJWT } from "jose";
import { env } from "../../../config/env.js";

/**
 * "Sign in with Apple" permission of a closed account. Apple asks for it to be
 * withdrawn on deletion: the app sends a fresh one-time code, the code becomes
 * a refresh token, and the token is revoked. Needs the Apple key in the
 * settings (APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY).
 */

const TIMEOUT_MS = 8_000;

function configured(): boolean {
  return Boolean(env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY);
}

async function clientSecret(): Promise<string> {
  const key = await importPKCS8(env.APPLE_PRIVATE_KEY!, "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: env.APPLE_KEY_ID! })
    .setIssuer(env.APPLE_TEAM_ID!)
    .setSubject(env.APPLE_CLIENT_ID)
    .setAudience("https://appleid.apple.com")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
}

async function post(path: string, fields: Record<string, string>): Promise<Response> {
  return fetch(`${env.APPLE_AUTH_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.APPLE_CLIENT_ID, client_secret: await clientSecret(), ...fields }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** The code works once and for five minutes; null when Apple refuses it. */
async function exchange(code: string): Promise<string | null> {
  const res = await post("/auth/token", { code, grant_type: "authorization_code" });
  if (!res.ok) return null;
  const body = (await res.json()) as { refresh_token?: unknown };
  return typeof body.refresh_token === "string" ? body.refresh_token : null;
}

/** Safe to repeat: Apple also answers 200 for a token that is no longer valid. */
async function revoke(refreshToken: string): Promise<boolean> {
  const res = await post("/auth/revoke", { token: refreshToken, token_type_hint: "refresh_token" });
  return res.ok;
}

/** An object so tests can replace the calls. */
export const appleTokens = { configured, exchange, revoke };

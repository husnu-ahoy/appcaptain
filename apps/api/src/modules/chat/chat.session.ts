import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";

/**
 * A chat session is a signed, short-lived token handed out after the visitor
 * passed Turnstile once. Later messages carry the token instead of a fresh
 * Turnstile token, so a conversation needs one check, not one per message.
 *
 * The token is stateless (nothing is stored): payload.signature, both
 * base64url, signed with a key derived from JWT_SECRET for this purpose only.
 */

export const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_TOKEN_LENGTH = 300;

export interface ChatSession {
  id: string;
  expiresAt: number;
}

let signingKey: Buffer | undefined;

function key(): Buffer {
  signingKey ??= createHmac("sha256", env.JWT_SECRET).update("ahoy-chat-session/v1").digest();
  return signingKey;
}

function sign(payload: string): Buffer {
  return createHmac("sha256", key()).update(payload).digest();
}

export function issueSession(now = Date.now()): { token: string; session: ChatSession } {
  const session: ChatSession = { id: randomBytes(12).toString("base64url"), expiresAt: now + SESSION_TTL_MS };
  const payload = Buffer.from(JSON.stringify({ v: 1, sid: session.id, exp: session.expiresAt })).toString("base64url");
  return { token: `${payload}.${sign(payload).toString("base64url")}`, session };
}

/** The session the token stands for, or null when it is malformed, forged or expired. */
export function readSession(token: unknown, now = Date.now()): ChatSession | null {
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts as [string, string];

  const expected = sign(payload);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { v?: unknown; sid?: unknown; exp?: unknown };
    if (data.v !== 1 || typeof data.sid !== "string" || typeof data.exp !== "number") return null;
    if (data.exp <= now) return null;
    return { id: data.sid, expiresAt: data.exp };
  } catch {
    return null;
  }
}

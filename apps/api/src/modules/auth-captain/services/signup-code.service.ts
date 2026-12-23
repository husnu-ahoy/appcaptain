import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../../../config/env.js";
import { HttpError } from "../../../lib/errors.js";
import { RateLimiter } from "../../../lib/rate-limit.js";

/**
 * The 6-digit code that proves a new captain owns the e-mail address. No account
 * exists until the code comes back, so nobody can open one with somebody else's
 * address.
 *
 * Nothing is stored: the browser keeps a signed ticket with the address, the
 * expiry and a keyed digest of the code. The digest cannot be tried offline
 * without the server's key, and online a ticket takes five guesses, counted in
 * Postgres for every API instance (a database error refuses the guess).
 * Once the account exists a used ticket is worthless: the address is taken.
 */

export const SIGNUP_CODE_TTL_MS = 10 * 60 * 1000;
export const SIGNUP_CODE_TRIES = 5;

/** Longer than a ticket lives, so the count never starts again for one ticket. */
const triesLimiter = new RateLimiter("captain-signup-code:ticket", [{ limit: SIGNUP_CODE_TRIES, ms: 60 * 60 * 1000 }]);

const expired = () => new HttpError(400, "Bu kodun süresi doldu. Yeni bir kod iste.", "SIGNUP_CODE_EXPIRED");
const locked = () => new HttpError(400, "Çok fazla yanlış deneme yapıldı. Yeni bir kod iste.", "SIGNUP_CODE_LOCKED");

let cachedKey: Buffer | undefined;
/** Its own key, so a ticket can never pass for a reset link, an invitation or a session. */
function key(): Buffer {
  cachedKey ??= createHmac("sha256", env.JWT_SECRET).update("ahoy-captain-signup-code/v1").digest();
  return cachedKey;
}

const digest = (kind: "ticket" | "code", text: string) => createHmac("sha256", key()).update(`${kind}:${text}`).digest();

function same(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

const codeDigest = (code: string, nonce: string, email: string) => digest("code", `${nonce}:${email}:${code}`);

export interface IssuedSignupCode {
  /** Goes into the e-mail only; never into a response or a log. */
  code: string;
  ticket: string;
}

export function issueSignupCode(email: string, now = Date.now()): IssuedSignupCode {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const nonce = randomBytes(16).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ v: 1, email, exp: now + SIGNUP_CODE_TTL_MS, nonce, code: codeDigest(code, nonce, email).toString("base64url") })
  ).toString("base64url");
  return { code, ticket: `${payload}.${digest("ticket", payload).toString("base64url")}` };
}

interface Ticket {
  email: string;
  nonce: string;
  code: string;
}

function readTicket(ticket: string, now: number): Ticket | null {
  const [payload, signature, extra] = ticket.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  if (!same(Buffer.from(signature, "base64url"), digest("ticket", payload))) return null;
  // Signed by us, so the shape is ours.
  const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Ticket & { exp: number };
  return data.exp > now ? data : null;
}

/** Returns the proven address, or throws. The guess is counted before the code is compared. */
export async function verifySignupCode(ticket: string, code: string, now = Date.now()): Promise<string> {
  const data = readTicket(ticket, now);
  if (!data) throw expired();
  const tries = await triesLimiter.hit(data.nonce, { strict: true });
  if (!tries.ok) throw locked();
  if (!same(Buffer.from(data.code, "base64url"), codeDigest(code, data.nonce, data.email))) {
    const left = SIGNUP_CODE_TRIES - tries.count;
    if (left <= 0) throw locked();
    throw new HttpError(400, `Kod hatalı. ${left} deneme hakkın kaldı.`, "SIGNUP_CODE_WRONG");
  }
  return data.email;
}

import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { HttpError } from "./errors.js";
import type { RateLimiter } from "./rate-limit.js";

/**
 * 6-digit codes that prove somebody reads an e-mail address.
 *
 * Nothing is stored: the browser keeps a signed ticket with the subject (the
 * address), the expiry and a keyed digest of the code. The digest cannot be
 * tried offline without the server's key, and online a ticket takes five
 * guesses, counted in Postgres for every API instance (a database error refuses
 * the guess).
 */

export const EMAIL_CODE_TTL_MS = 10 * 60 * 1000;
export const EMAIL_CODE_TRIES = 5;

export interface IssuedEmailCode {
  /** Goes into the e-mail only; never into a response or a log. */
  code: string;
  ticket: string;
}

interface Ticket {
  email: string;
  nonce: string;
  code: string;
}

function same(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * `keyLabel` gives each use its own key, so a ticket of one never passes for
 * another. `tries` must count longer than a ticket lives.
 */
export function emailCodes(opts: { keyLabel: string; errorPrefix: string; tries: RateLimiter }) {
  const expired = () => new HttpError(400, "Bu kodun süresi doldu. Yeni bir kod iste.", `${opts.errorPrefix}_EXPIRED`);
  const locked = () => new HttpError(400, "Çok fazla yanlış deneme yapıldı. Yeni bir kod iste.", `${opts.errorPrefix}_LOCKED`);

  let cachedKey: Buffer | undefined;
  function key(): Buffer {
    cachedKey ??= createHmac("sha256", env.JWT_SECRET).update(opts.keyLabel).digest();
    return cachedKey;
  }
  const digest = (kind: "ticket" | "code", text: string) => createHmac("sha256", key()).update(`${kind}:${text}`).digest();
  const codeDigest = (code: string, nonce: string, subject: string) => digest("code", `${nonce}:${subject}:${code}`);

  function issue(subject: string, now = Date.now()): IssuedEmailCode {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const nonce = randomBytes(16).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({ v: 1, email: subject, exp: now + EMAIL_CODE_TTL_MS, nonce, code: codeDigest(code, nonce, subject).toString("base64url") })
    ).toString("base64url");
    return { code, ticket: `${payload}.${digest("ticket", payload).toString("base64url")}` };
  }

  function readTicket(ticket: string, now: number): Ticket | null {
    const [payload, signature, extra] = ticket.split(".");
    if (!payload || !signature || extra !== undefined) return null;
    if (!same(Buffer.from(signature, "base64url"), digest("ticket", payload))) return null;
    // Signed by us, so the shape is ours.
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Ticket & { exp: number };
    return data.exp > now ? data : null;
  }

  /** Returns the proven subject, or throws. The guess is counted before the code is compared. */
  async function verify(ticket: string, code: string, now = Date.now()): Promise<string> {
    const data = readTicket(ticket, now);
    if (!data) throw expired();
    const tries = await opts.tries.hit(data.nonce, { strict: true });
    if (!tries.ok) throw locked();
    if (!same(Buffer.from(data.code, "base64url"), codeDigest(code, data.nonce, data.email))) {
      const left = EMAIL_CODE_TRIES - tries.count;
      if (left <= 0) throw locked();
      throw new HttpError(400, `Kod hatalı. ${left} deneme hakkın kaldı.`, `${opts.errorPrefix}_WRONG`);
    }
    return data.email;
  }

  return { issue, verify };
}

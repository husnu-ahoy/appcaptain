import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

/**
 * The "Bültenden ayrıl" address in every newsletter e-mail: the subscriber's row id
 * plus our signature, so nobody can take another person off the list by guessing.
 * Nothing is stored and the e-mail address itself is not in the link.
 */

const CODE = /^([a-z0-9]{8,40})-([0-9a-f]{40})$/;

const signature = (subscriberId: string) =>
  createHmac("sha256", createHmac("sha256", env.JWT_SECRET).update("newsletter-link").digest())
    .update(subscriberId)
    .digest("hex")
    .slice(0, 40);

export const unsubscribeCode = (subscriberId: string): string => `${subscriberId}-${signature(subscriberId)}`;

/** The page's address on the website. */
export const unsubscribePath = (subscriberId: string): string => `/bulten/ayril/${unsubscribeCode(subscriberId)}`;

/** The subscriber's id, or null for a code we did not make. */
export function readUnsubscribeCode(code: string): string | null {
  const match = CODE.exec(code);
  if (!match) return null;
  const [, id, given] = match as unknown as [string, string, string];
  return timingSafeEqual(Buffer.from(given), Buffer.from(signature(id))) ? id : null;
}

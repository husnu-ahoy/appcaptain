import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

/**
 * The address of one booking's own page, sent to the guest by e-mail. Whoever
 * holds it can follow, accept, cancel and rate that booking without an account,
 * so it is signed with the server's key and never shown to the captain.
 * Nothing is stored: the same booking always has the same address.
 */

const ID = /^[a-z0-9]{8,40}$/i;
const SIGNATURE_CHARS = 40;

const signature = (bookingId: string) =>
  createHmac("sha256", createHmac("sha256", env.JWT_SECRET).update("booking-link").digest())
    .update(bookingId)
    .digest("hex")
    .slice(0, SIGNATURE_CHARS);

export const bookingLinkCode = (bookingId: string): string => `${bookingId}-${signature(bookingId)}`;

/** The page's address on the website. */
export const bookingPath = (bookingId: string): string => `/rezervasyon/${bookingLinkCode(bookingId)}`;

/** The booking's id, or null for an address we did not make. */
export function readBookingLink(code: string): string | null {
  const [id, given, extra] = code.split("-");
  if (!id || !given || extra !== undefined || !ID.test(id)) return null;
  const a = Buffer.from(given);
  const b = Buffer.from(signature(id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

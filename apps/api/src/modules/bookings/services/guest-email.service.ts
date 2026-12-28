import { createHmac, timingSafeEqual } from "node:crypto";
import type { BookingEmailCodeDTO, BookingEmailProofDTO } from "@ahoy/shared";
import { env } from "../../../config/env.js";
import { EMAIL_CODE_TRIES, EMAIL_CODE_TTL_MS, emailCodes } from "../../../lib/email-code.js";
import { HttpError } from "../../../lib/errors.js";
import { sendMail } from "../../../lib/mail/send.js";
import { bookingEmailCode } from "../../../lib/mail/templates/booking.js";
import { RateLimiter } from "../../../lib/rate-limit.js";

/**
 * A guest without an account shows that they read the address they typed
 * before the request reaches a captain: a 6-digit code by e-mail
 * (lib/email-code.ts), exchanged for a signed proof the browser sends along
 * with the booking. Nothing is stored. Signed-in customers skip it; Supabase
 * has confirmed their address.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Long enough to ask several boats in one sitting. */
const PROOF_TTL_MS = 24 * HOUR;

const codes = emailCodes({
  keyLabel: "ahoy-booking-email-code/v1",
  errorPrefix: "EMAIL_CODE",
  tries: new RateLimiter("booking-email-code:ticket", [{ limit: EMAIL_CODE_TRIES, ms: HOUR }]),
});
const ipLimiter = new RateLimiter("booking-email-code:ip", [{ limit: 10, ms: HOUR }]);
const addressLimiter = new RateLimiter("booking-email-code:email", [
  { limit: 5, ms: HOUR },
  { limit: 10, ms: 24 * HOUR },
]);
const verifyIpLimiter = new RateLimiter("booking-email-code:verify", [{ limit: 30, ms: 10 * MINUTE }]);
const TOO_MANY = "Kısa sürede çok fazla kod istendi. Biraz sonra tekrar dene.";

export async function sendBookingEmailCode(input: string, ip: string): Promise<BookingEmailCodeDTO> {
  const email = input.toLowerCase();
  await ipLimiter.assert(ip, TOO_MANY);
  await addressLimiter.assert(email, TOO_MANY);
  const { code, ticket } = codes.issue(email);
  const validMinutes = EMAIL_CODE_TTL_MS / MINUTE;
  const sent = await sendMail({ to: email, tag: "booking-email-code", ...bookingEmailCode({ code, validMinutes }) });
  if (!sent) throw new HttpError(503, "Doğrulama kodu şu an gönderilemedi. Biraz sonra tekrar dene.", "MAIL_FAILED");
  return { ticket, validMinutes };
}

export async function verifyBookingEmailCode(ticket: string, code: string, ip: string): Promise<BookingEmailProofDTO> {
  await verifyIpLimiter.assert(ip);
  return { proof: issueEmailProof(await codes.verify(ticket, code)) };
}

let cachedKey: Buffer | undefined;
const sign = (payload: string) => {
  cachedKey ??= createHmac("sha256", env.JWT_SECRET).update("ahoy-booking-email-proof/v1").digest();
  return createHmac("sha256", cachedKey).update(payload).digest();
};

export function issueEmailProof(email: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ email: email.toLowerCase(), exp: now + PROOF_TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload).toString("base64url")}`;
}

function proves(proof: string, email: string, now: number): boolean {
  const [payload, signature, extra] = proof.split(".");
  if (!payload || !signature || extra !== undefined) return false;
  const given = Buffer.from(signature, "base64url");
  const wanted = sign(payload);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return false;
  // Signed by us, so the shape is ours.
  const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { email: string; exp: number };
  return data.email === email && data.exp > now;
}

/** Refuses a booking for an address nobody has shown to be theirs. `accountEmail`: the signed-in customer's own. */
export function assertGuestEmail(guestEmail: string, opts: { accountEmail?: string | null; proof?: string | null }, now = Date.now()): void {
  const email = guestEmail.toLowerCase();
  if (opts.accountEmail?.toLowerCase() === email) return;
  if (opts.proof && proves(opts.proof, email, now)) return;
  throw new HttpError(403, "Talebini göndermeden önce e-posta adresini doğrulaman gerekiyor. Sayfayı yenileyip tekrar dene.", "EMAIL_NOT_VERIFIED");
}

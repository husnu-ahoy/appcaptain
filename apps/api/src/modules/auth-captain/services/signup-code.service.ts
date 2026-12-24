import { EMAIL_CODE_TRIES, EMAIL_CODE_TTL_MS, emailCodes, type IssuedEmailCode } from "../../../lib/email-code.js";
import { RateLimiter } from "../../../lib/rate-limit.js";

/**
 * The 6-digit code that proves a new captain owns the e-mail address (see
 * lib/email-code.ts). No account exists until the code comes back, so nobody can
 * open one with somebody else's address. Once the account exists a used ticket
 * is worthless: the address is taken.
 */

export const SIGNUP_CODE_TTL_MS = EMAIL_CODE_TTL_MS;
export const SIGNUP_CODE_TRIES = EMAIL_CODE_TRIES;
export type IssuedSignupCode = IssuedEmailCode;

const codes = emailCodes({
  keyLabel: "ahoy-captain-signup-code/v1",
  errorPrefix: "SIGNUP_CODE",
  tries: new RateLimiter("captain-signup-code:ticket", [{ limit: SIGNUP_CODE_TRIES, ms: 60 * 60 * 1000 }]),
});

export const issueSignupCode = codes.issue;
export const verifySignupCode = codes.verify;

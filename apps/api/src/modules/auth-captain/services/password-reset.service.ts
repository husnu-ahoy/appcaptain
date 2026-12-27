import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { authRepository, prisma } from "@ahoy/database";
import { env } from "../../../config/env.js";
import { HttpError } from "../../../lib/errors.js";
import { captainUrl } from "../../../lib/mail/links.js";
import { sendMail } from "../../../lib/mail/send.js";
import { captainPasswordChanged, captainPasswordReset } from "../../../lib/mail/templates/captain.js";
import { clearLoginLock } from "./auth.service.js";

/**
 * Captain "Şifremi unuttum".
 *
 * The reset link carries a signed token: { profile id, expiry, a fingerprint
 * of the current password hash }. Nothing is stored, and no schema change was
 * needed: once the password changes, the fingerprint no longer matches, so a
 * link works once and every older link dies with it. The update itself is a
 * compare-and-set on the old hash, so two tabs cannot both use one link.
 *
 * The token travels in the URL fragment (#token=...): browsers never send the
 * fragment to a server or in a Referer header, and the captain app's analytics
 * do not record it.
 */

export const RESET_TTL_MS = 60 * 60 * 1000;
/** Account invitations (a captain account the Ahoy team opened) stay valid for a week. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_TOKEN_LENGTH = 600;

const invalid = () => new HttpError(400, "Bu bağlantı geçersiz ya da süresi dolmuş. Yeni bir sıfırlama bağlantısı iste.", "RESET_LINK_INVALID");

/**
 * Reset links and invitation links are signed with different keys, so one can
 * never be used as the other.
 */
type TokenPurpose = "reset" | "invite";
const KEY_LABELS: Record<TokenPurpose, string> = {
  reset: "ahoy-captain-password-reset/v1",
  invite: "ahoy-captain-invite/v1",
};
const signingKeys = new Map<TokenPurpose, Buffer>();
function key(purpose: TokenPurpose): Buffer {
  let value = signingKeys.get(purpose);
  if (!value) {
    value = createHmac("sha256", env.JWT_SECRET).update(KEY_LABELS[purpose]).digest();
    signingKeys.set(purpose, value);
  }
  return value;
}

function sign(payload: string, purpose: TokenPurpose = "reset"): Buffer {
  return createHmac("sha256", key(purpose)).update(payload).digest();
}

function fingerprint(passwordHash: string): string {
  return createHash("sha256").update(`ahoy-reset-fp:${passwordHash}`).digest("base64url").slice(0, 22);
}

/**
 * An account without a password yet. The address is part of it: if the team
 * corrects a mistyped address, links already mailed to the old one stop working.
 */
function unsetFingerprint(email: string): string {
  return fingerprint(`unset:${email.trim().toLowerCase()}`);
}

function issue(purpose: TokenPurpose, sub: string, exp: number, fp: string): string {
  const payload = Buffer.from(JSON.stringify({ v: 1, sub, exp, fp })).toString("base64url");
  return `${payload}.${sign(payload, purpose).toString("base64url")}`;
}

export function issueResetToken(profile: { id: string; passwordHash: string }, now = Date.now()): string {
  return issue("reset", profile.id, now + RESET_TTL_MS, fingerprint(profile.passwordHash));
}

/** Link to set the first password of an account that has none yet. */
export function issueInviteToken(profile: { id: string; email: string }, now = Date.now()): string {
  return issue("invite", profile.id, now + INVITE_TTL_MS, unsetFingerprint(profile.email));
}

/** True while an invitation still fits the account: no password yet, same address. */
export function inviteMatches(fp: string, profile: { email: string | null; passwordHash: string | null }): boolean {
  if (profile.passwordHash || !profile.email) return false;
  const expected = Buffer.from(unsetFingerprint(profile.email));
  const given = Buffer.from(fp);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function readResetToken(token: unknown, now = Date.now()): { profileId: string; fp: string } | null {
  return read("reset", token, now);
}

export function readInviteToken(token: unknown, now = Date.now()): { profileId: string; fp: string } | null {
  return read("invite", token, now);
}

function read(purpose: TokenPurpose, token: unknown, now: number): { profileId: string; fp: string } | null {
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = sign(payload, purpose);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { v?: unknown; sub?: unknown; exp?: unknown; fp?: unknown };
    if (data.v !== 1 || typeof data.sub !== "string" || typeof data.exp !== "number" || typeof data.fp !== "string") return null;
    if (data.exp <= now) return null;
    return { profileId: data.sub, fp: data.fp };
  } catch {
    return null;
  }
}

/** Sends the link when a captain with a password has this e-mail; silent otherwise (no account probing). */
export async function requestPasswordReset(email: string): Promise<void> {
  const profile = await authRepository.findByEmail(email);
  if (!profile?.passwordHash || !profile.email || profile.deletedAt) return;
  const token = issueResetToken({ id: profile.id, passwordHash: profile.passwordHash });
  await sendMail({
    to: profile.email,
    tag: "captain-password-reset",
    ...captainPasswordReset({
      name: profile.fullName,
      url: captainUrl(`/sifre-yenile#token=${token}`),
      validMinutes: RESET_TTL_MS / 60_000,
    }),
  });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const data = readResetToken(token);
  if (!data) throw invalid();
  const profile = await authRepository.findById(data.profileId);
  if (!profile?.passwordHash || profile.deletedAt || fingerprint(profile.passwordHash) !== data.fp) throw invalid();

  const passwordHash = await bcrypt.hash(password, 10);
  // Compare-and-set: only if the hash is still the one the link was made for.
  const updated = await prisma.profile.updateMany({ where: { id: profile.id, passwordHash: profile.passwordHash }, data: { passwordHash } });
  if (updated.count !== 1) throw invalid();
  // Then every device signs in again; access tokens already issued expire within 30 minutes.
  await prisma.refreshToken.updateMany({ where: { userId: profile.id, revoked: false }, data: { revoked: true } });

  await clearLoginLock(profile.email);
  await sendMail({ to: profile.email, tag: "captain-password-changed", ...captainPasswordChanged({ name: profile.fullName }) });
}

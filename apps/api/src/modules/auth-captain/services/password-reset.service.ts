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
const MAX_TOKEN_LENGTH = 600;

const invalid = () => new HttpError(400, "Bu bağlantı geçersiz ya da süresi dolmuş. Yeni bir sıfırlama bağlantısı iste.", "RESET_LINK_INVALID");

let signingKey: Buffer | undefined;
function key(): Buffer {
  signingKey ??= createHmac("sha256", env.JWT_SECRET).update("ahoy-captain-password-reset/v1").digest();
  return signingKey;
}

function sign(payload: string): Buffer {
  return createHmac("sha256", key()).update(payload).digest();
}

function fingerprint(passwordHash: string): string {
  return createHash("sha256").update(`ahoy-reset-fp:${passwordHash}`).digest("base64url").slice(0, 22);
}

export function issueResetToken(profile: { id: string; passwordHash: string }, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: profile.id, exp: now + RESET_TTL_MS, fp: fingerprint(profile.passwordHash) })).toString(
    "base64url"
  );
  return `${payload}.${sign(payload).toString("base64url")}`;
}

export function readResetToken(token: unknown, now = Date.now()): { profileId: string; fp: string } | null {
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = sign(payload);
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
  if (!profile?.passwordHash || !profile.email) return;
  const token = issueResetToken({ id: profile.id, passwordHash: profile.passwordHash });
  await sendMail({
    to: profile.email,
    tag: "captain-password-reset",
    ...captainPasswordReset({
      name: profile.fullName,
      url: captainUrl(`/reset-password#token=${token}`),
      validMinutes: RESET_TTL_MS / 60_000,
    }),
  });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const data = readResetToken(token);
  if (!data) throw invalid();
  const profile = await authRepository.findById(data.profileId);
  if (!profile?.passwordHash || fingerprint(profile.passwordHash) !== data.fp) throw invalid();

  const passwordHash = await bcrypt.hash(password, 10);
  // Compare-and-set: only if the hash is still the one the link was made for.
  const updated = await prisma.profile.updateMany({ where: { id: profile.id, passwordHash: profile.passwordHash }, data: { passwordHash } });
  if (updated.count !== 1) throw invalid();
  // Then every device signs in again; access tokens already issued expire within 30 minutes.
  await prisma.refreshToken.updateMany({ where: { userId: profile.id, revoked: false }, data: { revoked: true } });

  clearLoginLock(profile.email);
  await sendMail({ to: profile.email, tag: "captain-password-changed", ...captainPasswordChanged({ name: profile.fullName }) });
}

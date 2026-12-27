import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { authRepository, prisma, toAuthUser } from "@ahoy/database";
import type { AuthSessionDTO, CaptainLoginInput, SignupCodeDTO, SignupInput, SignupVerifyInput } from "@ahoy/shared";
import { conflict, HttpError } from "../../../lib/errors.js";
import { env } from "../../../config/env.js";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { sendMail, sendMails } from "../../../lib/mail/send.js";
import { captainAccountClosed, captainAlreadyRegistered, captainPasswordChanged, captainSignupCode, captainWelcome } from "../../../lib/mail/templates/captain.js";
import { captainSignupForTeam } from "../../../lib/mail/templates/signups.js";
import { appleIdentity } from "./apple-identity.js";
import { googleIdentity, type GoogleIdentity } from "./google-identity.js";
import { rememberIdentity, type IdentityProvider } from "./captain-identity.js";
import { issueSignupCode, SIGNUP_CODE_TTL_MS, verifySignupCode } from "./signup-code.service.js";

function unauthorized(message: string) {
  return new HttpError(401, message, "UNAUTHORIZED");
}

/** Admin "Askıya al": the same answer on sign-in, refresh and every API call (audit A-05). */
export function accountSuspended() {
  return new HttpError(403, "Hesabınız askıya alındı. Destek ile iletişime geçin.", "ACCOUNT_SUSPENDED");
}

/** The captain closed the account: no way in, not even while its data is still there. */
export function accountDeleted() {
  return new HttpError(403, "Bu hesap silindi. Sorun varsa destek ile iletişime geç.", "ACCOUNT_DELETED");
}

/** Every way into an account ends here, after the proof of who is asking. */
function assertUsable(profile: { suspendedAt: Date | null; deletedAt?: Date | null }): void {
  if (profile.deletedAt) throw accountDeleted();
  if (profile.suspendedAt) throw accountSuspended();
}

const ACCESS_EXPIRES = "30m";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Oturum süreleri. Oturum her yenilemede uzamaz: bitiş anı girişte belirlenir ve
 * yenilenen anahtara aynen taşınır.
 *  - "Beni hatırla" işaretsiz: en geç 12 saat; 1 saat işlem yapılmazsa da kapanır
 *    (son yenilemeden bu yana geçen süre; panel boştayken yenileme yapmaz).
 *  - "Beni hatırla" ya da Google ile giriş: 7 gün, hareketsizlik sınırı yok.
 * Anahtarın başındaki "r." / "s." türü taşır; anahtarın özeti saklandığı için
 * değiştirilirse eşleşmez. Bu kural öncesinden kalan (öneksiz) anahtarlar bir kez
 * "Beni hatırla" sayılır ve en fazla 7 güne indirilir: kimse aniden atılmaz.
 */
export const SESSION_LIMITS = {
  idleMinutes: 60,
  shortHours: 12,
  rememberDays: 7,
} as const;

export interface SessionInfo {
  /** Oturumun en geç kapanacağı an (ISO). */
  expiresAt: string;
  /** İşlem yapılmazsa kaç dakikada kapanır; "Beni hatırla"da null. */
  idleMinutes: number | null;
  remember: boolean;
}

interface SessionOptions {
  remember: boolean;
  /** Yenilemede eski oturumun bitişi korunur. */
  expiresAt?: Date;
}

/**
 * Brute-force guards, shared by every API instance (audit A-14). Per address
 * every attempt counts; per e-mail only failures do: the attempt is counted up
 * front (so the 6th guess is refused before the password is compared) and a
 * successful sign-in wipes the count again.
 */
const loginIpLimiter = new RateLimiter("captain-login:ip", [{ limit: 20, ms: 15 * MINUTE }]);
const loginEmailLimiter = new RateLimiter("captain-login:email", [{ limit: 5, ms: 15 * MINUTE }]);
const LOGIN_LOCKED = "Çok fazla deneme. 15 dakika sonra tekrar dene.";

/**
 * Every sign-up attempt sends one e-mail (a "yeni kod gönder" counts too): enough
 * for a captain who mistypes, too few to flood an inbox or to keep guessing codes.
 */
const signupIpLimiter = new RateLimiter("captain-signup:ip", [
  { limit: 10, ms: HOUR },
  { limit: 30, ms: DAY },
]);
const signupEmailLimiter = new RateLimiter("captain-signup:email", [
  { limit: 3, ms: 15 * MINUTE },
  { limit: 6, ms: DAY },
]);
/** Guesses per address, on top of the five per code. */
const signupVerifyIpLimiter = new RateLimiter("captain-signup-verify:ip", [{ limit: 30, ms: 15 * MINUTE }]);

/** Refresh tokens are guessed only by brute force; a real client refreshes every 30 minutes. */
const refreshIpLimiter = new RateLimiter("captain-refresh:ip", [{ limit: 60, ms: 15 * MINUTE }]);

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateRefreshToken(remember: boolean): string {
  return `${remember ? "r" : "s"}.${randomBytes(32).toString("base64url")}`;
}

/** Anahtarın türü: "s." kısa oturum, "r." "Beni hatırla", öneksiz eski anahtar. */
function refreshTokenKind(token: string): "short" | "remember" | "legacy" {
  if (token.startsWith("s.")) return "short";
  if (token.startsWith("r.")) return "remember";
  return "legacy";
}

function sessionExpiry(remember: boolean, now = Date.now()): Date {
  return new Date(now + (remember ? SESSION_LIMITS.rememberDays * DAY : SESSION_LIMITS.shortHours * HOUR));
}

/** After a password reset or account activation the old failed attempts no longer count. */
export async function clearLoginLock(email: string): Promise<void> {
  await loginEmailLimiter.reset(email.toLowerCase());
}

async function issueSession(
  app: FastifyInstance,
  user: { id: string; email: string; fullName: string | null; role: import("@ahoy/shared").ProfileRole },
  options: SessionOptions = { remember: false }
): Promise<AuthSessionDTO & { session: SessionInfo }> {
  const accessToken = app.jwt.sign(
    { sub: user.id, role: user.role },
    { expiresIn: ACCESS_EXPIRES }
  );
  const expiresAt = options.expiresAt ?? sessionExpiry(options.remember);
  const refreshToken = generateRefreshToken(options.remember);
  await authRepository.saveRefreshToken(user.id, hashRefreshToken(refreshToken), expiresAt);
  return {
    accessToken,
    refreshToken,
    user: toAuthUser(user),
    session: {
      expiresAt: expiresAt.toISOString(),
      idleMinutes: options.remember ? null : SESSION_LIMITS.idleMinutes,
      remember: options.remember,
    },
  };
}

/** A new account: the welcome e-mail to the captain and a note to the team. Never throws. */
async function sendSignupMails(profile: { id: string; email: string; fullName: string | null }, via: "mail" | "google" | "apple"): Promise<void> {
  await sendMails([
    {
      to: profile.email,
      tag: "captain-welcome",
      idempotencyKey: `captain-welcome:${profile.id}`,
      ...captainWelcome({ name: profile.fullName }),
    },
    {
      to: env.MAIL_REPLY_TO,
      replyTo: profile.email,
      tag: "captain-signup-team",
      idempotencyKey: `captain-signup-team:${profile.id}`,
      ...captainSignupForTeam({ id: profile.id, name: profile.fullName, email: profile.email, via }),
    },
  ]);
}

/**
 * Step 1 of the sign-up form: e-mails a 6-digit code and opens nothing yet.
 * `ip` is the caller's address (req.ip); the limits run before anything is read.
 *
 * An address that already has an account gets the same answer and a different
 * e-mail ("hesabın zaten var", or that it is being deleted), so the form never tells who is registered.
 */
export async function startSignup(input: SignupInput, ip: string): Promise<SignupCodeDTO> {
  const email = input.email.toLowerCase();
  await signupIpLimiter.assert(ip);
  await signupEmailLimiter.assert(email, "Bu adrese kısa sürede çok fazla kod istendi. Biraz sonra tekrar dene.");

  const existing = await authRepository.findByEmail(email);
  const { code, ticket } = issueSignupCode(email);
  const validMinutes = SIGNUP_CODE_TTL_MS / MINUTE;
  const sent = await sendMail(
    existing?.deletedAt
      ? { to: email, tag: "captain-signup-closed", ...captainAccountClosed({ name: existing.fullName }) }
      : existing
      ? { to: email, tag: "captain-signup-existing", ...captainAlreadyRegistered({ name: existing.fullName }) }
      : { to: email, tag: "captain-signup-code", ...captainSignupCode({ name: input.fullName, code, validMinutes }) }
  );
  // Without the e-mail nobody can go on: say so instead of showing the code screen.
  if (!sent) throw new HttpError(503, "Doğrulama kodu şu an gönderilemedi. Biraz sonra tekrar dene.", "MAIL_FAILED");
  return { ticket, validMinutes };
}

/** Step 2: the right code opens the account and signs the captain in. */
export async function verifySignup(app: FastifyInstance, input: SignupVerifyInput, ip: string) {
  await signupVerifyIpLimiter.assert(ip);
  const email = await verifySignupCode(input.ticket, input.code);

  // Only the owner of the address gets this far, so this reveals nothing to others.
  if (await authRepository.findByEmail(email)) throw conflict("Bu e-posta zaten kayıtlı");
  const passwordHash = await bcrypt.hash(input.password, 10);
  const profile = await authRepository.createCaptain({ email, passwordHash, fullName: input.fullName });
  // No-op without a mail provider; never fails the signup.
  await sendSignupMails(profile, "mail");
  return issueSession(app, profile);
}

export async function login(app: FastifyInstance, input: CaptainLoginInput, ip: string) {
  const email = input.email.toLowerCase();
  await loginIpLimiter.assert(ip, LOGIN_LOCKED);
  await loginEmailLimiter.assert(email, LOGIN_LOCKED);

  const profile = await authRepository.findByEmail(email);
  if (!profile?.passwordHash) {
    throw unauthorized("E-posta veya şifre hatalı");
  }
  const ok = await bcrypt.compare(input.password, profile.passwordHash);
  if (!ok) {
    throw unauthorized("E-posta veya şifre hatalı");
  }
  // Only after the password matched: the state of an account is not public.
  assertUsable(profile);

  await loginEmailLimiter.reset(email);
  return issueSession(app, profile, { remember: input.rememberMe === true });
}

/** Each attempt costs a call to Supabase; a browser needs one per sign-in. */
const googleIpLimiter = new RateLimiter("captain-google:ip", [{ limit: 20, ms: 15 * MINUTE }]);

/**
 * "Google ile devam et" in the captain panel. The panel signs the person in with
 * Google through Supabase and sends the resulting access token here; it is
 * exchanged for the panel's own session (see google-identity.ts for what is
 * accepted). One button for both cases:
 *  - an existing captain with that address is signed in (Google has verified the
 *    address, which is the same proof a password-reset e-mail gives);
 *  - otherwise a captain account is opened without a password. Its owner can set
 *    one later through "Şifremi unuttum".
 * Team accounts (any role other than OWNER) keep to their password.
 */
export async function googleSignIn(app: FastifyInstance, accessToken: string, ip: string) {
  await googleIpLimiter.assert(ip, LOGIN_LOCKED);
  const identity = await googleIdentity.verify(accessToken);
  if (!identity) throw unauthorized("Google ile giriş doğrulanamadı. Lütfen tekrar dene.");
  return providerSignIn(app, "GOOGLE", identity, ip);
}

const appleIpLimiter = new RateLimiter("captain-apple:ip", [{ limit: 20, ms: 15 * MINUTE }]);

/**
 * "Apple ile devam et" in the phone app: the same exchange (apple-identity.ts).
 * `fullName` comes from the app, so it only ever names a new account.
 */
export async function appleSignIn(app: FastifyInstance, accessToken: string, fullName: string | null, ip: string) {
  await appleIpLimiter.assert(ip, LOGIN_LOCKED);
  const identity = await appleIdentity.verify(accessToken);
  if (!identity) throw unauthorized("Apple ile giriş doğrulanamadı. Lütfen tekrar dene.");
  return providerSignIn(app, "APPLE", { ...identity, fullName: fullName ?? identity.fullName }, ip);
}

async function providerSignIn(app: FastifyInstance, provider: IdentityProvider, identity: GoogleIdentity, ip: string) {
  const name = provider === "APPLE" ? "Apple" : "Google";
  const existing = await authRepository.findByEmail(identity.email);
  if (existing) {
    if (existing.role !== "OWNER") {
      throw new HttpError(403, `Bu hesap ${name} ile giriş yapamaz. E-posta ve şifrenle giriş yap.`, `${provider}_NOT_ALLOWED`);
    }
    assertUsable(existing);
    await rememberIdentity(existing.id, provider, identity);
    return issueSession(app, existing, { remember: true });
  }

  // A new account: the same sign-up limits as the form.
  await signupIpLimiter.assert(ip);
  await signupEmailLimiter.assert(identity.email);
  const profile = await authRepository.createCaptain({
    email: identity.email,
    passwordHash: null,
    fullName: identity.fullName,
  });
  await rememberIdentity(profile.id, provider, identity);
  await sendSignupMails(profile, provider === "APPLE" ? "apple" : "google");
  return issueSession(app, profile, { remember: true });
}

export async function refresh(app: FastifyInstance, refreshToken: string, ip: string) {
  await refreshIpLimiter.assert(ip);
  const hash = hashRefreshToken(refreshToken);
  const row = await authRepository.findRefreshToken(hash);
  const now = Date.now();
  if (!row || row.revoked || row.expiresAt.getTime() <= now) {
    throw unauthorized("Oturum süresi doldu");
  }
  const kind = refreshTokenKind(refreshToken);
  // Kısa oturum: son yenilemeden bu yana 1 saat geçtiyse kapanır.
  if (kind === "short" && now - row.createdAt.getTime() > SESSION_LIMITS.idleMinutes * MINUTE) {
    await authRepository.revokeRefreshToken(hash);
    throw new HttpError(401, "Uzun süre işlem yapılmadığı için oturumun kapandı.", "SESSION_IDLE");
  }
  // The presented token is spent either way: a suspended captain keeps no usable session.
  await authRepository.revokeRefreshToken(hash);
  const profile = await authRepository.findById(row.userId);
  if (!profile) throw unauthorized("Oturum süresi doldu");
  assertUsable(profile);
  const remember = kind !== "short";
  const cap = sessionExpiry(true, now);
  const expiresAt = kind === "legacy" && row.expiresAt > cap ? cap : row.expiresAt;
  return issueSession(app, profile, { remember, expiresAt });
}

export async function logout(refreshToken: string) {
  await authRepository.revokeRefreshToken(hashRefreshToken(refreshToken));
  return { ok: true };
}

export async function me(userId: string) {
  const profile = await authRepository.findById(userId);
  if (!profile) throw unauthorized("Unauthorized");
  return { user: toAuthUser(profile) };
}

/**
 * "Şifreni değiştir" in the captain panel. Needs the current password; every
 * other device is signed out (refresh tokens revoked) and this one gets a
 * fresh session, so the captain stays signed in where they made the change.
 */
export async function changePassword(
  app: FastifyInstance,
  userId: string,
  input: { currentPassword: string; newPassword: string }
) {
  const profile = await authRepository.findById(userId);
  if (!profile?.passwordHash) throw unauthorized("Unauthorized");
  const ok = await bcrypt.compare(input.currentPassword, profile.passwordHash);
  if (!ok) throw new HttpError(400, "Mevcut şifren hatalı.", "WRONG_PASSWORD");
  if (input.currentPassword === input.newPassword) {
    throw new HttpError(400, "Yeni şifren mevcut şifrenden farklı olmalı.", "SAME_PASSWORD");
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);
  // Compare-and-set, as in the reset flow: two tabs cannot both change it.
  const updated = await prisma.profile.updateMany({
    where: { id: profile.id, passwordHash: profile.passwordHash },
    data: { passwordHash },
  });
  if (updated.count !== 1) throw conflict("Şifren bu sırada başka bir yerden değişti. Sayfayı yenileyip tekrar dene.");
  await prisma.refreshToken.updateMany({ where: { userId: profile.id, revoked: false }, data: { revoked: true } });

  await sendMail({ to: profile.email, tag: "captain-password-changed", ...captainPasswordChanged({ name: profile.fullName }) });
  return issueSession(app, profile);
}

export const REFRESH_COOKIE = env.REFRESH_COOKIE_NAME;

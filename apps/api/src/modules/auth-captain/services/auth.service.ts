import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { authRepository, prisma, toAuthUser } from "@ahoy/database";
import type { AuthSessionDTO, CaptainLoginInput, SignupInput } from "@ahoy/shared";
import { conflict, HttpError } from "../../../lib/errors.js";
import { env } from "../../../config/env.js";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { sendMail } from "../../../lib/mail/send.js";
import { captainPasswordChanged, captainWelcome } from "../../../lib/mail/templates/captain.js";

function unauthorized(message: string) {
  return new HttpError(401, message, "UNAUTHORIZED");
}

/** Admin "Askıya al": the same answer on sign-in, refresh and every API call (audit A-05). */
export function accountSuspended() {
  return new HttpError(403, "Hesabınız askıya alındı. Destek ile iletişime geçin.", "ACCOUNT_SUSPENDED");
}

const REFRESH_DAYS_DEFAULT = 30;
const REFRESH_DAYS_REMEMBER = 30;
const ACCESS_EXPIRES = "30m";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Brute-force guards, shared by every API instance (audit A-14). Per address
 * every attempt counts; per e-mail only failures do: the attempt is counted up
 * front (so the 6th guess is refused before the password is compared) and a
 * successful sign-in wipes the count again.
 */
const loginIpLimiter = new RateLimiter("captain-login:ip", [{ limit: 20, ms: 15 * MINUTE }]);
const loginEmailLimiter = new RateLimiter("captain-login:email", [{ limit: 5, ms: 15 * MINUTE }]);
const LOGIN_LOCKED = "Çok fazla deneme. 15 dakika sonra tekrar dene.";

/** Sign-ups create rows and send a welcome e-mail: a few per address, three a day per e-mail. */
const signupIpLimiter = new RateLimiter("captain-signup:ip", [
  { limit: 5, ms: HOUR },
  { limit: 20, ms: DAY },
]);
const signupEmailLimiter = new RateLimiter("captain-signup:email", [{ limit: 3, ms: DAY }]);

/** Refresh tokens are guessed only by brute force; a real client refreshes every 30 minutes. */
const refreshIpLimiter = new RateLimiter("captain-refresh:ip", [{ limit: 60, ms: 15 * MINUTE }]);

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

function refreshExpiry(rememberMe?: boolean): Date {
  const days = rememberMe ? REFRESH_DAYS_REMEMBER : REFRESH_DAYS_DEFAULT;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

/** After a password reset or account activation the old failed attempts no longer count. */
export async function clearLoginLock(email: string): Promise<void> {
  await loginEmailLimiter.reset(email.toLowerCase());
}

async function issueSession(
  app: FastifyInstance,
  user: { id: string; email: string; fullName: string | null; role: import("@ahoy/shared").ProfileRole },
  rememberMe?: boolean
): Promise<AuthSessionDTO> {
  const accessToken = app.jwt.sign(
    { sub: user.id, role: user.role },
    { expiresIn: ACCESS_EXPIRES }
  );
  const refreshToken = generateRefreshToken();
  await authRepository.saveRefreshToken(
    user.id,
    hashRefreshToken(refreshToken),
    refreshExpiry(rememberMe)
  );
  return {
    accessToken,
    refreshToken,
    user: toAuthUser(user),
  };
}

/** `ip` is the caller's address (req.ip); the limits run before anything is read or written. */
export async function signup(app: FastifyInstance, input: SignupInput, ip: string) {
  await signupIpLimiter.assert(ip);
  await signupEmailLimiter.assert(input.email.toLowerCase());

  const existing = await authRepository.findByEmail(input.email);
  if (existing) {
    throw conflict("Bu e-posta zaten kayıtlı");
  }
  const passwordHash = await bcrypt.hash(input.password, 10);
  const profile = await authRepository.createCaptain({
    email: input.email,
    passwordHash,
    fullName: input.fullName,
  });
  // No-op without a mail provider; never fails the signup.
  await sendMail({
    to: profile.email,
    tag: "captain-welcome",
    idempotencyKey: `captain-welcome:${profile.id}`,
    ...captainWelcome({ name: profile.fullName }),
  });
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
  if (profile.suspendedAt) throw accountSuspended();

  await loginEmailLimiter.reset(email);
  return issueSession(app, profile, input.rememberMe);
}

export async function refresh(app: FastifyInstance, refreshToken: string, ip: string) {
  await refreshIpLimiter.assert(ip);
  const hash = hashRefreshToken(refreshToken);
  const row = await authRepository.findRefreshToken(hash);
  if (!row || row.revoked || row.expiresAt < new Date()) {
    throw unauthorized("Oturum süresi doldu");
  }
  // The presented token is spent either way: a suspended captain keeps no usable session.
  await authRepository.revokeRefreshToken(hash);
  const profile = await authRepository.findById(row.userId);
  if (!profile) throw unauthorized("Oturum süresi doldu");
  if (profile.suspendedAt) throw accountSuspended();
  return issueSession(app, profile);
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

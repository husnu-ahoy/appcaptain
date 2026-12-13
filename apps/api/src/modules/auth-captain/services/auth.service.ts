import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { authRepository, prisma, toAuthUser } from "@ahoy/database";
import type { AuthSessionDTO, CaptainLoginInput, SignupInput } from "@ahoy/shared";
import { conflict, HttpError } from "../../../lib/errors.js";
import { env } from "../../../config/env.js";
import { sendMail } from "../../../lib/mail/send.js";
import { captainPasswordChanged, captainWelcome } from "../../../lib/mail/templates/captain.js";

function unauthorized(message: string) {
  return new HttpError(401, message, "UNAUTHORIZED");
}

const REFRESH_DAYS_DEFAULT = 30;
const REFRESH_DAYS_REMEMBER = 30;
const ACCESS_EXPIRES = "30m";

/** In-memory brute-force guard (per email). */
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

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

function assertNotLocked(email: string) {
  const row = loginAttempts.get(email.toLowerCase());
  if (row && row.lockedUntil > Date.now()) {
    throw unauthorized("Çok fazla deneme. 15 dakika sonra tekrar dene.");
  }
}

function recordFailedLogin(email: string) {
  const key = email.toLowerCase();
  const row = loginAttempts.get(key) ?? { count: 0, lockedUntil: 0 };
  row.count += 1;
  if (row.count >= 5) {
    row.lockedUntil = Date.now() + 15 * 60 * 1000;
    row.count = 0;
  }
  loginAttempts.set(key, row);
}

function clearLoginAttempts(email: string) {
  loginAttempts.delete(email.toLowerCase());
}

/** After a password reset the old failed attempts no longer count. */
export function clearLoginLock(email: string) {
  clearLoginAttempts(email);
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

export async function signup(app: FastifyInstance, input: SignupInput) {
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

export async function login(app: FastifyInstance, input: CaptainLoginInput) {
  assertNotLocked(input.email);
  const profile = await authRepository.findByEmail(input.email);
  if (!profile?.passwordHash) {
    recordFailedLogin(input.email);
    throw unauthorized("E-posta veya şifre hatalı");
  }
  const ok = await bcrypt.compare(input.password, profile.passwordHash);
  if (!ok) {
    recordFailedLogin(input.email);
    throw unauthorized("E-posta veya şifre hatalı");
  }
  clearLoginAttempts(input.email);
  return issueSession(app, profile, input.rememberMe);
}

export async function refresh(app: FastifyInstance, refreshToken: string) {
  const hash = hashRefreshToken(refreshToken);
  const row = await authRepository.findRefreshToken(hash);
  if (!row || row.revoked || row.expiresAt < new Date()) {
    throw unauthorized("Oturum süresi doldu");
  }
  await authRepository.revokeRefreshToken(hash);
  const profile = await authRepository.findById(row.userId);
  if (!profile) throw unauthorized("Oturum süresi doldu");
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

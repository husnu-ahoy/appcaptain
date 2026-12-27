import bcrypt from "bcryptjs";
import { authRepository, prisma } from "@ahoy/database";
import { badRequest, conflict, HttpError, notFound } from "../../../lib/errors.js";
import { captainUrl } from "../../../lib/mail/links.js";
import { consoleMailLogger, sendMail, type MailLogger } from "../../../lib/mail/send.js";
import { captainAccountActivated, captainAccountInvite } from "../../../lib/mail/templates/captain.js";
import { clearLoginLock } from "./auth.service.js";
import * as passwordReset from "./password-reset.service.js";

/**
 * Captain accounts opened by the Ahoy team (admin panel) start without a
 * password. The captain receives an invitation e-mail whose link sets the
 * first password ("hesabı etkinleştir"); after that the account works like any
 * other: e-mail + password sign-in, "Şifremi unuttum", password change.
 *
 * Like reset links, invitation links are stateless signed tokens (see
 * password-reset.service.ts): valid for INVITE_TTL_MS, and dead once a
 * password exists or the account's e-mail address changes. The token travels
 * in the URL fragment (#token=...), which browsers never send to a server.
 */

const inviteInvalid = () =>
  new HttpError(
    400,
    "Bu davet bağlantısı geçersiz ya da süresi dolmuş. Giriş sayfasındaki \"Şifremi unuttum\" ile yeni bir bağlantı isteyebilirsin.",
    "INVITE_LINK_INVALID"
  );

const INVITE_DAYS = passwordReset.INVITE_TTL_MS / (24 * 60 * 60 * 1000);

export interface InviteResult {
  emailSent: boolean;
  expiresAt: string;
}

/**
 * Mails a fresh invitation to a captain who has not set a password yet.
 * `reason: "team"` is the admin panel's button; "self" is the captain's own
 * "Şifremi unuttum" request.
 */
export async function sendCaptainInvite(
  profileId: string,
  opts: { reason: "team" | "self"; note?: string | null; log?: MailLogger }
): Promise<InviteResult> {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      passwordHash: true,
      isVerified: true,
      suspendedAt: true,
      deletedAt: true,
      boats: { select: { title: true, status: true }, orderBy: { createdAt: "asc" }, take: 10 },
    },
  });
  if (!profile) throw notFound("Kaptan bulunamadı");
  if (profile.role !== "OWNER") throw badRequest("Bu hesap bir kaptan hesabı değil");
  if (!profile.email) throw badRequest("Kaptanın e-posta adresi yok");
  if (profile.passwordHash) {
    throw conflict("Kaptan hesabını zaten etkinleştirmiş; şifresini kendisi belirledi.");
  }
  if (profile.deletedAt) throw conflict("Kaptan bu hesabı sildi. Davet gönderilemez.");
  // The admin panel's "Askıya al" sets suspendedAt (and, historically, isVerified=false).
  if (profile.suspendedAt || !profile.isVerified) throw conflict("Hesap askıda. Davet göndermeden önce askıyı kaldır.");

  const now = Date.now();
  const token = passwordReset.issueInviteToken({ id: profile.id, email: profile.email }, now);
  const emailSent = await sendMail(
    {
      to: profile.email,
      tag: opts.reason === "team" ? "captain-invite" : "captain-invite-self",
      ...captainAccountInvite({
        name: profile.fullName,
        email: profile.email,
        url: captainUrl(`/aktivasyon#token=${token}`),
        validDays: INVITE_DAYS,
        boats: profile.boats,
        note: opts.note,
        reason: opts.reason,
      }),
    },
    opts.log ?? consoleMailLogger
  );
  return { emailSent, expiresAt: new Date(now + passwordReset.INVITE_TTL_MS).toISOString() };
}

/**
 * "Şifremi unuttum": a reset link for accounts with a password, a fresh
 * invitation for captain accounts that never set one. Silent otherwise, so the
 * form never reveals which addresses have accounts.
 */
export async function requestAccountEmail(email: string): Promise<void> {
  const profile = await authRepository.findByEmail(email);
  if (!profile?.email || profile.deletedAt) return;
  if (profile.passwordHash) {
    await passwordReset.requestPasswordReset(email);
    return;
  }
  if (profile.role !== "OWNER") return;
  try {
    await sendCaptainInvite(profile.id, { reason: "self" });
  } catch {
    // The answer is the same either way; nothing to tell the visitor.
  }
}

async function loadInvited(token: string) {
  const data = passwordReset.readInviteToken(token);
  if (!data) throw inviteInvalid();
  const profile = await prisma.profile.findUnique({
    where: { id: data.profileId },
    select: { id: true, email: true, fullName: true, role: true, passwordHash: true, isVerified: true, suspendedAt: true, deletedAt: true },
  });
  if (
    !profile ||
    profile.role !== "OWNER" ||
    profile.suspendedAt ||
    profile.deletedAt ||
    !profile.isVerified ||
    !passwordReset.inviteMatches(data.fp, profile)
  ) {
    throw inviteInvalid();
  }
  return { ...profile, email: profile.email! };
}

/** What the activation page shows before the captain picks a password. */
export async function inspectInvite(token: string): Promise<{ email: string; fullName: string | null }> {
  const profile = await loadInvited(token);
  return { email: profile.email, fullName: profile.fullName };
}

/** Sets the first password. The link dies with it (the account now has a password). */
export async function activateAccount(token: string, password: string): Promise<{ email: string }> {
  const profile = await loadInvited(token);
  const passwordHash = await bcrypt.hash(password, 10);
  // Compare-and-set: only while the account still has no password, so a link works once.
  const updated = await prisma.profile.updateMany({
    where: { id: profile.id, passwordHash: null },
    data: { passwordHash },
  });
  if (updated.count !== 1) throw inviteInvalid();

  await clearLoginLock(profile.email);
  await sendMail({ to: profile.email, tag: "captain-account-activated", ...captainAccountActivated({ name: profile.fullName }) });
  return { email: profile.email };
}

import bcrypt from "bcryptjs";
import { BoatStatus, BookingStatus, ExperienceStatus } from "@ahoy/shared";
import { prisma } from "@ahoy/database";
import { env } from "../../../config/env.js";
import { HttpError, notFound } from "../../../lib/errors.js";
import { sendMail } from "../../../lib/mail/send.js";
import { captainDeletionConfirmed } from "../../../lib/mail/templates/captain.js";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { accountDeleted } from "../../auth-captain/services/auth.service.js";
import { settleBookings } from "../../bookings/services/lifecycle.service.js";
import { appleTokens } from "./apple-revoke.js";

/**
 * A captain closes the account from the phone app (App Store rule 5.1.1(v)).
 *
 * At once: no way in, listings off the site, every session and phone gone.
 * After 30 days the daily job (account-purge.service.ts) removes the personal
 * data. Bookings and payments stay: the law wants them kept.
 */

const DAY_MS = 86_400_000;
export const PURGE_AFTER_DAYS = 30;

/** Someone is still waiting for an answer or a tour. */
const OPEN = [BookingStatus.PENDING, BookingStatus.OFFERED, BookingStatus.APPROVED];

/** The password is asked again here, so guesses are counted per account. */
const attemptLimiter = new RateLimiter("captain-deletion:id", [{ limit: 5, ms: 15 * 60 * 1000 }]);

export async function getDeletionInfo(captainId: string) {
  // Overdue requests and finished tours must not stand in the way.
  await settleBookings({ captainId }, 100);
  const [profile, appleLinked, openBookings, boats, experiences] = await Promise.all([
    prisma.profile.findUnique({ where: { id: captainId }, select: { passwordHash: true } }),
    prisma.captainIdentity.count({ where: { profileId: captainId, provider: "APPLE" } }),
    prisma.booking.count({ where: { captainId, status: { in: OPEN } } }),
    prisma.boat.count({ where: { ownerId: captainId, status: BoatStatus.ACTIVE } }),
    prisma.experience.count({ where: { captainId, status: ExperienceStatus.ACTIVE } }),
  ]);
  if (!profile) throw notFound("Profil bulunamadı");
  return {
    hasPassword: Boolean(profile.passwordHash),
    appleLinked: appleLinked > 0,
    openBookings,
    publishedListings: boats + experiences,
  };
}

export async function requestDeletion(
  captainId: string,
  input: { password?: string; appleAuthorizationCode?: string }
): Promise<{ purgeAt: string }> {
  await attemptLimiter.assert(captainId);
  const profile = await prisma.profile.findUnique({
    where: { id: captainId },
    select: { email: true, fullName: true, passwordHash: true, deletedAt: true },
  });
  if (!profile) throw notFound("Profil bulunamadı");
  if (profile.deletedAt) throw accountDeleted();
  // 400, not 401: the app reads 401 as "signed out".
  if (profile.passwordHash && !(await bcrypt.compare(input.password ?? "", profile.passwordHash))) {
    throw new HttpError(400, "Şifren hatalı. Tekrar dene.", "WRONG_PASSWORD");
  }

  await settleBookings({ captainId }, 100);
  const appleLinked = (await prisma.captainIdentity.count({ where: { profileId: captainId, provider: "APPLE" } })) > 0;
  const now = new Date();
  const purgeAt = new Date(now.getTime() + PURGE_AFTER_DAYS * DAY_MS);

  await prisma.$transaction(async (tx) => {
    // The lock a new booking takes (createIfAvailable): none can start while we count.
    await tx.$queryRaw`SELECT "id" FROM "boats" WHERE "ownerId" = ${captainId}::uuid ORDER BY "id" FOR UPDATE`;
    if ((await tx.booking.count({ where: { captainId, status: { in: OPEN } } })) > 0) {
      throw new HttpError(409, "Bekleyen talebin ya da yaklaşan turun var. Bunlar bitince hesabını silebilirsin.", "OPEN_BOOKINGS");
    }
    const { count } = await tx.profile.updateMany({ where: { id: captainId, deletedAt: null }, data: { deletedAt: now } });
    if (count === 0) throw accountDeleted();
    await tx.boat.updateMany({
      where: { ownerId: captainId, status: { in: [BoatStatus.ACTIVE, BoatStatus.PENDING_REVIEW] } },
      data: { status: BoatStatus.SUSPENDED },
    });
    await tx.experience.updateMany({
      where: { captainId, status: { in: [ExperienceStatus.ACTIVE, ExperienceStatus.APPROVED, ExperienceStatus.PENDING_REVIEW] } },
      data: { status: ExperienceStatus.PAUSED },
    });
    await tx.refreshToken.deleteMany({ where: { userId: captainId } });
    await tx.pushDevice.deleteMany({ where: { captainId } });
    const deletion = { requestedAt: now, purgeAt, purgedAt: null, appleStatus: appleLinked ? "PENDING" : "NONE", appleRefreshToken: null, appleAttempts: 0 };
    await tx.accountDeletion.upsert({ where: { profileId: captainId }, create: { profileId: captainId, ...deletion }, update: deletion });
  });

  // The account is closed; nothing below may undo that.
  if (appleLinked) await withdrawApple(captainId, input.appleAuthorizationCode);
  if (profile.email) {
    await sendMail({
      to: profile.email,
      tag: "captain-deletion",
      replyTo: env.MAIL_REPLY_TO,
      idempotencyKey: `captain-deletion:${captainId}`,
      ...captainDeletionConfirmed({ name: profile.fullName, purgeAt, appleLinked }),
    });
  }
  return { purgeAt: purgeAt.toISOString() };
}

/** The code lives for five minutes, so it is exchanged now; a token Apple would not revoke is tried again daily. */
async function withdrawApple(profileId: string, code: string | undefined): Promise<void> {
  let token: string | null = null;
  let done = false;
  try {
    if (code && appleTokens.configured()) token = await appleTokens.exchange(code);
    if (token) done = await appleTokens.revoke(token);
  } catch (err) {
    console.error("account deletion: apple not told", err instanceof Error ? err.name : "unknown");
  }
  try {
    await prisma.accountDeletion.update({
      where: { profileId },
      data: done
        ? { appleStatus: "DONE", appleRefreshToken: null }
        : token
          ? { appleStatus: "PENDING", appleRefreshToken: token, appleAttempts: 1 }
          : { appleStatus: "FAILED" },
    });
  } catch (err) {
    console.error("account deletion: apple state not saved", err instanceof Error ? err.name : "unknown");
  }
}

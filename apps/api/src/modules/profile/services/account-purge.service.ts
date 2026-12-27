import { Prisma, prisma } from "@ahoy/database";
import { appleTokens } from "./apple-revoke.js";
import { accountFiles } from "./account-files.js";

/**
 * Daily: closed accounts whose 30 days are over lose their personal data.
 * The profile row itself stays, empty: past bookings and payments hang on it.
 */

const APPLE_ATTEMPTS = 10;

export async function purgeDueAccounts(now = new Date(), limit = 20): Promise<{ purged: number; failed: number }> {
  const due = await prisma.accountDeletion.findMany({
    where: { purgedAt: null, purgeAt: { lte: now } },
    orderBy: { purgeAt: "asc" },
    take: limit,
    select: { profileId: true },
  });
  let purged = 0;
  let failed = 0;
  for (const { profileId } of due) {
    try {
      await purgeAccount(profileId, now);
      purged++;
    } catch (err) {
      failed++;
      console.error("account purge failed", { profileId, error: err instanceof Error ? err.name : "unknown" });
    }
  }
  return { purged, failed };
}

/** Files and sign-in first: their addresses are gone once the rows are. Every step can be repeated. */
async function purgeAccount(profileId: string, now: Date): Promise<void> {
  const profile = await prisma.profile.findUniqueOrThrow({
    where: { id: profileId },
    select: {
      email: true,
      deletedAt: true,
      boats: { select: { id: true, structuredRules: true } },
      kycDocuments: { select: { publicUrl: true } },
      identities: { select: { authUserId: true, createdHere: true } },
      experiences: { select: { id: true, planSteps: true } },
    },
  });
  // Never touch an account that is open.
  if (!profile.deletedAt) throw new Error("account is open");
  const boatIds = profile.boats.map((b) => b.id);

  await accountFiles.removeAll({
    captainId: profileId,
    boatIds,
    documentUrls: profile.kycDocuments.map((d) => d.publicUrl),
  });
  if (!(await isAlsoGuest(profile.email))) {
    for (const id of new Set(profile.identities.filter((i) => i.createdHere).map((i) => i.authUserId))) {
      await accountFiles.removeSignIn(id);
    }
  }

  await prisma.$transaction(async (tx) => {
    const own = { captainId: profileId };
    await tx.kycDocument.deleteMany({ where: { profileId } });
    await tx.boatDocument.deleteMany({ where: { boatId: { in: boatIds } } });
    await tx.boatPhoto.deleteMany({ where: { boatId: { in: boatIds } } });
    await tx.boatFeatureValue.deleteMany({ where: { boatId: { in: boatIds }, featureKey: "boat_plan" } });
    await tx.boat.updateMany({ where: { id: { in: boatIds } }, data: { checkInNotes: null, checkOutNotes: null } });
    for (const { id, structuredRules } of profile.boats) {
      if (!isRecord(structuredRules) || !("boat_plan" in structuredRules)) continue;
      const { boat_plan: _plan, ...rest } = structuredRules;
      await tx.boat.update({ where: { id }, data: { structuredRules: rest as Prisma.InputJsonValue } });
    }

    await tx.experience.updateMany({ where: own, data: { emergencyContactPhone: null, coverPhotoUrl: "", photoUrls: [], videoUrl: null } });
    for (const { id, planSteps } of profile.experiences) {
      if (!Array.isArray(planSteps)) continue;
      const steps = planSteps.map((step) => (isRecord(step) ? { ...step, photoUrl: null } : step));
      await tx.experience.update({ where: { id }, data: { planSteps: steps as Prisma.InputJsonValue } });
    }

    await tx.guestMessage.updateMany({
      where: { senderType: "CAPTAIN", conversation: own },
      data: { senderName: "Kaptan" },
    });
    await tx.broadcastDelivery.updateMany({
      where: { OR: [{ recipientId: profileId }, ...(profile.email ? [{ recipientEmail: profile.email }] : [])] },
      data: { recipientEmail: "", recipientName: null, recipientId: null },
    });
    await tx.captainCalendarSettings.deleteMany({ where: own });
    await tx.conversationBlock.deleteMany({ where: own });
    await tx.pushDevice.deleteMany({ where: own });
    await tx.pushSettings.deleteMany({ where: own });
    await tx.captainIdentity.deleteMany({ where: { profileId } });
    await tx.refreshToken.deleteMany({ where: { userId: profileId } });

    await tx.profile.update({
      where: { id: profileId },
      data: {
        email: null,
        passwordHash: null,
        fullName: null,
        phone: null,
        address: null,
        companyName: null,
        avatarUrl: null,
        kycStatus: null,
        badge: null,
        publicProfile: Prisma.DbNull,
        isVerified: false,
      },
    });
    await tx.accountDeletion.update({ where: { profileId }, data: { purgedAt: now, appleRefreshToken: null } });
  });
}

/** The same Google/Apple user may also rent boats on the website; that account is not ours to delete. */
async function isAlsoGuest(email: string | null): Promise<boolean> {
  if (!email) return false;
  const guestEmail = { equals: email, mode: "insensitive" as const };
  const [bookings, conversations] = await Promise.all([
    prisma.booking.count({ where: { guestEmail } }),
    prisma.guestConversation.count({ where: { guestEmail } }),
  ]);
  return bookings + conversations > 0;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Apple was unreachable when the account was closed. */
export async function retryApple(limit = 20): Promise<{ told: number }> {
  if (!appleTokens.configured()) return { told: 0 };
  const rows = await prisma.accountDeletion.findMany({
    where: { appleStatus: "PENDING", appleRefreshToken: { not: null } },
    take: limit,
    select: { profileId: true, appleRefreshToken: true, appleAttempts: true },
  });
  let told = 0;
  for (const row of rows) {
    const done = await appleTokens.revoke(row.appleRefreshToken!).catch(() => false);
    if (done) told++;
    const givenUp = !done && row.appleAttempts + 1 >= APPLE_ATTEMPTS;
    await prisma.accountDeletion.update({
      where: { profileId: row.profileId },
      data: {
        appleAttempts: { increment: 1 },
        ...(done || givenUp ? { appleStatus: done ? "DONE" : "FAILED", appleRefreshToken: null } : {}),
      },
    });
  }
  return { told };
}

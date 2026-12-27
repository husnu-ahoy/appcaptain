import { createHash, randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authRepository, prisma, type Prisma } from "@ahoy/database";
import { createAuditLog } from "../audit.js";
import { ownerDeleted } from "../deleted-owner.js";
import { HttpError } from "../../../lib/errors.js";
import { sendPasswordResetEmail, sendOwnerWarningEmail } from "../../../lib/email.js";
import { pageParams } from "../../../lib/query.js";

const suspendSchema = z.object({
  suspend: z.boolean(),
});

const guestSuspendSchema = z.object({
  suspend: z.boolean(),
  permanent: z.boolean().optional(),
});

/** Name, phone and totals of the guests with these addresses, in the given order. */
async function summarizeGuests(emails: string[]) {
  const rows = await prisma.booking.findMany({
    where: { guestEmail: { in: emails } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      guestEmail: true,
      guestName: true,
      guestPhone: true,
      createdAt: true,
      bookingPayment: { select: { status: true, amount: true } },
    },
  });
  return emails.flatMap((email) => {
    const mine = rows.filter((r) => r.guestEmail === email);
    const latest = mine[0];
    if (!latest) return [];
    const paid = mine.reduce(
      (sum, { bookingPayment: p }) => sum + (p && (p.status === "PAID" || p.status === "PAYOUT_SENT") ? p.amount : 0),
      0
    );
    return [
      {
        id: latest.id,
        email,
        name: latest.guestName,
        phone: mine.find((r) => r.guestPhone)?.guestPhone ?? null,
        bookingCount: mine.length,
        paid,
        lastBookingAt: latest.createdAt,
      },
    ];
  });
}

export async function adminUsersRoutes(app: FastifyInstance) {
  // List boat owners with search + status filter
  app.get("/users", { onRequest: [app.requireAdminPermission("users.read")] }, async (req) => {
    const query = req.query as {
      search?: string;
      status?: string;
      location?: string;
      page?: string;
      limit?: string;
    };

    const { page, limit, skip } = pageParams(query);

    const where: Prisma.ProfileWhereInput = {};
    if (query.search) {
      where.OR = [
        { email: { contains: query.search, mode: "insensitive" } },
        { fullName: { contains: query.search, mode: "insensitive" } },
        { phone: { contains: query.search, mode: "insensitive" } },
        { companyName: { contains: query.search, mode: "insensitive" } },
        { address: { contains: query.search, mode: "insensitive" } },
      ];
    }
    // A place name: captains whose own address or one of whose boats is there.
    const place = query.location?.trim();
    if (place) {
      const contains = { contains: place, mode: "insensitive" as const };
      where.AND = [
        {
          OR: [
            { address: contains },
            { boats: { some: { featureValues: { some: { featureKey: { in: ["marina", "city", "region", "address"] }, value: contains } } } } },
          ],
        },
      ];
    }
    if (query.status === "active") where.isVerified = true;
    if (query.status === "suspended") where.isVerified = false;

    const [items, total] = await Promise.all([
      prisma.profile.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          companyName: true,
          address: true,
          role: true,
          badge: true,
          isVerified: true,
          createdAt: true,
          // Read only to tell whether the captain has set a password; never returned.
          passwordHash: true,
          _count: { select: { boats: true } },
        },
      }),
      prisma.profile.count({ where }),
    ]);

    // `activated`: the captain has a password (accounts opened by the team start without one).
    return {
      items: items.map(({ passwordHash, ...item }) => ({ ...item, activated: !!passwordHash })),
      total,
      page,
      limit,
    };
  });

  // Get full owner profile: boats with per-boat stats, earnings, commission, avg rating
  app.get("/users/:id", { onRequest: [app.requireAdminPermission("users.read")] }, async (req) => {
    const { id } = req.params as { id: string };

    const profile = await prisma.profile.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        companyName: true,
        address: true,
        role: true,
        badge: true,
        isVerified: true,
        createdAt: true,
        updatedAt: true,
        boats: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            status: true,
            boatTypeKey: true,
            createdAt: true,
            _count: { select: { bookings: true } },
            reviews: { select: { rating: true } },
          },
        },
      },
    });
    if (!profile) throw new HttpError(404, "Kullanıcı bulunamadı.", "NOT_FOUND");

    // Aggregate earnings from BookingPayment (captainId is a UUID string)
    const [earningsAgg, recentPayments] = await Promise.all([
      prisma.bookingPayment.aggregate({
        // Money that was really collected: unpaid, failed and refunded payments are not earnings.
        where: { captainId: id, status: { in: ["PAID", "PAYOUT_SENT"] } },
        _sum: { amount: true, commission: true, netAmount: true },
        _count: { id: true },
      }),
      prisma.bookingPayment.findMany({
        where: { captainId: id },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          boatName: true,
          amount: true,
          commission: true,
          netAmount: true,
          currency: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    // Flatten ratings from all boats for avg
    const allRatings = profile.boats.flatMap((b) => b.reviews.map((r) => r.rating));
    const avgRating = allRatings.length > 0
      ? allRatings.reduce((s, r) => s + r, 0) / allRatings.length
      : null;

    const boats = profile.boats.map((b) => {
      const ratings = b.reviews.map((r) => r.rating);
      const boatAvgRating = ratings.length > 0 ? ratings.reduce((s, r) => s + r, 0) / ratings.length : null;
      return {
        id: b.id,
        title: b.title,
        status: b.status,
        boatTypeKey: b.boatTypeKey,
        createdAt: b.createdAt,
        bookingCount: b._count.bookings,
        reviewCount: ratings.length,
        avgRating: boatAvgRating,
      };
    });

    return {
      profile: {
        ...profile,
        boats,
        stats: {
          boatCount: profile.boats.length,
          totalRevenue: earningsAgg._sum.amount ?? 0,
          totalCommission: earningsAgg._sum.commission ?? 0,
          totalNetAmount: earningsAgg._sum.netAmount ?? 0,
          bookingCount: earningsAgg._count.id,
          avgRating,
        },
        recentPayments,
      },
    };
  });

  // Set or clear a badge on a boat owner profile
  app.patch("/users/:id/badge", { onRequest: [app.requireAdminPermission("users.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = z.object({ badge: z.string().max(64).nullable() }).safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const profile = await prisma.profile.findUnique({ where: { id } });
    if (!profile) throw new HttpError(404, "Kullanıcı bulunamadı.", "NOT_FOUND");

    const updated = await prisma.profile.update({
      where: { id },
      data: { badge: parsed.data.badge },
      select: { id: true, email: true, badge: true },
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: parsed.data.badge ? "OWNER_BADGE_SET" : "OWNER_BADGE_REMOVED",
      targetType: "Profile",
      targetId: id,
      metadata: { email: profile.email, badge: parsed.data.badge },
      ip: req.ip,
    });

    return { profile: updated };
  });

  // Send a warning email to a boat owner
  app.post("/users/:id/warn", { onRequest: [app.requireAdminPermission("users.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = z.object({ message: z.string().min(1).max(2000) }).safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const profile = await prisma.profile.findUnique({ where: { id } });
    if (!profile) throw new HttpError(404, "Kullanıcı bulunamadı.", "NOT_FOUND");
    if (!profile.email) throw new HttpError(400, "Kaptanın e-posta adresi yok.", "BAD_REQUEST");

    const emailSent = await sendOwnerWarningEmail({
      to: profile.email,
      name: profile.fullName ?? profile.email,
      message: parsed.data.message,
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "OWNER_WARNING_SENT",
      targetType: "Profile",
      targetId: id,
      metadata: { email: profile.email, message: parsed.data.message, emailSent },
      ip: req.ip,
    });

    return { emailSent };
  });

  // ── Guest user (User model) endpoints ────────────────────────────────

  // Guests are the people behind booking requests: customer accounts live in Supabase Auth, and
  // the old User table is never written to. One row per e-mail address, newest request first.
  app.get("/users/guests", { onRequest: [app.requireAdminPermission("users.read")] }, async (req) => {
    const query = req.query as { search?: string; page?: string; limit?: string };
    const { page, limit, skip } = pageParams(query);
    const contains = { contains: query.search?.trim(), mode: "insensitive" as const };
    const where: Prisma.BookingWhereInput = contains.contains
      ? { OR: [{ guestEmail: contains }, { guestName: contains }, { guestPhone: contains }] }
      : {};

    const [groups, all] = await Promise.all([
      prisma.booking.groupBy({
        by: ["guestEmail"],
        where,
        _max: { createdAt: true },
        orderBy: { _max: { createdAt: "desc" } },
        skip,
        take: limit,
      }),
      prisma.booking.groupBy({ by: ["guestEmail"], where }),
    ]);
    const items = await summarizeGuests(groups.map((g) => g.guestEmail));
    return { items, total: all.length, page, limit };
  });

  // One guest and their bookings, addressed by any of those bookings.
  app.get("/users/guests/:id", { onRequest: [app.requireAdminPermission("users.read")] }, async (req) => {
    const { id } = req.params as { id: string };
    const booking = await prisma.booking.findUnique({ where: { id }, select: { guestEmail: true } });
    if (!booking) throw new HttpError(404, "Misafir bulunamadı", "NOT_FOUND");
    const [[guest], bookings] = await Promise.all([
      summarizeGuests([booking.guestEmail]),
      prisma.booking.findMany({
        where: { guestEmail: booking.guestEmail },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          startDate: true,
          endDate: true,
          guestCount: true,
          totalPrice: true,
          currency: true,
          status: true,
          boat: { select: { id: true, title: true } },
        },
      }),
    ]);
    return { guest, bookings };
  });

  // Suspend / permanently ban / unsuspend a guest user
  app.patch("/users/guests/:id/suspend", { onRequest: [app.requireAdminPermission("users.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = guestSuspendSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.", "NOT_FOUND");

    const updated = await prisma.user.update({
      where: { id },
      data: parsed.data.suspend
        ? { isSuspended: true, bannedAt: parsed.data.permanent ? new Date() : undefined }
        : { isSuspended: false, bannedAt: null },
      select: { id: true, email: true, isSuspended: true, bannedAt: true },
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: parsed.data.suspend
        ? parsed.data.permanent ? "GUEST_BANNED" : "GUEST_SUSPENDED"
        : "GUEST_UNSUSPENDED",
      targetType: "User",
      targetId: id,
      metadata: { email: user.email },
      ip: req.ip,
    });

    return { user: updated };
  });

  // Trigger password reset email for a guest user
  app.post("/users/guests/:id/reset-password", { onRequest: [app.requireAdminPermission("users.manage")] }, async (req) => {
    const { id } = req.params as { id: string };

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.", "NOT_FOUND");

    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    await prisma.user.update({
      where: { id },
      // Only the hash is stored: reading the table must not be enough to take an account over.
      data: { passwordResetToken: createHash("sha256").update(token).digest("hex"), passwordResetTokenExpiresAt: expiresAt },
    });

    const emailSent = await sendPasswordResetEmail({ to: user.email, name: user.name, token });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "GUEST_PASSWORD_RESET_TRIGGERED",
      targetType: "User",
      targetId: id,
      metadata: { email: user.email, emailSent },
      ip: req.ip,
    });

    return { emailSent };
  });

  // ── Captain (Profile) endpoints ───────────────────────────────────────

  // Suspend / unsuspend a captain. suspendedAt is what sign-in, refresh and every
  // captain request check (audit A-05); isVerified keeps mirroring it for the panel's lists.
  app.patch("/users/:id/suspend", { onRequest: [app.requireAdminPermission("users.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = suspendSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const profile = await prisma.profile.findUnique({ where: { id } });
    if (!profile) throw new HttpError(404, "Kullanıcı bulunamadı.", "NOT_FOUND");
    if (profile.deletedAt) throw ownerDeleted("Kaptan bu hesabı sildi.");

    const updated = await prisma.profile.update({
      where: { id },
      data: parsed.data.suspend
        ? { isVerified: false, suspendedAt: new Date() }
        : { isVerified: true, suspendedAt: null },
      select: { id: true, email: true, isVerified: true, suspendedAt: true },
    });
    // Signed-in devices lose their session at once; access tokens expire within 30 minutes.
    if (parsed.data.suspend) await authRepository.revokeAllRefreshTokens(id);

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: parsed.data.suspend ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
      targetType: "Profile",
      targetId: id,
      metadata: { email: profile.email },
      ip: req.ip,
    });

    return { profile: updated };
  });
}

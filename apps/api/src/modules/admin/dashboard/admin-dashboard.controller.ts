import type { FastifyInstance } from "fastify";
import { prisma } from "@ahoy/database";
import { adminCan, PLATFORM_COMMISSION_RATE } from "@ahoy/shared";
import { turkishDay } from "../../../lib/query.js";

export async function adminDashboardRoutes(app: FastifyInstance) {
  app.get("/dashboard", { onRequest: [app.requireAdminPermission("dashboard.view")] }, async (req) => {
    // Everyone sees the work queue; money and the audit trail only those who may open those pages.
    const role = req.adminUser!.role;
    const seesFinance = adminCan(role, "finance.read");
    const seesAudit = adminCan(role, "audit.read");
    const today = new Date(`${turkishDay(new Date())}T00:00:00+03:00`);
    const tomorrow = new Date(today.getTime() + 86_400_000);

    const commissionSetting = await prisma.systemSetting.findUnique({
      where: { key: "commission_rate" },
    });
    const savedRate = parseFloat(commissionSetting?.value ?? "");
    const commissionRate = Number.isFinite(savedRate) ? savedRate / 100 : PLATFORM_COMMISSION_RATE;

    const [
      totalProfiles,
      totalOwners,
      activeListings,
      pendingListings,
      pendingExperiences,
      suspendedListings,
      totalBookings,
      pendingBookings,
      approvedBookings,
      cancelledBookings,
      todayBookings,
      revenueResult,
      pendingVerifications,
      pendingSupportTickets,
      pendingKycDocs,
      recentActivity,
    ] = await Promise.all([
      prisma.profile.count(),
      prisma.profile.count({ where: { role: "OWNER" } }),
      prisma.boat.count({ where: { status: "ACTIVE" } }),
      prisma.boat.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.experience.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.boat.count({ where: { status: "SUSPENDED" } }),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: "PENDING" } }),
      prisma.booking.count({ where: { status: "APPROVED" } }),
      prisma.booking.count({ where: { status: "CANCELLED" } }),
      prisma.booking.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
      // The same money Finans shows: collected payments.
      prisma.bookingPayment.aggregate({
        where: { status: { in: ["PAID", "PAYOUT_SENT"] } },
        _sum: { amount: true, commission: true },
      }),
      prisma.boatDocument.count({ where: { status: "PENDING" } }),
      prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
      prisma.kycDocument.count({ where: { status: "PENDING" } }),
      seesAudit
        ? prisma.auditLog.findMany({
            take: 15,
            orderBy: { createdAt: "desc" },
            include: { admin: { select: { fullName: true, email: true } } },
          })
        : Promise.resolve([]),
    ]);

    const totalRevenue = revenueResult._sum.amount ?? 0;
    const platformCommission = revenueResult._sum.commission ?? 0;
    const cancellationRate =
      totalBookings > 0 ? Math.round((cancelledBookings / totalBookings) * 100) : 0;

    // Last 30 Turkish days: booking requests by the day they came, money by the day it was collected.
    const since = new Date(today.getTime() - 29 * 86_400_000);
    const [recentBookings, recentPayments] = await Promise.all([
      prisma.booking.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      prisma.bookingPayment.findMany({
        where: { status: { in: ["PAID", "PAYOUT_SENT"] }, paidAt: { gte: since } },
        select: { paidAt: true, amount: true, commission: true },
      }),
    ]);

    const trendMap = new Map<string, { count: number; revenue: number; commission: number }>();
    for (let i = 0; i < 30; i++) {
      trendMap.set(turkishDay(new Date(since.getTime() + i * 86_400_000)), { count: 0, revenue: 0, commission: 0 });
    }
    for (const b of recentBookings) {
      const slot = trendMap.get(turkishDay(b.createdAt));
      if (slot) slot.count += 1;
    }
    for (const p of recentPayments) {
      const slot = p.paidAt ? trendMap.get(turkishDay(p.paidAt)) : undefined;
      if (!slot) continue;
      slot.revenue += p.amount;
      slot.commission += p.commission;
    }
    const weeklyTrend = Array.from(trendMap.entries()).map(([date, v]) => ({
      date,
      count: v.count,
      revenue: seesFinance ? Math.round(v.revenue) : 0,
      commission: seesFinance ? Math.round(v.commission) : 0,
    }));

    return {
      stats: {
        totalProfiles,
        totalOwners,
        activeListings,
        pendingListings,
        pendingExperiences,
        suspendedListings,
        totalBookings,
        pendingBookings,
        approvedBookings,
        cancelledBookings,
        todayBookings,
        ...(seesFinance
          ? {
              totalRevenue: Math.round(totalRevenue),
              platformCommission: Math.round(platformCommission),
              commissionRate: commissionRate * 100,
            }
          : {}),
        cancellationRate,
        pendingVerifications,
        pendingSupportTickets,
        pendingKycDocs,
      },
      recentActivity,
      weeklyTrend,
      access: { finance: seesFinance, audit: seesAudit },
    };
  });
}

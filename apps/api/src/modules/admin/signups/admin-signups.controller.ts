import type { FastifyInstance } from "fastify";
import { prisma, type Prisma } from "@ahoy/database";
import { pageParams } from "../../../lib/query.js";
import { AFFILIATE_SUBJECT } from "../../affiliate/affiliate.controller.js";

/**
 * People who signed up by themselves: boat owners (captain panel accounts) and affiliates
 * (support tickets of the /tanitim-ortagi form). Read only; each row links to the page
 * where the team already manages it.
 *
 *   GET /admin/signups?type=owner|affiliate   one page of one kind, newest first
 *   GET /admin/signups/feed?since=ISO         the bell: latest few of both, and how many are newer than `since`
 */

const FEED_SIZE = 8;
const affiliateWhere: Prisma.SupportTicketWhereInput = { subject: { startsWith: AFFILIATE_SUBJECT } };

/** Accounts the team opened itself (admin "Yeni kaptan") are not sign-ups. */
async function ownerWhere(): Promise<Prisma.ProfileWhereInput> {
  const opened = await prisma.auditLog.findMany({
    where: { action: "CAPTAIN_CREATED", targetType: "Profile" },
    select: { targetId: true },
  });
  const ids = opened.flatMap((row) => (row.targetId ? [row.targetId] : []));
  return { role: "OWNER", ...(ids.length ? { id: { notIn: ids } } : {}) };
}

const OWNER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  createdAt: true,
  suspendedAt: true,
  _count: { select: { boats: true } },
} as const;

const AFFILIATE_SELECT = {
  id: true,
  subject: true,
  status: true,
  guestName: true,
  guestEmail: true,
  createdAt: true,
  messages: { where: { fromAdmin: false }, orderBy: { createdAt: "asc" as const }, take: 1, select: { body: true } },
} as const;

/** "Kanal: …", "Adres: …" and "Not: …" as the form wrote them; the note may run over several lines. */
export function readAffiliateMessage(body: string | undefined): { channel: string | null; link: string | null; note: string | null } {
  const match = /^Kanal: (.*)\nAdres: (.*)\nNot: ([\s\S]*)$/.exec(body ?? "");
  if (!match) return { channel: null, link: null, note: body?.trim() || null };
  return { channel: match[1] || null, link: match[2] || null, note: match[3] === "yok" ? null : match[3] || null };
}

export async function adminSignupsRoutes(app: FastifyInstance) {
  const guard = { onRequest: [app.requireAdminPermission("users.read")] };

  app.get("/signups", guard, async (req) => {
    const q = req.query as { type?: string; page?: string; limit?: string };
    const { page, limit, skip } = pageParams(q, { defaultLimit: 25 });
    const paging = { skip, take: limit, orderBy: { createdAt: "desc" as const } };

    if (q.type === "affiliate") {
      const [rows, total] = await Promise.all([
        prisma.supportTicket.findMany({ where: affiliateWhere, ...paging, select: AFFILIATE_SELECT }),
        prisma.supportTicket.count({ where: affiliateWhere }),
      ]);
      const items = rows.map(({ messages, guestName, guestEmail, id, status, createdAt }) => ({
        type: "affiliate" as const,
        id,
        name: guestName,
        email: guestEmail,
        status,
        createdAt,
        ...readAffiliateMessage(messages[0]?.body),
      }));
      return { items, total, page, limit };
    }

    const where = await ownerWhere();
    const [rows, total] = await Promise.all([
      prisma.profile.findMany({ where, ...paging, select: OWNER_SELECT }),
      prisma.profile.count({ where }),
    ]);
    const items = rows.map(({ _count, fullName, suspendedAt, ...row }) => ({
      type: "owner" as const,
      ...row,
      name: fullName,
      suspended: suspendedAt !== null,
      boats: _count.boats,
    }));
    return { items, total, page, limit };
  });

  app.get("/signups/feed", guard, async (req) => {
    const parsed = new Date((req.query as { since?: string }).since ?? "");
    const newer = { createdAt: { gt: Number.isNaN(parsed.getTime()) ? new Date(0) : parsed } };
    const owners = await ownerWhere();
    const latest = { take: FEED_SIZE, orderBy: { createdAt: "desc" as const } };

    const [ownerRows, affiliateRows, newOwners, newAffiliates] = await Promise.all([
      prisma.profile.findMany({ where: owners, ...latest, select: { id: true, fullName: true, email: true, createdAt: true } }),
      prisma.supportTicket.findMany({ where: affiliateWhere, ...latest, select: { id: true, guestName: true, createdAt: true } }),
      prisma.profile.count({ where: { ...owners, ...newer } }),
      prisma.supportTicket.count({ where: { ...affiliateWhere, ...newer } }),
    ]);
    const items = [
      ...ownerRows.map((r) => ({ type: "owner" as const, id: r.id, name: r.fullName || r.email || "İsimsiz", createdAt: r.createdAt })),
      ...affiliateRows.map((r) => ({ type: "affiliate" as const, id: r.id, name: r.guestName, createdAt: r.createdAt })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, FEED_SIZE);
    return { items, newOwners, newAffiliates };
  });
}

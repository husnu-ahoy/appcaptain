import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma, type Prisma } from "@ahoy/database";
import { createAuditLog } from "../audit.js";
import { HttpError } from "../../../lib/errors.js";
import { parseTyped } from "../../../lib/validate.js";
import { enumParam, pageParams } from "../../../lib/query.js";

const ADMIN_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { auditLogs: true } },
} as const;

/** Admin accounts reach every customer's data: longer than a captain's password, no shape rules (NIST 800-63B). */
export const ADMIN_PASSWORD_MIN = 12;
const adminPassword = z
  .string()
  .min(ADMIN_PASSWORD_MIN, `Şifre en az ${ADMIN_PASSWORD_MIN} karakter olmalı`)
  .refine((value) => Buffer.byteLength(value) <= 72, "Şifre çok uzun"); // bcrypt ignores everything after 72 bytes

const createSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  fullName: z.string().min(2).max(100),
  password: adminPassword,
  role: z.enum(["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT"]).default("MODERATOR"),
});

const updateSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT"]).optional(),
  isActive: z.boolean().optional(),
  password: adminPassword.optional(),
});

/**
 * The panel must never be left without an active Süper Admin. The rows are
 * locked, so two of them removing each other at the same moment cannot both pass.
 */
async function assertAnotherSuperAdmin(tx: Prisma.TransactionClient, exceptId: string) {
  const active = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id"::text AS "id" FROM "admin_users"
    WHERE "role" = 'SUPER_ADMIN' AND "isActive" = true
    ORDER BY "id" FOR UPDATE`;
  if (!active.some((row) => row.id !== exceptId)) {
    throw new HttpError(409, "En az bir aktif Süper Admin kalmalı", "LAST_SUPER_ADMIN");
  }
}

export async function adminAdminsRoutes(app: FastifyInstance) {
  // ── List all admin users ─────────────────────────────────────────────
  app.get("/admins", { onRequest: [app.requireAdminPermission("admins.manage")] }, async (req) => {
    const q = req.query as { role?: string; active?: string; page?: string; limit?: string };
    const { page, limit, skip } = pageParams(q, { defaultLimit: 50 });

    const where: Record<string, unknown> = {};
    const role = enumParam(q.role, ["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT"], "rol");
    if (role) where.role = role;
    if (q.active !== undefined) where.isActive = q.active === "true";

    const [items, total] = await Promise.all([
      prisma.adminUser.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" }, select: ADMIN_SELECT }),
      prisma.adminUser.count({ where }),
    ]);

    return { items, total, page, limit };
  });

  // ── Get single admin ─────────────────────────────────────────────────
  app.get("/admins/:id", { onRequest: [app.requireAdminPermission("admins.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    const admin = await prisma.adminUser.findUnique({ where: { id }, select: ADMIN_SELECT });
    if (!admin) throw new HttpError(404, "Yönetici bulunamadı.", "NOT_FOUND");
    return { admin };
  });

  // ── Create new admin user ────────────────────────────────────────────
  app.post("/admins", { onRequest: [app.requireAdminPermission("admins.manage")] }, async (req) => {
    const parsed = { data: parseTyped(createSchema, req.body) };

    const existing = await prisma.adminUser.findFirst({
      where: { email: { equals: parsed.data.email, mode: "insensitive" } },
    });
    if (existing) throw new HttpError(409, "Bu e-posta zaten kullanımda", "CONFLICT");

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const admin = await prisma.adminUser.create({
      data: {
        email: parsed.data.email,
        fullName: parsed.data.fullName,
        passwordHash,
        role: parsed.data.role,
      },
      select: ADMIN_SELECT,
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "ADMIN_CREATED",
      targetType: "AdminUser",
      targetId: admin.id,
      metadata: { email: admin.email, role: admin.role },
      ip: req.ip,
    });

    return { admin };
  });

  // ── Update admin user (role, name, password, isActive) ───────────────
  app.patch("/admins/:id", { onRequest: [app.requireAdminPermission("admins.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = { data: parseTyped(updateSchema, req.body) };

    const existing = await prisma.adminUser.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Yönetici bulunamadı.", "NOT_FOUND");

    // Prevent super-admin from demoting themselves
    if (id === req.adminUser!.id && parsed.data.role && parsed.data.role !== "SUPER_ADMIN") {
      throw new HttpError(400, "Kendi rolünüzü değiştiremezsiniz", "BAD_REQUEST");
    }

    if (id === req.adminUser!.id && parsed.data.isActive === false) {
      throw new HttpError(400, "Kendi hesabınızı devre dışı bırakamazsınız", "BAD_REQUEST");
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.fullName) data.fullName = parsed.data.fullName;
    if (parsed.data.role) data.role = parsed.data.role;
    if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
    if (parsed.data.password) data.passwordHash = await bcrypt.hash(parsed.data.password, 12);
    // A role change, deactivation or new password ends the target's current sessions (A-15).
    if (
      (parsed.data.role && parsed.data.role !== existing.role) ||
      parsed.data.isActive === false ||
      parsed.data.password
    ) {
      data.sessionsRevokedAt = new Date();
    }

    const losesSuperAdmin =
      existing.role === "SUPER_ADMIN" &&
      existing.isActive &&
      (parsed.data.isActive === false || (parsed.data.role !== undefined && parsed.data.role !== "SUPER_ADMIN"));
    const admin = await prisma.$transaction(async (tx) => {
      if (losesSuperAdmin) await assertAnotherSuperAdmin(tx, id);
      return tx.adminUser.update({ where: { id }, data, select: ADMIN_SELECT });
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "ADMIN_UPDATED",
      targetType: "AdminUser",
      targetId: id,
      metadata: { changes: Object.keys(data).filter((k) => k !== "passwordHash") },
      ip: req.ip,
    });

    return { admin };
  });

  // ── Deactivate admin (soft delete) ───────────────────────────────────
  app.delete("/admins/:id", { onRequest: [app.requireAdminPermission("admins.manage")] }, async (req) => {
    const { id } = req.params as { id: string };
    if (id === req.adminUser!.id) {
      throw new HttpError(400, "Kendi hesabınızı devre dışı bırakamazsınız", "BAD_REQUEST");
    }
    const existing = await prisma.adminUser.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Yönetici bulunamadı.", "NOT_FOUND");

    await prisma.$transaction(async (tx) => {
      if (existing.role === "SUPER_ADMIN" && existing.isActive) await assertAnotherSuperAdmin(tx, id);
      await tx.adminUser.update({ where: { id }, data: { isActive: false, sessionsRevokedAt: new Date() } });
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "ADMIN_DEACTIVATED",
      targetType: "AdminUser",
      targetId: id,
      metadata: { email: existing.email },
      ip: req.ip,
    });

    return { deactivated: true };
  });
}
